-- CMK HRMS: Migration patch for weekly-off and leave policy
-- Safe, idempotent execution for MySQL / Hostinger

-- 1. Add weeklyOff column to employees table if not present
SET @col_exists = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'employees'
    AND COLUMN_NAME = 'weeklyOff'
);

SET @stmt = IF(@col_exists = 0,
  'ALTER TABLE employees ADD COLUMN weeklyOff VARCHAR(50) NOT NULL DEFAULT \'Wednesday\'',
  'SELECT 1'
);
PREPARE add_col_stmt FROM @stmt;
EXECUTE add_col_stmt;
DEALLOCATE PREPARE add_col_stmt;

-- 2. Populate weeklyOff for employees:
-- Office staff -> Sunday
UPDATE employees
SET weeklyOff = 'Sunday'
WHERE LOWER(workingSite) = 'office';

-- Plant staff / Production -> Wednesday
UPDATE employees
SET weeklyOff = 'Wednesday'
WHERE LOWER(workingSite) = 'plant' OR LOWER(department) = 'production';

-- 3. Synchronize weeklyOff in employee_masters table
UPDATE employee_masters em
JOIN employees e ON em.employeeId = e.id
SET em.weeklyOff = 'Sunday'
WHERE LOWER(e.workingSite) = 'office';

UPDATE employee_masters em
JOIN employees e ON em.employeeId = e.id
SET em.weeklyOff = 'Wednesday'
WHERE LOWER(e.workingSite) = 'plant' OR LOWER(e.department) = 'production';

