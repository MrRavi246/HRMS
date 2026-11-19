-- ============================================================================
-- Migration: Add `alwaysPresent` column to `employees` and clean up attendance
-- Timestamp: 2026-11-18 18:00 IST
-- Description:
--   1. Adds `alwaysPresent` BOOLEAN (TINYINT(1)) DEFAULT 0 column to `employees`.
--   2. Marks always-present leadership/directors (`alwaysPresent = 1`).
--   3. Corrects historical bogus `absent` and `missedPunchOut` attendance records
--      for always-present personnel to `present` (09:30 AM - 06:30 PM, 9.0 hrs).
-- ============================================================================

-- Step 1: Idempotently add column `alwaysPresent` to `employees` table
SET @col_exists = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'employees'
    AND COLUMN_NAME = 'alwaysPresent'
);

SET @ddl_add_col = IF(
  @col_exists = 0,
  'ALTER TABLE `employees` ADD COLUMN `alwaysPresent` TINYINT(1) NOT NULL DEFAULT 0 AFTER `status`;',
  'SELECT "Column employees.alwaysPresent already exists" AS info;'
);

PREPARE stmt_add_col FROM @ddl_add_col;
EXECUTE stmt_add_col;
DEALLOCATE PREPARE stmt_add_col;

-- Step 2: Set `alwaysPresent = 1` for leadership/executive personnel whitelist
UPDATE `employees`
SET `alwaysPresent` = 1
WHERE `employeeCode` IN ('1001', '1101', '10022', '112', '111', 'DIR-111', 'DIR-112')
   OR `id` IN ('emp-cmk-1001', 'emp-cmk-1101', 'emp-cmk-10022', 'emp-cmk-112', 'emp-cmk-111', 'emp-admin-master');

-- Step 3: Clean up historical attendance records where always-present employees
-- were auto-marked as 'absent' or flagged with 'missedPunchOut'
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
    END,
    `location` = CASE 
      WHEN `location` IS NULL OR `location` = '' OR `location` LIKE '%Auto Marked Absent%' OR `location` LIKE '%Unpunched%' THEN 'Corporate HQ' 
      ELSE `location` 
    END,
    `geofenceValid` = 1,
    `missedPunchOut` = 0,
    `missedPunchOutAt` = NULL
WHERE (`employeeId` IN ('emp-cmk-1001', 'emp-cmk-1101', 'emp-cmk-10022', 'emp-cmk-112', 'emp-cmk-111', 'emp-admin-master')
       OR `employeeId` IN (
         SELECT `id` FROM `employees` 
         WHERE `employeeCode` IN ('1001', '1101', '10022', '112', '111', 'DIR-111', 'DIR-112') 
            OR `alwaysPresent` = 1
       ))
  AND (`status` IN ('absent', 'not_punched', 'unpunched') OR `missedPunchOut` = 1);

-- Step 4: Verification Query
SELECT 
  e.id, 
  e.employeeCode, 
  u.name, 
  e.alwaysPresent,
  (SELECT COUNT(*) FROM `attendances` a WHERE a.employeeId = e.id AND a.status = 'absent') AS absent_count,
  (SELECT COUNT(*) FROM `attendances` a WHERE a.employeeId = e.id AND a.missedPunchOut = 1) AS missed_punch_count,
  (SELECT COUNT(*) FROM `attendances` a WHERE a.employeeId = e.id AND a.status = 'present') AS present_count
FROM `employees` e
LEFT JOIN `users` u ON e.userId = u.id
WHERE e.alwaysPresent = 1;

-- ============================================================================
-- ROLLBACK (if needed):
-- ALTER TABLE `employees` DROP COLUMN `alwaysPresent`;
-- ============================================================================
