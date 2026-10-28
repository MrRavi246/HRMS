-- =============================================================================
-- CMK HRMS: Database Migration Patch - Branch-Wise Weekly Off Configuration
-- Target Database: MySQL 8.0+ / MariaDB / Hostinger phpMyAdmin
-- Description: Adds weeklyOff column to branches table and synchronizes
--              weekly-off schedules across branches, employees, and masters.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- OPTION A: DIRECT ALTER (Run if weeklyOff column is not yet added to branches)
-- -----------------------------------------------------------------------------
-- If you run queries one-by-one in phpMyAdmin or MySQL Workbench, execute:
-- ALTER TABLE `branches` ADD COLUMN `weeklyOff` VARCHAR(50) NOT NULL DEFAULT 'Sunday';


-- -----------------------------------------------------------------------------
-- OPTION B: SAFE & IDEMPOTENT PROCEDURE (Can be executed multiple times safely)
-- -----------------------------------------------------------------------------
DELIMITER //

DROP PROCEDURE IF EXISTS `ApplyBranchWeeklyOffPatch` //

CREATE PROCEDURE `ApplyBranchWeeklyOffPatch`()
BEGIN
  -- 1. Add weeklyOff to branches table if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS 
    WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'branches' 
      AND COLUMN_NAME = 'weeklyOff'
  ) THEN
    ALTER TABLE `branches` ADD COLUMN `weeklyOff` VARCHAR(50) NOT NULL DEFAULT 'Sunday';
  END IF;

  -- 2. Add weeklyOff to employees table if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS 
    WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'employees' 
      AND COLUMN_NAME = 'weeklyOff'
  ) THEN
    ALTER TABLE `employees` ADD COLUMN `weeklyOff` VARCHAR(50) NOT NULL DEFAULT 'Sunday';
  END IF;

  -- 3. Add weeklyOff to employee_masters table if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS 
    WHERE TABLE_SCHEMA = DATABASE() 
      AND TABLE_NAME = 'employee_masters' 
      AND COLUMN_NAME = 'weeklyOff'
  ) THEN
    ALTER TABLE `employee_masters` ADD COLUMN `weeklyOff` VARCHAR(50) NULL DEFAULT 'Sunday';
  END IF;

  -- 4. Set fallback default for any existing branches where weeklyOff is NULL or empty
  UPDATE `branches`
  SET `weeklyOff` = 'Sunday'
  WHERE `weeklyOff` IS NULL OR `weeklyOff` = '';

  -- 5. Synchronize all employees' weekly-off with their assigned branch
  -- 5A. Sync by direct branchId link
  UPDATE `employees` e
  JOIN `branches` b ON e.`branchId` = b.`id`
  SET e.`weeklyOff` = b.`weeklyOff`
  WHERE b.`weeklyOff` IS NOT NULL AND b.`weeklyOff` != '';

  -- 5B. Sync by branch name match if branchId was not linked yet
  UPDATE `employees` e
  JOIN `branches` b ON LOWER(TRIM(e.`branch`)) = LOWER(TRIM(b.`name`))
  SET e.`weeklyOff` = b.`weeklyOff`
  WHERE e.`branchId` IS NULL;

  -- 5C. Synchronize employee_masters table records
  UPDATE `employee_masters` em
  JOIN `employees` e ON em.`employeeId` = e.`id`
  SET em.`weeklyOff` = e.`weeklyOff`;

END //

DELIMITER ;

-- Execute the procedure
CALL `ApplyBranchWeeklyOffPatch`();

-- Clean up procedure after execution
DROP PROCEDURE IF EXISTS `ApplyBranchWeeklyOffPatch`;


-- -----------------------------------------------------------------------------
-- VERIFICATION QUERIES (Inspect branches and employee weekly off distribution)
-- -----------------------------------------------------------------------------
SELECT 
    b.`id` AS branch_id, 
    b.`code` AS branch_code, 
    b.`name` AS branch_name, 
    b.`weeklyOff` AS branch_weekly_off,
    COUNT(e.`id`) AS total_assigned_staff
FROM `branches` b
LEFT JOIN `employees` e ON e.`branchId` = b.`id`
GROUP BY b.`id`, b.`code`, b.`name`, b.`weeklyOff`
ORDER BY b.`name` ASC;

SELECT 
    `weeklyOff` AS employee_weekly_off, 
    COUNT(*) AS total_employees
FROM `employees`
GROUP BY `weeklyOff`;
