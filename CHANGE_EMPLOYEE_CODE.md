# MySQL Script: Change Employee Code Everywhere in Database

This document provides production-ready, transaction-safe SQL scripts to change an existing employee code to a new employee code across all tables and references in the **CMK HRMS** database.

---

## 1. Relational Architecture Overview

In CMK HRMS, transactional tables (`attendances`, `leave_requests`, `payslips`, `salary_structures`, `salary_structure_months`, `loans`, `assets`, `documents`, `expense_claims`, etc.) link to `employees.id` (UUID primary key). Therefore:
- Changing `employees.employeeCode` **preserves all historical foreign key relationships**.
- However, biometric logs, bonus cycles, achievements, and audit logs store denormalized `employeeCode` values and must be updated in tandem.

### Affected Tables & Columns

| Table | Column | Purpose |
| :--- | :--- | :--- |
| **`employees`** | `employeeCode` | Primary unique code (`@unique VARCHAR(50)`) |
| **`attendance_punch_logs`** | `employeeCode` | Biometric device & face kiosk punch entries |
| **`attendance_sync_errors`** | `employeeCode` | Biometric sync exception logs |
| **`employee_achievements`** | `employeeCode` | Employee recognition & badge records |
| **`bonus_records`** | `employeeCode` | Annual & Diwali bonus allocations |
| **`audit_logs`** | `targetId`, `targetName`, `summary` | System audit trail text references |
| **`notifications`** | `body` | Probation & system alert messages |
| **`bulk_attendance_uploads`** | `payloadJson` | Pending staged bulk uploads (JSON) |
| **`bulk_ctc_uploads`** | `payloadJson` | Pending staged bulk CTC uploads (JSON) |

---

## 2. Option A: Direct SQL Script (Recommended for Quick Runs)

Replace `'OLD_EMP_CODE'` and `'NEW_EMP_CODE'` with your actual values and run the script inside MySQL Workbench, phpMyAdmin, DBeaver, or MySQL CLI.

```sql
-- ==============================================================================
-- CMK HRMS: Update Employee Code Across the Entire Database
-- ==============================================================================

-- 1. Set your target employee codes (with utf8mb4_unicode_ci collation)
SET @old_code := 'OLD_EMP_CODE' COLLATE utf8mb4_unicode_ci;
SET @new_code := 'NEW_EMP_CODE' COLLATE utf8mb4_unicode_ci;

-- 2. Pre-Flight Validation
SELECT 
  id AS employeeId, 
  employeeCode, 
  department, 
  designation, 
  status 
FROM employees 
WHERE employeeCode = @old_code;

-- Check if new code already exists (MUST return 0 rows before proceeding)
SELECT 
  id, 
  employeeCode 
FROM employees 
WHERE employeeCode = @new_code;

-- ==============================================================================
-- 3. Execute Transactional Update
-- ==============================================================================
START TRANSACTION;

-- A. Update core employee record
UPDATE employees
SET 
  employeeCode = @new_code,
  updatedAt    = NOW()
WHERE employeeCode = @old_code;

-- B. Update Biometric Punch Logs
UPDATE attendance_punch_logs
SET employeeCode = @new_code
WHERE employeeCode = @old_code;

-- C. Update Biometric Sync Errors
UPDATE attendance_sync_errors
SET employeeCode = @new_code
WHERE employeeCode = @old_code;

-- D. Update Employee Achievements
UPDATE employee_achievements
SET 
  employeeCode = @new_code,
  updatedAt    = NOW()
WHERE employeeCode = @old_code;

-- E. Update Bonus Records
UPDATE bonus_records
SET 
  employeeCode = @new_code,
  updatedAt    = NOW()
WHERE employeeCode = @old_code;

-- F. Update Audit Logs (targetId and text descriptions)
UPDATE audit_logs
SET targetId = @new_code
WHERE targetType = 'employee' 
  AND targetId = @old_code;

UPDATE audit_logs
SET 
  targetName = REPLACE(targetName, CONCAT('(', @old_code, ')'), CONCAT('(', @new_code, ')')),
  summary    = REPLACE(summary,    CONCAT('(', @old_code, ')'), CONCAT('(', @new_code, ')'))
WHERE targetName LIKE CONCAT('%(', @old_code, ')%')
   OR summary    LIKE CONCAT('%(', @old_code, ')%');

-- G. Update Notification message bodies
UPDATE notifications
SET body = REPLACE(body, CONCAT('(', @old_code, ')'), CONCAT('(', @new_code, ')'))
WHERE body LIKE CONCAT('%(', @old_code, ')%');

-- H. Update Pending Bulk Staging Payloads (if any unapplied scans exist)
UPDATE bulk_attendance_uploads
SET payloadJson = REPLACE(payloadJson, CONCAT('"', @old_code, '"'), CONCAT('"', @new_code, '"'))
WHERE payloadJson LIKE CONCAT('%"', @old_code, '"%');

UPDATE bulk_ctc_uploads
SET payloadJson = REPLACE(payloadJson, CONCAT('"', @old_code, '"'), CONCAT('"', @new_code, '"'))
WHERE payloadJson LIKE CONCAT('%"', @old_code, '"%');

-- ==============================================================================
-- 4. Post-Flight Verification
-- ==============================================================================
SELECT 
  'employees' AS tableName, 
  COUNT(*) AS matchingRecords 
FROM employees 
WHERE employeeCode = @new_code
UNION ALL
SELECT 
  'attendance_punch_logs', 
  COUNT(*) 
FROM attendance_punch_logs 
WHERE employeeCode = @new_code
UNION ALL
SELECT 
  'attendance_sync_errors', 
  COUNT(*) 
FROM attendance_sync_errors 
WHERE employeeCode = @new_code
UNION ALL
SELECT 
  'employee_achievements', 
  COUNT(*) 
FROM employee_achievements 
WHERE employeeCode = @new_code
UNION ALL
SELECT 
  'bonus_records', 
  COUNT(*) 
FROM bonus_records 
WHERE employeeCode = @new_code;

-- Verify 0 records remain with old code
SELECT 
  'old_code_remaining' AS checkType,
  (
    (SELECT COUNT(*) FROM employees WHERE employeeCode = @old_code) +
    (SELECT COUNT(*) FROM attendance_punch_logs WHERE employeeCode = @old_code) +
    (SELECT COUNT(*) FROM attendance_sync_errors WHERE employeeCode = @old_code) +
    (SELECT COUNT(*) FROM employee_achievements WHERE employeeCode = @old_code) +
    (SELECT COUNT(*) FROM bonus_records WHERE employeeCode = @old_code)
  ) AS totalRemainingWithOldCode;

-- Review the output above. If all looks correct, COMMIT:
COMMIT;

-- If anything looked incorrect or failed, run:
-- ROLLBACK;
```

---

## 3. Option B: Reusable Stored Procedure (Atomic with Safety Guards)

If you need to change codes frequently or want built-in validation that automatically aborts if the new code already exists or the old code is missing:

```sql
DELIMITER //

DROP PROCEDURE IF EXISTS sp_change_employee_code //

CREATE PROCEDURE sp_change_employee_code(
  IN p_old_code VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  IN p_new_code VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
)
proc: BEGIN
  DECLARE v_emp_exists INT DEFAULT 0;
  DECLARE v_new_exists INT DEFAULT 0;
  DECLARE v_emp_id VARCHAR(191);

  -- 1. Input Validation
  IF p_old_code IS NULL OR TRIM(p_old_code) = '' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error: Old employee code cannot be empty.';
  END IF;

  IF p_new_code IS NULL OR TRIM(p_new_code) = '' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error: New employee code cannot be empty.';
  END IF;

  IF p_old_code = p_new_code THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error: Old and new employee codes are identical.';
  END IF;

  -- 2. Existence Checks
  SELECT id INTO v_emp_id FROM employees WHERE employeeCode = p_old_code LIMIT 1;
  IF v_emp_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error: Employee with given old employeeCode not found.';
  END IF;

  SELECT COUNT(*) INTO v_new_exists FROM employees WHERE employeeCode = p_new_code;
  IF v_new_exists > 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Error: Target employeeCode already in use by another employee.';
  END IF;

  -- 3. Atomic Transaction
  START TRANSACTION;

  -- Core employee
  UPDATE employees
  SET employeeCode = p_new_code, updatedAt = NOW()
  WHERE employeeCode = p_old_code;

  -- Punch logs
  UPDATE attendance_punch_logs
  SET employeeCode = p_new_code
  WHERE employeeCode = p_old_code;

  -- Biometric sync errors
  UPDATE attendance_sync_errors
  SET employeeCode = p_new_code
  WHERE employeeCode = p_old_code;

  -- Achievements
  UPDATE employee_achievements
  SET employeeCode = p_new_code, updatedAt = NOW()
  WHERE employeeCode = p_old_code;

  -- Bonus records
  UPDATE bonus_records
  SET employeeCode = p_new_code, updatedAt = NOW()
  WHERE employeeCode = p_old_code;

  -- Audit logs
  UPDATE audit_logs
  SET targetId = p_new_code
  WHERE targetType = 'employee' AND targetId = p_old_code;

  UPDATE audit_logs
  SET 
    targetName = REPLACE(targetName, CONCAT('(', p_old_code, ')'), CONCAT('(', p_new_code, ')')),
    summary    = REPLACE(summary,    CONCAT('(', p_old_code, ')'), CONCAT('(', p_new_code, ')'))
  WHERE targetName LIKE CONCAT('%(', p_old_code, ')%')
     OR summary    LIKE CONCAT('%(', p_old_code, ')%');

  -- Notifications
  UPDATE notifications
  SET body = REPLACE(body, CONCAT('(', p_old_code, ')'), CONCAT('(', p_new_code, ')'))
  WHERE body LIKE CONCAT('%(', p_old_code, ')%');

  -- Bulk uploads JSON
  UPDATE bulk_attendance_uploads
  SET payloadJson = REPLACE(payloadJson, CONCAT('"', p_old_code, '"'), CONCAT('"', p_new_code, '"'))
  WHERE payloadJson LIKE CONCAT('%"', p_old_code, '"%');

  UPDATE bulk_ctc_uploads
  SET payloadJson = REPLACE(payloadJson, CONCAT('"', p_old_code, '"'), CONCAT('"', p_new_code, '"'))
  WHERE payloadJson LIKE CONCAT('%"', p_old_code, '"%');

  COMMIT;

  -- 4. Result summary
  SELECT 
    v_emp_id AS employeeId,
    p_old_code AS oldCode,
    p_new_code AS newCode,
    'SUCCESS' AS status;
END //

DELIMITER ;
```

### Calling the Stored Procedure

```sql
CALL sp_change_employee_code('OLD_CODE_HERE', 'NEW_CODE_HERE');
```

---

## 4. Safety Checklist

1. **Backup First**:
   ```bash
   mysqldump -u <user> -p <database> employees attendance_punch_logs bonus_records > employee_code_backup.sql
   ```
2. **Collation Matching**:
   Always specify `COLLATE utf8mb4_unicode_ci` when using session variables in MySQL 8 to prevent `Illegal mix of collations (utf8mb4_unicode_ci,IMPLICIT) and (utf8mb4_0900_ai_ci,IMPLICIT)` errors.
3. **Biometric Device Synchronization**:
   If you sync attendance with physical biometric machines (e.g., eSSL, ZKTeco) using employee code as the user enroll ID on the device, ensure the device ID is also updated on the hardware or kiosk.

