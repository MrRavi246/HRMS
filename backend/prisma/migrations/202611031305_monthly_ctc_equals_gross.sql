-- =============================================================================
-- Migration: Unify Monthly CTC with Gross Salary & Auto-calculate Annual CTC
-- File: 202611031305_monthly_ctc_equals_gross.sql
-- Database: MySQL (CMK HRMS)
-- Timestamp: 2026-11-03 13:05
--
-- PURPOSE:
--   Removes the independent "Monthly CTC Package" concept across the system.
--   Enforces single source of truth:
--     Monthly CTC = Monthly Gross Salary
--     Annual CTC  = Monthly Gross Salary * 12 (read-only, auto-calculated)
--
-- TABLES & COLUMNS INVOLVED:
--   1. `salary_structures`:
--        - `ctc` (DOUBLE): Represents Annual CTC Package. Marked @deprecated in Prisma.
--          Updated to: `grossSalary * 12`.
--        - `grossSalary` (DOUBLE): Monthly Gross Salary (base wage source of truth).
--   2. `salary_structure_months` (month-level structure records):
--        - `monthlyCtc` (DOUBLE): Updated to `grossSalary`.
--        - `yearlyCtc` (DOUBLE): Marked @deprecated in Prisma. Updated to `grossSalary * 12`.
--        - Historical periods with finalized/paid payslips are strictly excluded.
--   3. Backup tables created for safe, lossless rollback:
--        - `_backup_salary_structures_ctc_20261103`
--        - `_backup_salary_structure_months_ctc_20261103`
--
-- HOW TO RUN:
--   UP Migration:
--     mysql -u <user> -p <database_name> < backend/prisma/migrations/202611031305_monthly_ctc_equals_gross.sql
--   OR run via MySQL workbench / database client / CI migration pipeline.
--
-- DOWN Rollback:
--   Uncomment and execute the statements in the DOWN section at the bottom.
-- =============================================================================

-- =============================================================================
-- SECTION: UP MIGRATION
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Step 1: Create Backup Table for `salary_structures`
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `_backup_salary_structures_ctc_20261103` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `old_ctc` DOUBLE NOT NULL DEFAULT 0,
  `old_grossSalary` DOUBLE NOT NULL DEFAULT 0,
  `backed_up_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `_backup_salary_structures_emp_idx` (`employeeId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Insert current snapshots (idempotent: ignore if already backed up)
INSERT IGNORE INTO `_backup_salary_structures_ctc_20261103` (`id`, `employeeId`, `old_ctc`, `old_grossSalary`, `backed_up_at`)
SELECT `id`, `employeeId`, `ctc`, `grossSalary`, NOW(3)
FROM `salary_structures`;

-- -----------------------------------------------------------------------------
-- Step 2: Update Active `salary_structures`
-- Set Annual CTC = Monthly Gross * 12 for all active employee salary structures.
-- Monthly Gross remains untouched as the single source of truth.
-- -----------------------------------------------------------------------------
UPDATE `salary_structures`
SET
  `ctc` = ROUND(`grossSalary` * 12, 2),
  `updatedAt` = NOW(3)
WHERE `grossSalary` > 0;

-- -----------------------------------------------------------------------------
-- Step 3: Backup & Update `salary_structure_months` (if table exists)
-- Exclude historical months where finalized ('paid') payslips exist.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `_backup_salary_structure_months_ctc_20261103` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `periodKey` VARCHAR(7) COLLATE utf8mb4_unicode_ci NOT NULL,
  `old_monthlyCtc` DOUBLE NOT NULL DEFAULT 0,
  `old_yearlyCtc` DOUBLE NOT NULL DEFAULT 0,
  `old_grossSalary` DOUBLE NOT NULL DEFAULT 0,
  `backed_up_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `_backup_salary_struct_months_emp_period_idx` (`employeeId`, `periodKey`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Back up only active/current non-finalized monthly rows
DROP PROCEDURE IF EXISTS `sp_update_salary_structure_months_ctc`;
DELIMITER $$
CREATE PROCEDURE `sp_update_salary_structure_months_ctc`()
BEGIN
  DECLARE table_exists INT DEFAULT 0;
  SELECT COUNT(*) INTO table_exists
  FROM information_schema.tables
  WHERE table_schema = DATABASE()
    AND table_name = 'salary_structure_months';

  IF table_exists > 0 THEN
    -- Backup existing records
    INSERT IGNORE INTO `_backup_salary_structure_months_ctc_20261103`
      (`id`, `employeeId`, `periodKey`, `old_monthlyCtc`, `old_yearlyCtc`, `old_grossSalary`, `backed_up_at`)
    SELECT `id`, `employeeId`, `periodKey`, `monthlyCtc`, `yearlyCtc`, `grossSalary`, NOW(3)
    FROM `salary_structure_months`;

    -- Update active & future month structures (leaving finalized past months untouched)
    UPDATE `salary_structure_months`
    SET
      `monthlyCtc` = `grossSalary`,
      `yearlyCtc` = ROUND(`grossSalary` * 12, 2),
      `updatedAt` = NOW(3)
    WHERE `grossSalary` > 0
      AND `periodKey` NOT IN (
        SELECT DISTINCT DATE_FORMAT(STR_TO_DATE(CONCAT('01 ', `month`), '%d %M %Y'), '%Y-%m')
        FROM `payslips`
        WHERE `status` = 'paid' AND `month` IS NOT NULL
      );
  END IF;
END $$
DELIMITER ;

CALL `sp_update_salary_structure_months_ctc`();
DROP PROCEDURE IF EXISTS `sp_update_salary_structure_months_ctc`;


-- =============================================================================
-- SECTION: DOWN MIGRATION (ROLLBACK)
-- Execute statements below only if rolling back this change.
-- =============================================================================
/*
-- 1. Restore `salary_structures` from backup snapshot
UPDATE `salary_structures` s
JOIN `_backup_salary_structures_ctc_20261103` b ON s.`id` = b.`id`
SET
  s.`ctc` = b.`old_ctc`,
  s.`updatedAt` = NOW(3);

-- 2. Restore `salary_structure_months` from backup snapshot (if table exists)
DROP PROCEDURE IF EXISTS `sp_rollback_salary_structure_months_ctc`;
DELIMITER $$
CREATE PROCEDURE `sp_rollback_salary_structure_months_ctc`()
BEGIN
  DECLARE table_exists INT DEFAULT 0;
  SELECT COUNT(*) INTO table_exists
  FROM information_schema.tables
  WHERE table_schema = DATABASE()
    AND table_name = 'salary_structure_months';

  IF table_exists > 0 THEN
    UPDATE `salary_structure_months` m
    JOIN `_backup_salary_structure_months_ctc_20261103` b ON m.`id` = b.`id`
    SET
      m.`monthlyCtc` = b.`old_monthlyCtc`,
      m.`yearlyCtc` = b.`old_yearlyCtc`,
      m.`updatedAt` = NOW(3);
  END IF;
END $$
DELIMITER ;

CALL `sp_rollback_salary_structure_months_ctc`();
DROP PROCEDURE IF EXISTS `sp_rollback_salary_structure_months_ctc`;

-- 3. Cleanup backup tables (optional, after verifying rollback)
-- DROP TABLE IF EXISTS `_backup_salary_structures_ctc_20261103`;
-- DROP TABLE IF EXISTS `_backup_salary_structure_months_ctc_20261103`;
*/
