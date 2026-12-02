-- ============================================================================
-- Idempotent Migration: Payroll Period Overrides & Payslip Advance/Other Columns
-- Target DB: MySQL 8+ / MariaDB 10.5+ / MariaDB 11.8.9
-- Date: 2026-12-02
-- Safe to re-run multiple times without data loss.
-- ============================================================================

-- 1. Create payroll_period_overrides table (month-specific approved Spine overrides/snapshots)
CREATE TABLE IF NOT EXISTS `payroll_period_overrides` (
  `id` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `employeeId` VARCHAR(191) NOT NULL,
  `periodKey` VARCHAR(7) NOT NULL,
  `payType` VARCHAR(20) NOT NULL DEFAULT 'monthly',
  `sourceCode` VARCHAR(50) NULL,
  `sourceType` VARCHAR(30) NOT NULL DEFAULT 'spine_import',
  `sourceFilename` VARCHAR(255) NULL,
  `workingDays` DOUBLE NOT NULL DEFAULT 30,
  `paidDays` DOUBLE NOT NULL DEFAULT 0,
  `absentDays` DOUBLE NOT NULL DEFAULT 0,
  `presentDays` DOUBLE NOT NULL DEFAULT 0,
  `paidLeaveDays` DOUBLE NOT NULL DEFAULT 0,
  `unpaidLeaveDays` DOUBLE NOT NULL DEFAULT 0,
  `weeklyOffDays` DOUBLE NOT NULL DEFAULT 0,
  `holidayDays` DOUBLE NOT NULL DEFAULT 0,
  `monthlyCtc` DOUBLE NULL,
  `dailyWageRate` DOUBLE NULL,
  `grossBasic` DOUBLE NOT NULL DEFAULT 0,
  `grossHra` DOUBLE NOT NULL DEFAULT 0,
  `grossOtherAllowance` DOUBLE NOT NULL DEFAULT 0,
  `basicSalary` DOUBLE NOT NULL DEFAULT 0,
  `hra` DOUBLE NOT NULL DEFAULT 0,
  `otherAllowance` DOUBLE NOT NULL DEFAULT 0,
  `advanceBonus` DOUBLE NOT NULL DEFAULT 0,
  `grossSalary` DOUBLE NOT NULL DEFAULT 0,
  `pf` DOUBLE NOT NULL DEFAULT 0,
  `employerPf` DOUBLE NOT NULL DEFAULT 0,
  `esic` DOUBLE NOT NULL DEFAULT 0,
  `employerEsic` DOUBLE NOT NULL DEFAULT 0,
  `pt` DOUBLE NOT NULL DEFAULT 0,
  `tds` DOUBLE NOT NULL DEFAULT 0,
  `loanEmi` DOUBLE NOT NULL DEFAULT 0,
  `salaryAdvance` DOUBLE NOT NULL DEFAULT 0,
  `gratuity` DOUBLE NOT NULL DEFAULT 0,
  `otherDeductions` DOUBLE NOT NULL DEFAULT 0,
  `totalDeductions` DOUBLE NOT NULL DEFAULT 0,
  `netSalary` DOUBLE NOT NULL DEFAULT 0,
  `isFnf` TINYINT(1) NOT NULL DEFAULT 0,
  `componentSnapshot` JSON NULL,
  `approvedById` VARCHAR(191) NULL,
  `approvedAt` DATETIME(3) NULL,
  `importedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `payroll_period_overrides_companyId_employeeId_periodKey_key` (`companyId`, `employeeId`, `periodKey`),
  INDEX `payroll_period_overrides_companyId_periodKey_idx` (`companyId`, `periodKey`),
  CONSTRAINT `payroll_period_overrides_companyId_fkey`
    FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `payroll_period_overrides_employeeId_fkey`
    FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 2. Add salaryAdvance and otherDeductions to payslips if missing
SET @db_name = DATABASE();

SET @col_adv = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'payslips' AND COLUMN_NAME = 'salaryAdvance'
);
SET @sql_adv = IF(@col_adv = 0,
  'ALTER TABLE `payslips` ADD COLUMN `salaryAdvance` DOUBLE NOT NULL DEFAULT 0 AFTER `loanEmi`',
  'SELECT 1'
);
PREPARE stmt_adv FROM @sql_adv;
EXECUTE stmt_adv;
DEALLOCATE PREPARE stmt_adv;

SET @col_oth = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'payslips' AND COLUMN_NAME = 'otherDeductions'
);
SET @sql_oth = IF(@col_oth = 0,
  'ALTER TABLE `payslips` ADD COLUMN `otherDeductions` DOUBLE NOT NULL DEFAULT 0 AFTER `salaryAdvance`',
  'SELECT 1'
);
PREPARE stmt_oth FROM @sql_oth;
EXECUTE stmt_oth;
DEALLOCATE PREPARE stmt_oth;

-- ROLLBACK (commented for safety):
-- DROP TABLE IF EXISTS `payroll_period_overrides`;
-- ALTER TABLE `payslips` DROP COLUMN IF EXISTS `otherDeductions`;
-- ALTER TABLE `payslips` DROP COLUMN IF EXISTS `salaryAdvance`;
