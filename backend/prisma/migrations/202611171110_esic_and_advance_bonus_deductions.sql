-- =============================================================================
-- Migration: ESIC Deductions & Advance Bonus Salary Structure Enhancements
-- File: 202611171110_esic_and_advance_bonus_deductions.sql
-- Database: MySQL (CMK HRMS)
-- Timestamp: 2026-11-17 11:10
--
-- PURPOSE:
--   1. Adds statutory ESIC deduction configuration to `salary_structures`
--      supporting both percentage-based (% of Gross, default 0.75%) and
--      fixed amount-based (₹) deductions.
--   2. Adds optional Advance Bonus component to `salary_structures`,
--      `salary_structure_months`, and `payslips` following the formula:
--      Gross = BASIC + HRA + ADVANCE BONUS (Optional).
--   3. Idempotently verifies and adds multi-stage permission approval columns
--      to `attendance_permissions` if not already present.
--
-- TABLES & COLUMNS INVOLVED:
--   1. `salary_structures`:
--        - `esicType`               VARCHAR(20) DEFAULT 'percentage'
--        - `esicValue`              DOUBLE DEFAULT 0.75
--        - `advanceBonusApplicable` TINYINT(1) DEFAULT 0
--        - `advanceBonusAmount`     DOUBLE DEFAULT 0
--   2. `salary_structure_months`:
--        - `advanceBonus`           DOUBLE DEFAULT 0
--   3. `payslips`:
--        - `advanceBonus`           DOUBLE DEFAULT 0
--   4. `attendance_permissions`:
--        - Multi-stage approval metadata columns (manager/hr workflows)
--
-- HOW TO RUN:
--   UP Migration:
--     mysql -u <user> -p <database_name> < backend/prisma/migrations/202611171110_esic_and_advance_bonus_deductions.sql
--
-- DOWN Rollback:
--   See the rollback statements in the DOWN section at the bottom.
-- =============================================================================

-- =============================================================================
-- SECTION: UP MIGRATION (IDEMPOTENT STORED PROCEDURES)
-- =============================================================================

DROP PROCEDURE IF EXISTS `sp_migrate_esic_and_advance_bonus`;

DELIMITER $$
CREATE PROCEDURE `sp_migrate_esic_and_advance_bonus`()
BEGIN
  DECLARE col_exists INT DEFAULT 0;

  -- ---------------------------------------------------------------------------
  -- 1. Table `salary_structures`
  -- ---------------------------------------------------------------------------

  -- Column: esicType
  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'salary_structures'
    AND COLUMN_NAME = 'esicType';
  IF col_exists = 0 THEN
    ALTER TABLE `salary_structures`
      ADD COLUMN `esicType` VARCHAR(20) NOT NULL DEFAULT 'percentage'
      COMMENT 'Statutory ESIC calculation type: percentage or amount'
      AFTER `esicApplicable`;
  END IF;

  -- Column: esicValue
  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'salary_structures'
    AND COLUMN_NAME = 'esicValue';
  IF col_exists = 0 THEN
    ALTER TABLE `salary_structures`
      ADD COLUMN `esicValue` DOUBLE NOT NULL DEFAULT 0.75
      COMMENT 'Statutory ESIC value: percentage rate or fixed monthly amount'
      AFTER `esicType`;
  END IF;

  -- Column: advanceBonusApplicable
  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'salary_structures'
    AND COLUMN_NAME = 'advanceBonusApplicable';
  IF col_exists = 0 THEN
    ALTER TABLE `salary_structures`
      ADD COLUMN `advanceBonusApplicable` TINYINT(1) NOT NULL DEFAULT 0
      COMMENT 'Whether advance bonus is included in monthly wage structure'
      AFTER `esicValue`;
  END IF;

  -- Column: advanceBonusAmount
  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'salary_structures'
    AND COLUMN_NAME = 'advanceBonusAmount';
  IF col_exists = 0 THEN
    ALTER TABLE `salary_structures`
      ADD COLUMN `advanceBonusAmount` DOUBLE NOT NULL DEFAULT 0
      COMMENT 'Monthly advance bonus amount (Basic + HRA + Advance Bonus = Gross)'
      AFTER `advanceBonusApplicable`;
  END IF;

  -- ---------------------------------------------------------------------------
  -- 2. Table `salary_structure_months`
  -- ---------------------------------------------------------------------------

  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'salary_structure_months'
    AND COLUMN_NAME = 'advanceBonus';
  IF col_exists = 0 THEN
    ALTER TABLE `salary_structure_months`
      ADD COLUMN `advanceBonus` DOUBLE NOT NULL DEFAULT 0
      COMMENT 'Monthly advance bonus component for historical snapshot'
      AFTER `hra`;
  END IF;

  -- ---------------------------------------------------------------------------
  -- 3. Table `payslips`
  -- ---------------------------------------------------------------------------

  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'payslips'
    AND COLUMN_NAME = 'advanceBonus';
  IF col_exists = 0 THEN
    ALTER TABLE `payslips`
      ADD COLUMN `advanceBonus` DOUBLE NOT NULL DEFAULT 0
      COMMENT 'Monthly advance bonus paid out in payslip'
      AFTER `specialAllowance`;
  END IF;

  -- ---------------------------------------------------------------------------
  -- 4. Table `attendance_permissions` (Multi-stage approvals)
  -- ---------------------------------------------------------------------------

  -- Column: currentStage
  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'attendance_permissions'
    AND COLUMN_NAME = 'currentStage';
  IF col_exists = 0 THEN
    ALTER TABLE `attendance_permissions`
      ADD COLUMN `currentStage` VARCHAR(30) NULL AFTER `status`;
  END IF;

  -- Column: approvedByName
  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'attendance_permissions'
    AND COLUMN_NAME = 'approvedByName';
  IF col_exists = 0 THEN
    ALTER TABLE `attendance_permissions`
      ADD COLUMN `approvedByName` VARCHAR(100) NULL AFTER `approvedById`;
  END IF;

  -- Column: managerApprovalStatus
  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'attendance_permissions'
    AND COLUMN_NAME = 'managerApprovalStatus';
  IF col_exists = 0 THEN
    ALTER TABLE `attendance_permissions`
      ADD COLUMN `managerApprovalStatus` VARCHAR(30) NULL AFTER `approvedAt`;
  END IF;

  -- Column: managerApprovedById
  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'attendance_permissions'
    AND COLUMN_NAME = 'managerApprovedById';
  IF col_exists = 0 THEN
    ALTER TABLE `attendance_permissions`
      ADD COLUMN `managerApprovedById` VARCHAR(100) NULL AFTER `managerApprovalStatus`;
  END IF;

  -- Column: managerApprovedByName
  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'attendance_permissions'
    AND COLUMN_NAME = 'managerApprovedByName';
  IF col_exists = 0 THEN
    ALTER TABLE `attendance_permissions`
      ADD COLUMN `managerApprovedByName` VARCHAR(100) NULL AFTER `managerApprovedById`;
  END IF;

  -- Column: managerApprovedAt
  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'attendance_permissions'
    AND COLUMN_NAME = 'managerApprovedAt';
  IF col_exists = 0 THEN
    ALTER TABLE `attendance_permissions`
      ADD COLUMN `managerApprovedAt` DATETIME(3) NULL AFTER `managerApprovedByName`;
  END IF;

  -- Column: hrApprovalStatus
  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'attendance_permissions'
    AND COLUMN_NAME = 'hrApprovalStatus';
  IF col_exists = 0 THEN
    ALTER TABLE `attendance_permissions`
      ADD COLUMN `hrApprovalStatus` VARCHAR(30) NULL AFTER `managerApprovedAt`;
  END IF;

  -- Column: hrApprovedById
  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'attendance_permissions'
    AND COLUMN_NAME = 'hrApprovedById';
  IF col_exists = 0 THEN
    ALTER TABLE `attendance_permissions`
      ADD COLUMN `hrApprovedById` VARCHAR(100) NULL AFTER `hrApprovalStatus`;
  END IF;

  -- Column: hrApprovedByName
  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'attendance_permissions'
    AND COLUMN_NAME = 'hrApprovedByName';
  IF col_exists = 0 THEN
    ALTER TABLE `attendance_permissions`
      ADD COLUMN `hrApprovedByName` VARCHAR(100) NULL AFTER `hrApprovedById`;
  END IF;

  -- Column: hrApprovedAt
  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'attendance_permissions'
    AND COLUMN_NAME = 'hrApprovedAt';
  IF col_exists = 0 THEN
    ALTER TABLE `attendance_permissions`
      ADD COLUMN `hrApprovedAt` DATETIME(3) NULL AFTER `hrApprovedByName`;
  END IF;

  -- Column: rejectedStage
  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'attendance_permissions'
    AND COLUMN_NAME = 'rejectedStage';
  IF col_exists = 0 THEN
    ALTER TABLE `attendance_permissions`
      ADD COLUMN `rejectedStage` VARCHAR(30) NULL AFTER `hrApprovedAt`;
  END IF;

  -- Column: rejectedByName
  SELECT COUNT(*) INTO col_exists
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'attendance_permissions'
    AND COLUMN_NAME = 'rejectedByName';
  IF col_exists = 0 THEN
    ALTER TABLE `attendance_permissions`
      ADD COLUMN `rejectedByName` VARCHAR(100) NULL AFTER `rejectedStage`;
  END IF;

END $$
DELIMITER ;

-- Execute the idempotent migration procedure
CALL `sp_migrate_esic_and_advance_bonus`();

-- Clean up migration procedure after execution
DROP PROCEDURE IF EXISTS `sp_migrate_esic_and_advance_bonus`;

-- =============================================================================
-- VERIFICATION QUERY
-- =============================================================================
-- Run the following to confirm all columns are present:
--
-- SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT
-- FROM INFORMATION_SCHEMA.COLUMNS
-- WHERE TABLE_SCHEMA = DATABASE()
--   AND (
--     (TABLE_NAME = 'salary_structures' AND COLUMN_NAME IN ('esicType', 'esicValue', 'advanceBonusApplicable', 'advanceBonusAmount'))
--     OR (TABLE_NAME = 'salary_structure_months' AND COLUMN_NAME = 'advanceBonus')
--     OR (TABLE_NAME = 'payslips' AND COLUMN_NAME = 'advanceBonus')
--     OR (TABLE_NAME = 'attendance_permissions' AND COLUMN_NAME IN ('currentStage', 'managerApprovalStatus', 'hrApprovalStatus'))
--   );

-- =============================================================================
-- SECTION: DOWN ROLLBACK (EXECUTE ONLY IF ROLLING BACK THIS MIGRATION)
-- =============================================================================
--
-- ALTER TABLE `salary_structures`
--   DROP COLUMN IF EXISTS `advanceBonusAmount`,
--   DROP COLUMN IF EXISTS `advanceBonusApplicable`,
--   DROP COLUMN IF EXISTS `esicValue`,
--   DROP COLUMN IF EXISTS `esicType`;
--
-- ALTER TABLE `salary_structure_months`
--   DROP COLUMN IF EXISTS `advanceBonus`;
--
-- ALTER TABLE `payslips`
--   DROP COLUMN IF EXISTS `advanceBonus`;
--
-- ALTER TABLE `attendance_permissions`
--   DROP COLUMN IF EXISTS `rejectedByName`,
--   DROP COLUMN IF EXISTS `rejectedStage`,
--   DROP COLUMN IF EXISTS `hrApprovedAt`,
--   DROP COLUMN IF EXISTS `hrApprovedByName`,
--   DROP COLUMN IF EXISTS `hrApprovedById`,
--   DROP COLUMN IF EXISTS `hrApprovalStatus`,
--   DROP COLUMN IF EXISTS `managerApprovedAt`,
--   DROP COLUMN IF EXISTS `managerApprovedByName`,
--   DROP COLUMN IF EXISTS `managerApprovedById`,
--   DROP COLUMN IF EXISTS `managerApprovalStatus`,
--   DROP COLUMN IF EXISTS `approvedByName`,
--   DROP COLUMN IF EXISTS `currentStage`;
-- =============================================================================
