-- ====================================================================================
-- CMK HRMS: CTC Salary Structure & Month-Specific Overrides Schema Patch
-- Target Database: MySQL 5.7+ / MySQL 8.0+ / MariaDB
-- File: patch_ctc_structure_monthly_20261102.sql
-- Description:
--   1. Creates table `salary_structure_months` to support month-specific CTC overrides,
--      revisions, and monthly audit preservation without altering historical payslips.
--   2. Adds optional, defaulted columns to `payslips` (bonusProvision, employerEsic, monthlyCtc, periodKey).
--   3. Idempotent: checks INFORMATION_SCHEMA before creating tables, columns, or indexes.
--
-- 100% Safe, Idempotent and Non-Destructive. Can be executed repeatedly without errors.
-- ====================================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ------------------------------------------------------------------------------------
-- 1. Helper Stored Procedures for Safe Column, Index & Constraint Operations
-- ------------------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS cmk_patch_add_col_safe;
DELIMITER $$
CREATE PROCEDURE cmk_patch_add_col_safe(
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

DROP PROCEDURE IF EXISTS cmk_patch_add_idx_safe;
DELIMITER $$
CREATE PROCEDURE cmk_patch_add_idx_safe(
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
-- 2. Create Table: salary_structure_months
-- ------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `salary_structure_months` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `periodKey` VARCHAR(7) COLLATE utf8mb4_unicode_ci NOT NULL, -- Format: 'YYYY-MM'
  `monthlyCtc` DOUBLE NOT NULL DEFAULT 0,
  `yearlyCtc` DOUBLE NOT NULL DEFAULT 0,
  `basicDa` DOUBLE NOT NULL DEFAULT 0,
  `hra` DOUBLE NOT NULL DEFAULT 0,
  `grossSalary` DOUBLE NOT NULL DEFAULT 0,
  `pfEmployee` DOUBLE NOT NULL DEFAULT 0,
  `pfEmployer` DOUBLE NOT NULL DEFAULT 0,
  `pt` DOUBLE NOT NULL DEFAULT 0,
  `bonusAnnual` DOUBLE NOT NULL DEFAULT 0,
  `bonusMonthly` DOUBLE NOT NULL DEFAULT 0,
  `employerEsic` DOUBLE NOT NULL DEFAULT 0,
  `employeeEsic` DOUBLE NOT NULL DEFAULT 0,
  `employerContribution` DOUBLE NOT NULL DEFAULT 0,
  `totalDeductions` DOUBLE NOT NULL DEFAULT 0,
  `netSalary` DOUBLE NOT NULL DEFAULT 0,
  `source` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'monthly_override', -- 'monthly_override' | 'revision' | 'bulk_upload' | 'base'
  `reason` TEXT COLLATE utf8mb4_unicode_ci NULL,
  `createdById` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `salary_structure_months_employeeId_periodKey_key` (`employeeId`, `periodKey`),
  KEY `salary_structure_months_companyId_periodKey_idx` (`companyId`, `periodKey`),
  KEY `salary_structure_months_employeeId_idx` (`employeeId`),
  CONSTRAINT `salary_structure_months_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `salary_structure_months_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------------
-- 3. Enhance Table: payslips (Additive Only)
-- ------------------------------------------------------------------------------------
CALL cmk_patch_add_col_safe('payslips', 'bonusProvision', 'DOUBLE NOT NULL DEFAULT 0 AFTER `diwaliBonusDeduction`');
CALL cmk_patch_add_col_safe('payslips', 'employerEsic', 'DOUBLE NOT NULL DEFAULT 0 AFTER `esic`');
CALL cmk_patch_add_col_safe('payslips', 'monthlyCtc', 'DOUBLE NULL DEFAULT NULL AFTER `netSalary`');
CALL cmk_patch_add_col_safe('payslips', 'periodKey', 'VARCHAR(7) NULL DEFAULT NULL AFTER `year`');
CALL cmk_patch_add_idx_safe('payslips', 'payslips_companyId_periodKey_idx', '`companyId`, `periodKey`');

-- ------------------------------------------------------------------------------------
-- 4. Clean up Temporary Stored Procedures
-- ------------------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS cmk_patch_add_col_safe;
DROP PROCEDURE IF EXISTS cmk_patch_add_idx_safe;

SET FOREIGN_KEY_CHECKS = 1;

SELECT 'patch_ctc_structure_monthly_20261102 applied successfully!' AS status;

-- ====================================================================================
-- ROLLBACK SECTION (Run manually only if roll back is explicitly requested)
-- ====================================================================================
-- SET FOREIGN_KEY_CHECKS = 0;
-- DROP TABLE IF EXISTS `salary_structure_months`;
-- ALTER TABLE `payslips` DROP COLUMN `bonusProvision`;
-- ALTER TABLE `payslips` DROP COLUMN `employerEsic`;
-- ALTER TABLE `payslips` DROP COLUMN `monthlyCtc`;
-- ALTER TABLE `payslips` DROP COLUMN `periodKey`;
-- SET FOREIGN_KEY_CHECKS = 1;

