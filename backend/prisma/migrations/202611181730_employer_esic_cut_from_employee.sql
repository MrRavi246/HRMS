-- =============================================================================
-- Migration: Employer-Side ESIC Contribution (Cut from Employee in Deduction)
-- File: 202611181730_employer_esic_cut_from_employee.sql
-- Database: MySQL (CMK HRMS)
-- Timestamp: 2026-11-18 17:30
--
-- PURPOSE:
--   1. Adds statutory Employer ESIC contribution configuration to `salary_structures`:
--      - `employerEsicApplicable` TINYINT(1) DEFAULT 0 (Boolean toggle)
--      - `employerEsicType`       VARCHAR(20) DEFAULT 'percentage' ('percentage' or 'amount')
--      - `employerEsicValue`      DOUBLE DEFAULT 3.25 (Statutory 3.25% of gross wages)
--   2. Ensures historical snapshot and payslip tables support employer ESIC:
--      - `salary_structure_months`: `employerEsic` DOUBLE DEFAULT 0
--      - `payslips`: `employerEsic` DOUBLE DEFAULT 0
--   3. Business Rule Context:
--      Under the employer-cost CTC model, when employer ESIC is enabled, the 3.25%
--      employer contribution is included in total employee deductions
--      (Total Deductions = PF + Employee ESIC + Employer ESIC + PT + TDS + Loans + Bonus)
--      so it is cut from employee side in deduction to calculate Net Take-Home Salary.
--
-- HOW TO RUN:
--   UP Migration:
--     mysql -u <user> -p <database_name> < backend/prisma/migrations/202611181730_employer_esic_cut_from_employee.sql
--
--   Or via Node / Prisma query:
--     npm --prefix backend run build
--
-- DOWN Rollback:
--   See the rollback statements in the DOWN section at the bottom.
-- =============================================================================

-- =============================================================================
-- SECTION: UP MIGRATION (IDEMPOTENT STORED PROCEDURE)
-- =============================================================================

DROP PROCEDURE IF EXISTS `sp_migrate_employer_esic`;

DELIMITER $$
CREATE PROCEDURE `sp_migrate_employer_esic`()
BEGIN
  DECLARE col_exists INT DEFAULT 0;

  -- ---------------------------------------------------------------------------
  -- 1. Table `salary_structures`
  -- ---------------------------------------------------------------------------

  -- Column: employerEsicApplicable
  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'salary_structures'
    AND COLUMN_NAME = 'employerEsicApplicable';
  IF col_exists = 0 THEN
    ALTER TABLE `salary_structures`
      ADD COLUMN `employerEsicApplicable` TINYINT(1) NOT NULL DEFAULT 0
      COMMENT 'Whether statutory employer ESIC (3.25%) is active and cut from employee in deductions'
      AFTER `esicValue`;
  END IF;

  -- Column: employerEsicType
  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'salary_structures'
    AND COLUMN_NAME = 'employerEsicType';
  IF col_exists = 0 THEN
    ALTER TABLE `salary_structures`
      ADD COLUMN `employerEsicType` VARCHAR(20) NOT NULL DEFAULT 'percentage'
      COMMENT 'Employer ESIC calculation type: percentage (% of gross) or fixed amount'
      AFTER `employerEsicApplicable`;
  END IF;

  -- Column: employerEsicValue
  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'salary_structures'
    AND COLUMN_NAME = 'employerEsicValue';
  IF col_exists = 0 THEN
    ALTER TABLE `salary_structures`
      ADD COLUMN `employerEsicValue` DOUBLE NOT NULL DEFAULT 3.25
      COMMENT 'Employer ESIC rate (statutory 3.25%) or fixed monthly deduction amount'
      AFTER `employerEsicType`;
  END IF;

  -- ---------------------------------------------------------------------------
  -- 2. Table `salary_structure_months` (Historical Month Snapshot)
  -- ---------------------------------------------------------------------------

  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'salary_structure_months'
    AND COLUMN_NAME = 'employerEsic';
  IF col_exists = 0 THEN
    ALTER TABLE `salary_structure_months`
      ADD COLUMN `employerEsic` DOUBLE NOT NULL DEFAULT 0
      COMMENT 'Monthly employer ESIC contribution component snapshot'
      AFTER `bonusMonthly`;
  END IF;

  -- ---------------------------------------------------------------------------
  -- 3. Table `payslips` (Generated Monthly Payslip Record)
  -- ---------------------------------------------------------------------------

  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'payslips'
    AND COLUMN_NAME = 'employerEsic';
  IF col_exists = 0 THEN
    ALTER TABLE `payslips`
      ADD COLUMN `employerEsic` DOUBLE NOT NULL DEFAULT 0
      COMMENT 'Employer ESIC deducted from monthly wages'
      AFTER `bonusProvision`;
  END IF;

END $$
DELIMITER ;

-- Execute the idempotent migration procedure
CALL `sp_migrate_employer_esic`();

-- Clean up stored procedure after execution
DROP PROCEDURE IF EXISTS `sp_migrate_employer_esic`;

-- =============================================================================
-- VERIFICATION QUERY
-- =============================================================================
-- Execute this query to confirm all columns are present:
--
-- SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT, EXTRA
-- FROM INFORMATION_SCHEMA.COLUMNS
-- WHERE TABLE_SCHEMA = DATABASE()
--   AND (
--     (TABLE_NAME = 'salary_structures' AND COLUMN_NAME IN ('employerEsicApplicable', 'employerEsicType', 'employerEsicValue'))
--     OR (TABLE_NAME = 'salary_structure_months' AND COLUMN_NAME = 'employerEsic')
--     OR (TABLE_NAME = 'payslips' AND COLUMN_NAME = 'employerEsic')
--   )
-- ORDER BY TABLE_NAME, ORDINAL_POSITION;

-- =============================================================================
-- SECTION: DOWN ROLLBACK (EXECUTE ONLY IF ROLLING BACK THIS MIGRATION)
-- =============================================================================
--
-- ALTER TABLE `salary_structures`
--   DROP COLUMN IF EXISTS `employerEsicValue`,
--   DROP COLUMN IF EXISTS `employerEsicType`,
--   DROP COLUMN IF EXISTS `employerEsicApplicable`;
--
-- ALTER TABLE `salary_structure_months`
--   DROP COLUMN IF EXISTS `employerEsic`;
--
-- ALTER TABLE `payslips`
--   DROP COLUMN IF EXISTS `employerEsic`;
-- =============================================================================
