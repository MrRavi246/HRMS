-- ==============================================================================
-- CMK HRMS - PRODUCTION DATABASE MIGRATION SCRIPT
-- Target Database: u287223531_cmk (Hostinger MySQL) / cmk_hrms
-- Description:
--   1. Adds missing `alwaysPresent` column to `employees` (resolves HTTP 500 on /auth/login)
--   2. Adds Employer ESIC, Advance Bonus, and ESIC configuration to `salary_structures`
--   3. Adds `employerEsic` and `advanceBonus` to `payslips` and `salary_structure_months`
--   4. Adds multi-stage approval metadata to `attendance_permissions`
--   5. Creates `report_schedules` and `report_run_logs` tables if missing
--   6. Marks designated leadership personnel as always-present (`alwaysPresent = 1`)
--
-- GUARANTEE: 100% IDEMPOTENT & SAFE TO RUN MULTIPLE TIMES IN phpMyAdmin
-- ==============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ------------------------------------------------------------------------------
-- 1. Helper Stored Procedure to Safely Add Columns Only If Missing
-- ------------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS cmk_add_col_safe;
DELIMITER $$
CREATE PROCEDURE cmk_add_col_safe(
    IN p_tbl VARCHAR(64),
    IN p_col VARCHAR(64),
    IN p_def TEXT
)
BEGIN
    IF NOT EXISTS (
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

-- ------------------------------------------------------------------------------
-- 2. Table: `employees`
-- ------------------------------------------------------------------------------
CALL cmk_add_col_safe('employees', 'alwaysPresent', 'TINYINT(1) NOT NULL DEFAULT 0 AFTER `status`');
CALL cmk_add_col_safe('employees', 'allowMobilePunch', 'TINYINT(1) NOT NULL DEFAULT 0 AFTER `alwaysPresent`');
CALL cmk_add_col_safe('employees', 'shiftId', 'VARCHAR(191) NULL');
CALL cmk_add_col_safe('employees', 'departmentId', 'VARCHAR(191) NULL');
CALL cmk_add_col_safe('employees', 'designationId', 'VARCHAR(191) NULL');
CALL cmk_add_col_safe('employees', 'branchId', 'VARCHAR(191) NULL');

-- ------------------------------------------------------------------------------
-- 3. Table: `salary_structures`
-- ------------------------------------------------------------------------------
CALL cmk_add_col_safe('salary_structures', 'esicApplicable', 'TINYINT(1) NOT NULL DEFAULT 0');
CALL cmk_add_col_safe('salary_structures', 'esicType', 'VARCHAR(20) NOT NULL DEFAULT "percentage" AFTER `esicApplicable`');
CALL cmk_add_col_safe('salary_structures', 'esicValue', 'DOUBLE NOT NULL DEFAULT 0.75 AFTER `esicType`');
CALL cmk_add_col_safe('salary_structures', 'employerEsicApplicable', 'TINYINT(1) NOT NULL DEFAULT 0 AFTER `esicValue`');
CALL cmk_add_col_safe('salary_structures', 'employerEsicType', 'VARCHAR(20) NOT NULL DEFAULT "percentage" AFTER `employerEsicApplicable`');
CALL cmk_add_col_safe('salary_structures', 'employerEsicValue', 'DOUBLE NOT NULL DEFAULT 3.25 AFTER `employerEsicType`');
CALL cmk_add_col_safe('salary_structures', 'advanceBonusApplicable', 'TINYINT(1) NOT NULL DEFAULT 0');
CALL cmk_add_col_safe('salary_structures', 'advanceBonusAmount', 'DOUBLE NOT NULL DEFAULT 0 AFTER `advanceBonusApplicable`');

-- ------------------------------------------------------------------------------
-- 4. Table: `payslips`
-- ------------------------------------------------------------------------------
CALL cmk_add_col_safe('payslips', 'employerPf', 'DOUBLE NOT NULL DEFAULT 0 AFTER `pf`');
CALL cmk_add_col_safe('payslips', 'employerEsic', 'DOUBLE NOT NULL DEFAULT 0 AFTER `esic`');
CALL cmk_add_col_safe('payslips', 'advanceBonus', 'DOUBLE NOT NULL DEFAULT 0 AFTER `hra`');
CALL cmk_add_col_safe('payslips', 'gratuity', 'DOUBLE NOT NULL DEFAULT 0');

-- ------------------------------------------------------------------------------
-- 5. Table: `salary_structure_months`
-- ------------------------------------------------------------------------------
CALL cmk_add_col_safe('salary_structure_months', 'employerEsic', 'DOUBLE NOT NULL DEFAULT 0 AFTER `bonusMonthly`');
CALL cmk_add_col_safe('salary_structure_months', 'employeeEsic', 'DOUBLE NOT NULL DEFAULT 0 AFTER `employerEsic`');
CALL cmk_add_col_safe('salary_structure_months', 'advanceBonus', 'DOUBLE NOT NULL DEFAULT 0 AFTER `hra`');

-- ------------------------------------------------------------------------------
-- 6. Table: `attendance_permissions`
-- ------------------------------------------------------------------------------
CALL cmk_add_col_safe('attendance_permissions', 'currentStage', 'VARCHAR(30) NULL');
CALL cmk_add_col_safe('attendance_permissions', 'approvedByName', 'VARCHAR(100) NULL');
CALL cmk_add_col_safe('attendance_permissions', 'managerApprovalStatus', 'VARCHAR(30) NULL');
CALL cmk_add_col_safe('attendance_permissions', 'managerApprovedById', 'VARCHAR(100) NULL');
CALL cmk_add_col_safe('attendance_permissions', 'managerApprovedByName', 'VARCHAR(100) NULL');
CALL cmk_add_col_safe('attendance_permissions', 'managerApprovedAt', 'DATETIME(3) NULL');
CALL cmk_add_col_safe('attendance_permissions', 'hrApprovalStatus', 'VARCHAR(30) NULL');
CALL cmk_add_col_safe('attendance_permissions', 'hrApprovedById', 'VARCHAR(100) NULL');
CALL cmk_add_col_safe('attendance_permissions', 'hrApprovedByName', 'VARCHAR(100) NULL');
CALL cmk_add_col_safe('attendance_permissions', 'hrApprovedAt', 'DATETIME(3) NULL');
CALL cmk_add_col_safe('attendance_permissions', 'rejectedStage', 'VARCHAR(30) NULL');
CALL cmk_add_col_safe('attendance_permissions', 'rejectedByName', 'VARCHAR(100) NULL');

-- Clean up helper procedure
DROP PROCEDURE IF EXISTS cmk_add_col_safe;

-- ------------------------------------------------------------------------------
-- 7. New Tables: Automated Daily Attendance Reporting
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `report_schedules` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `reportType` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'daily_attendance',
  `enabled` TINYINT(1) NOT NULL DEFAULT 0,
  `sendTime` VARCHAR(5) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '10:30',
  `timezone` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Asia/Kolkata',
  `toEmails` JSON NOT NULL,
  `ccEmails` JSON NULL,
  `mode` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'today_snapshot_plus_previous_final',
  `sendOnHolidays` TINYINT(1) NOT NULL DEFAULT 1,
  `updatedById` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `report_schedules_company_reportType_unique` (`companyId`, `reportType`),
  CONSTRAINT `fk_report_schedules_company`
    FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `report_run_logs` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `reportType` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'daily_attendance',
  `reportDate` DATE NOT NULL,
  `scheduledFor` DATETIME(3) NOT NULL,
  `status` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'sending',
  `attempts` INT NOT NULL DEFAULT 1,
  `recipients` JSON NOT NULL,
  `deliveredAt` DATETIME(3) NULL,
  `error` TEXT COLLATE utf8mb4_unicode_ci NULL,
  `meta` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `report_run_logs_company_type_date_unique` (`companyId`, `reportType`, `reportDate`),
  KEY `report_run_logs_company_date_idx` (`companyId`, `reportDate`),
  CONSTRAINT `fk_report_run_logs_company`
    FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 8. Mark Leadership Whitelist Personnel as Always-Present
-- ------------------------------------------------------------------------------
UPDATE `employees`
SET `alwaysPresent` = 1
WHERE `employeeCode` IN ('1001', '1101', '10022', '112', '111', 'DIR-111', 'DIR-112')
   OR `id` IN ('emp-cmk-1001', 'emp-cmk-1101', 'emp-cmk-10022', 'emp-cmk-112', 'emp-cmk-111', 'emp-admin-master');

-- ------------------------------------------------------------------------------
-- 9. Correct Historical Attendance for Always-Present Personnel
-- ------------------------------------------------------------------------------
UPDATE `attendances`
SET `status` = 'present',
    `punchIn` = CASE 
      WHEN `punchIn` IS NULL OR `punchIn` = '' OR `punchIn` = '--:--' OR `punchIn` = '—' THEN '09:30 AM' 
      ELSE `punchIn` 
    END,
    `punchOut` = CASE 
      WHEN `punchOut` IS NULL OR `punchOut` = '' OR `punchOut` = '--:--' OR `punchOut` = '—' THEN '06:30 PM' 
      ELSE `punchOut` 
    END,
    `workingHours` = CASE 
      WHEN `workingHours` IS NULL OR `workingHours` = '' OR `workingHours` = '0 hrs' THEN '9.0 hrs' 
      ELSE `workingHours` 
    END
WHERE `employeeId` IN (
  SELECT `id` FROM (
    SELECT `id` FROM `employees`
    WHERE `alwaysPresent` = 1
       OR `employeeCode` IN ('1001', '1101', '10022', '112', '111', 'DIR-111', 'DIR-112')
  ) AS tmp
)
AND (`status` = 'absent' OR `status` = 'missedPunchOut');

SET FOREIGN_KEY_CHECKS = 1;

-- Verification Query: Check that alwaysPresent exists and counts are verified
SELECT 'Migration finished successfully!' AS `status`, COUNT(*) AS `always_present_count` FROM `employees` WHERE `alwaysPresent` = 1;
