-- ====================================================================================
-- CMK HRMS: Daily-Wage Pay System & Loan Idempotency Schema Patch
-- Target Database: MySQL 5.7+ / MySQL 8.0+ / MariaDB
-- File: patch_daily_wage_workers_20261201.sql
--
-- Description (100% Additive & Idempotent — Zero modifications to existing data rows):
--   1. `employees`: adds `payType` (default 'monthly') and `payTypeSource` (default 'auto').
--      Existing employees remain 'monthly' until HR runs the pay-type sync tool.
--   2. `employee_pay_type_histories`: audit trail of effective-from-month pay type switches.
--   3. `daily_wage_rates`: monthly per-day wage rates (`employeeId` + `periodKey` YYYY-MM).
--   4. `worker_payroll_options`: per-worker per-month PF/ESIC/PT/Loan/Late overrides.
--   5. `company_settings`: persistent company-level policy settings (worker rules, defaults).
--   6. `bulk_daily_wage_uploads` & `daily_wage_adjustments`: staged bulk wage uploads & history.
--   7. `payslips`: adds `payType`, `dailyWageRate`, `paidDays`, `payBreakdown` (JSON).
--   8. `loans` & `loan_repayments`: adds `loans.deferredMonths`, `loan_repayments.periodKey`,
--      `loan_repayments.status`, backfills parseable `periodKey` from `deductedMonth`,
--      and adds UNIQUE KEY `(loanId, periodKey)` ONLY when no duplicate pairs exist.
--
-- IMPORTANT:
--   - Back up the database before applying in production.
--   - Do NOT auto-execute this file without reviewing the diagnostic queries below.
--   - After running this file, run `npm --prefix backend run prisma:generate` and rebuild/restart.
-- ====================================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ------------------------------------------------------------------------------------
-- 1. Safe INFORMATION_SCHEMA Helper Procedures
-- ------------------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS cmk_dw_add_col_safe;
DELIMITER $$
CREATE PROCEDURE cmk_dw_add_col_safe(
    IN p_tbl VARCHAR(64),
    IN p_col VARCHAR(64),
    IN p_def TEXT
)
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = p_tbl
    ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = p_tbl
          AND COLUMN_NAME = p_col
    ) THEN
        SET @sql = CONCAT('ALTER TABLE `', p_tbl, '` ADD COLUMN `', p_col, '` ', p_def);
        PREPARE stmt FROM @sql;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$
DELIMITER ;

DROP PROCEDURE IF EXISTS cmk_dw_add_idx_safe;
DELIMITER $$
CREATE PROCEDURE cmk_dw_add_idx_safe(
    IN p_tbl VARCHAR(64),
    IN p_idx VARCHAR(64),
    IN p_cols VARCHAR(255)
)
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = p_tbl
    ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = p_tbl
          AND INDEX_NAME = p_idx
    ) THEN
        SET @sql = CONCAT('ALTER TABLE `', p_tbl, '` ADD INDEX `', p_idx, '` (', p_cols, ')');
        PREPARE stmt FROM @sql;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$
DELIMITER ;

-- ------------------------------------------------------------------------------------
-- 2. Additive Column Additions to Existing Tables (No existing row values altered)
-- ------------------------------------------------------------------------------------
-- `employees`
CALL cmk_dw_add_col_safe('employees', 'payType', 'VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT ''monthly''');
CALL cmk_dw_add_col_safe('employees', 'payTypeSource', 'VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT ''auto''');
CALL cmk_dw_add_idx_safe('employees', 'employees_companyId_payType_idx', '`companyId`, `payType`');

-- `payslips`
CALL cmk_dw_add_col_safe('payslips', 'payType', 'VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT ''monthly''');
CALL cmk_dw_add_col_safe('payslips', 'dailyWageRate', 'DOUBLE NULL');
CALL cmk_dw_add_col_safe('payslips', 'paidDays', 'DOUBLE NULL');
CALL cmk_dw_add_col_safe('payslips', 'payBreakdown', 'JSON NULL');
CALL cmk_dw_add_idx_safe('payslips', 'payslips_companyId_payType_idx', '`companyId`, `payType`');

-- `loans`
CALL cmk_dw_add_col_safe('loans', 'deferredMonths', 'INT NOT NULL DEFAULT 0');

-- `loan_repayments`
CALL cmk_dw_add_col_safe('loan_repayments', 'periodKey', 'VARCHAR(7) COLLATE utf8mb4_unicode_ci NULL');
CALL cmk_dw_add_col_safe('loan_repayments', 'status', 'VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT ''recovered''');
CALL cmk_dw_add_col_safe('loan_repayments', 'updatedAt', 'DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)');
CALL cmk_dw_add_idx_safe('loan_repayments', 'loan_repayments_periodKey_idx', '`periodKey`');

-- ------------------------------------------------------------------------------------
-- 3. New Tables (CREATE TABLE IF NOT EXISTS)
-- ------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `employee_pay_type_histories` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `payType` VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `payTypeSource` VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'auto',
  `effectiveFromMonth` VARCHAR(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `changedById` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `reason` TEXT COLLATE utf8mb4_unicode_ci NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `epth_company_emp_month_idx` (`companyId`, `employeeId`, `effectiveFromMonth`),
  INDEX `epth_emp_month_idx` (`employeeId`, `effectiveFromMonth`),
  CONSTRAINT `epth_company_fk` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `epth_employee_fk` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `daily_wage_rates` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `periodKey` VARCHAR(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `ratePerDay` DOUBLE NOT NULL,
  `setById` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `daily_wage_rates_employeeId_periodKey_key` (`employeeId`, `periodKey`),
  INDEX `daily_wage_rates_companyId_periodKey_idx` (`companyId`, `periodKey`),
  INDEX `daily_wage_rates_employeeId_idx` (`employeeId`),
  CONSTRAINT `dwr_company_fk` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `dwr_employee_fk` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `worker_payroll_options` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `periodKey` VARCHAR(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `applyPf` TINYINT(1) NULL,
  `applyEsic` TINYINT(1) NULL,
  `applyPt` TINYINT(1) NULL,
  `recoverLoanEmi` TINYINT(1) NOT NULL DEFAULT 1,
  `lateHandling` VARCHAR(20) COLLATE utf8mb4_unicode_ci NULL,
  `notes` TEXT COLLATE utf8mb4_unicode_ci NULL,
  `updatedById` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `worker_payroll_options_employeeId_periodKey_key` (`employeeId`, `periodKey`),
  INDEX `worker_payroll_options_companyId_periodKey_idx` (`companyId`, `periodKey`),
  CONSTRAINT `wpo_company_fk` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `wpo_employee_fk` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `company_settings` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `key` VARCHAR(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `value` JSON NOT NULL,
  `updatedById` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `company_settings_companyId_key_key` (`companyId`, `key`),
  INDEX `company_settings_companyId_idx` (`companyId`),
  CONSTRAINT `cs_company_fk` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bulk_daily_wage_uploads` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `token` VARCHAR(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `uploadedById` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `fileName` VARCHAR(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `periodKey` VARCHAR(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'scanned',
  `rowsInFile` INT NOT NULL DEFAULT 0,
  `matchedCount` INT NOT NULL DEFAULT 0,
  `missingCount` INT NOT NULL DEFAULT 0,
  `notInSystemCount` INT NOT NULL DEFAULT 0,
  `notWorkerCount` INT NOT NULL DEFAULT 0,
  `errorCount` INT NOT NULL DEFAULT 0,
  `payloadJson` LONGTEXT COLLATE utf8mb4_unicode_ci NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  `appliedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `bulk_daily_wage_uploads_token_key` (`token`),
  INDEX `bulk_daily_wage_uploads_companyId_periodKey_idx` (`companyId`, `periodKey`),
  INDEX `bulk_daily_wage_uploads_token_idx` (`token`),
  CONSTRAINT `bdwu_company_fk` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `daily_wage_adjustments` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `periodKey` VARCHAR(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `source` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'manual',
  `beforeRate` DOUBLE NULL,
  `afterRate` DOUBLE NOT NULL,
  `bulkUploadId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `reason` TEXT COLLATE utf8mb4_unicode_ci NULL,
  `changedById` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `dwa_companyId_periodKey_idx` (`companyId`, `periodKey`),
  INDEX `dwa_employeeId_periodKey_idx` (`employeeId`, `periodKey`),
  INDEX `dwa_bulkUploadId_idx` (`bulkUploadId`),
  CONSTRAINT `dwa_company_fk` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `dwa_employee_fk` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `dwa_bulkUpload_fk` FOREIGN KEY (`bulkUploadId`) REFERENCES `bulk_daily_wage_uploads` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------------
-- 4. Safe Idempotent Backfill for `loan_repayments.periodKey` + Guarded Unique Key
--    Parses "November 2026", "Nov 2026", "2026-11", etc. Skips unparseable strings.
-- ------------------------------------------------------------------------------------
UPDATE `loan_repayments` lr
SET lr.`periodKey` = COALESCE(
    CASE
      WHEN TRIM(lr.`deductedMonth`) REGEXP '^[0-9]{4}-[0-9]{2}$' THEN TRIM(lr.`deductedMonth`)
      WHEN TRIM(lr.`deductedMonth`) REGEXP '^[A-Za-z]{3,9}[[:space:]]+[0-9]{4}$' THEN
        CONCAT(
          RIGHT(TRIM(lr.`deductedMonth`), 4),
          '-',
          CASE LOWER(LEFT(SUBSTRING_INDEX(TRIM(lr.`deductedMonth`), ' ', 1), 3))
            WHEN 'jan' THEN '01'
            WHEN 'feb' THEN '02'
            WHEN 'mar' THEN '03'
            WHEN 'apr' THEN '04'
            WHEN 'may' THEN '05'
            WHEN 'jun' THEN '06'
            WHEN 'jul' THEN '07'
            WHEN 'aug' THEN '08'
            WHEN 'sep' THEN '09'
            WHEN 'oct' THEN '10'
            WHEN 'nov' THEN '11'
            WHEN 'dec' THEN '12'
            ELSE NULL
          END
        )
      ELSE NULL
    END,
    lr.`periodKey`
)
WHERE lr.`periodKey` IS NULL
  AND lr.`deductedMonth` IS NOT NULL;

DROP PROCEDURE IF EXISTS cmk_dw_add_loan_repayment_uq_safe;
DELIMITER $$
CREATE PROCEDURE cmk_dw_add_loan_repayment_uq_safe()
BEGIN
    DECLARE v_dup_count INT DEFAULT 0;
    DECLARE v_idx_exists INT DEFAULT 0;

    SELECT COUNT(*) INTO v_idx_exists
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'loan_repayments'
      AND INDEX_NAME = 'loan_repayments_loanId_periodKey_key';

    SELECT COUNT(*) INTO v_dup_count
    FROM (
        SELECT `loanId`, `periodKey`
        FROM `loan_repayments`
        WHERE `periodKey` IS NOT NULL
        GROUP BY `loanId`, `periodKey`
        HAVING COUNT(*) > 1
    ) dup;

    IF v_idx_exists = 0 AND v_dup_count = 0 THEN
        ALTER TABLE `loan_repayments`
            ADD UNIQUE INDEX `loan_repayments_loanId_periodKey_key` (`loanId`, `periodKey`);
    ELSEIF v_idx_exists = 0 AND v_dup_count > 0 THEN
        SELECT CONCAT(
            'SKIPPED unique key loan_repayments_loanId_periodKey_key: found ',
            v_dup_count,
            ' duplicate (loanId, periodKey) group(s). Clean duplicates before adding constraint.'
        ) AS migration_warning;
    END IF;
END $$
DELIMITER ;

CALL cmk_dw_add_loan_repayment_uq_safe();

-- ------------------------------------------------------------------------------------
-- 5. Post-Patch Diagnostic Queries (IDs and counts only; no PII or salary amounts)
-- ------------------------------------------------------------------------------------
SELECT COUNT(*) AS unparseable_loan_repayment_count
FROM `loan_repayments`
WHERE `periodKey` IS NULL;

SELECT `loanId`, `periodKey`, COUNT(*) AS duplicate_rows
FROM `loan_repayments`
WHERE `periodKey` IS NOT NULL
GROUP BY `loanId`, `periodKey`
HAVING COUNT(*) > 1;

-- Clean up temporary helper procedures
DROP PROCEDURE IF EXISTS cmk_dw_add_col_safe;
DROP PROCEDURE IF EXISTS cmk_dw_add_idx_safe;
DROP PROCEDURE IF EXISTS cmk_dw_add_loan_repayment_uq_safe;

SET FOREIGN_KEY_CHECKS = 1;

-- ====================================================================================
-- ROLLBACK SCRIPT (Commented out — inspect and run manually ONLY if reverting patch)
-- ====================================================================================
-- SET FOREIGN_KEY_CHECKS = 0;
-- ALTER TABLE `loan_repayments` DROP INDEX `loan_repayments_loanId_periodKey_key`;
-- ALTER TABLE `loan_repayments` DROP INDEX `loan_repayments_periodKey_idx`;
-- ALTER TABLE `loan_repayments` DROP COLUMN `updatedAt`, DROP COLUMN `status`, DROP COLUMN `periodKey`;
-- ALTER TABLE `loans` DROP COLUMN `deferredMonths`;
-- DROP TABLE IF EXISTS `daily_wage_adjustments`;
-- DROP TABLE IF EXISTS `bulk_daily_wage_uploads`;
-- DROP TABLE IF EXISTS `company_settings`;
-- DROP TABLE IF EXISTS `worker_payroll_options`;
-- DROP TABLE IF EXISTS `daily_wage_rates`;
-- DROP TABLE IF EXISTS `employee_pay_type_histories`;
-- ALTER TABLE `payslips` DROP INDEX `payslips_companyId_payType_idx`;
-- ALTER TABLE `payslips` DROP COLUMN `payBreakdown`, DROP COLUMN `paidDays`, DROP COLUMN `dailyWageRate`, DROP COLUMN `payType`;
-- ALTER TABLE `employees` DROP INDEX `employees_companyId_payType_idx`;
-- ALTER TABLE `employees` DROP COLUMN `payTypeSource`, DROP COLUMN `payType`;
-- SET FOREIGN_KEY_CHECKS = 1;
