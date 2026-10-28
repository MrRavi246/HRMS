-- ==============================================================================
-- CMK HRMS: Complete Employee Hard-Delete Script (MySQL Admin / phpMyAdmin)
-- ==============================================================================
-- INSTRUCTIONS:
-- 1. Replace 'EMP-XXXX' on the SET line below with the Employee Code (e.g. 'EMP-7873')
--    or the internal UUID (e.g. '143d41ac-a601-4d45-9e09-af5f1f757dc0').
-- 2. Paste and run this script in phpMyAdmin, Adminer, MySQL Workbench, or MySQL CLI.
-- ==============================================================================

START TRANSACTION;

-- >>> 1. SET THE TARGET EMPLOYEE IDENTIFIER HERE <<<
SET @TARGET_ID = _utf8mb4'EMP-XXXX' COLLATE utf8mb4_unicode_ci;

-- >>> 2. RESOLVE INTERNAL IDENTIFIERS <<<
SET @EMP_ID = NULL;
SET @USER_ID = NULL;
SET @EMP_CODE = NULL;

SELECT 
  @EMP_ID := id, 
  @USER_ID := userId, 
  @EMP_CODE := employeeCode 
FROM employees 
WHERE id = @TARGET_ID 
   OR employeeCode = @TARGET_ID 
LIMIT 1;

-- Fallback check in employee_masters if already missing in employees table
SELECT 
  @EMP_ID := COALESCE(@EMP_ID, employeeId)
FROM employee_masters 
WHERE employeeId = @TARGET_ID 
LIMIT 1;

-- Temporarily bypass foreign key checks to prevent circular dependency errors
SET FOREIGN_KEY_CHECKS = 0;

-- ------------------------------------------------------------------------------
-- 3. UNLINK REFERENCES (Manager, Project Owner, Asset Assignee, Candidate)
-- ------------------------------------------------------------------------------
UPDATE employees 
SET reportingManagerId = NULL, reportingManagerName = NULL 
WHERE reportingManagerId = @EMP_ID;

UPDATE projects 
SET ownerId = NULL, ownerName = NULL 
WHERE ownerId = @EMP_ID;

UPDATE assets 
SET employeeId = NULL 
WHERE employeeId = @EMP_ID;

UPDATE candidates 
SET employeeId = NULL 
WHERE employeeId = @EMP_ID;

UPDATE audit_logs 
SET userId = NULL 
WHERE userId = @USER_ID;

-- ------------------------------------------------------------------------------
-- 4. ATTENDANCE & BIOMETRIC DATA
-- ------------------------------------------------------------------------------
DELETE FROM attendances 
WHERE employeeId = @EMP_ID;

DELETE FROM attendance_permissions 
WHERE employeeId = @EMP_ID;

DELETE FROM attendance_punch_logs 
WHERE employeeId = @EMP_ID 
   OR employeeCode = @EMP_CODE;

DELETE FROM attendance_sync_errors 
WHERE employeeCode = @EMP_CODE;

DELETE FROM biometric_audit_logs 
WHERE employeeId = @EMP_ID;

DELETE FROM face_enrollments 
WHERE employeeId = @EMP_ID;

DELETE FROM fingerprint_enrollments 
WHERE employeeId = @EMP_ID;

-- ------------------------------------------------------------------------------
-- 5. LEAVES, PAYROLL, CTC, LOANS & EXPENSES
-- ------------------------------------------------------------------------------
DELETE FROM leave_requests 
WHERE employeeId = @EMP_ID;

DELETE FROM leave_balances 
WHERE employeeId = @EMP_ID;

DELETE FROM leave_accrual_logs 
WHERE employeeId = @EMP_ID;

DELETE FROM leave_adjustments 
WHERE employeeId = @EMP_ID;

DELETE FROM payslips 
WHERE employeeId = @EMP_ID;

DELETE FROM salary_structures 
WHERE employeeId = @EMP_ID;

DELETE FROM salary_revisions 
WHERE employeeId = @EMP_ID;

DELETE FROM ctc_change_histories 
WHERE employeeId = @EMP_ID;

DELETE FROM bonus_records 
WHERE employeeId = @EMP_ID 
   OR employeeCode = @EMP_CODE;

DELETE FROM expense_claims 
WHERE employeeId = @EMP_ID;

-- Delete loan repayments first, then loans
DELETE FROM loan_repayments 
WHERE loanId IN (SELECT id FROM loans WHERE employeeId = @EMP_ID);

DELETE FROM loans 
WHERE employeeId = @EMP_ID;

-- ------------------------------------------------------------------------------
-- 6. TASKS, PROJECTS, DOCUMENTS, LETTERS, REVIEWS & DOSSIER
-- ------------------------------------------------------------------------------
-- Delete subtasks first, then tasks
DELETE FROM subtasks 
WHERE taskId IN (SELECT id FROM tasks WHERE assignedToId = @EMP_ID);

DELETE FROM task_assignees 
WHERE employeeId = @EMP_ID;

DELETE FROM tasks 
WHERE assignedToId = @EMP_ID;

DELETE FROM project_members 
WHERE employeeId = @EMP_ID;

DELETE FROM documents 
WHERE employeeId = @EMP_ID;

DELETE FROM employee_lifecycle_events 
WHERE employeeId = @EMP_ID;

DELETE FROM employee_masters 
WHERE employeeId = @EMP_ID;

DELETE FROM daily_activity_reports 
WHERE employeeId = @EMP_ID;

DELETE FROM employee_achievements 
WHERE employeeId = @EMP_ID 
   OR employeeCode = @EMP_CODE;

DELETE FROM interview_feedbacks 
WHERE interviewerEmployeeId = @EMP_ID;

DELETE FROM interview_panelists 
WHERE employeeId = @EMP_ID;

DELETE FROM generated_letters 
WHERE employeeId = @EMP_ID;

-- ------------------------------------------------------------------------------
-- 7. USER AUTHENTICATION, DEVICES & PREFERENCES
-- ------------------------------------------------------------------------------
DELETE FROM notifications 
WHERE userId = @USER_ID;

DELETE FROM push_devices 
WHERE userId = @USER_ID;

DELETE FROM notification_preferences 
WHERE userId = @USER_ID;

DELETE FROM personal_todos 
WHERE userId = @USER_ID;

DELETE FROM user_preferences 
WHERE userId = @USER_ID;

-- ------------------------------------------------------------------------------
-- 8. CORE EMPLOYEE & USER RECORDS
-- ------------------------------------------------------------------------------
DELETE FROM employees 
WHERE id = @EMP_ID;

DELETE FROM users 
WHERE id = @USER_ID;

-- Restore foreign key checks
SET FOREIGN_KEY_CHECKS = 1;

COMMIT;

-- >>> 9. VERIFICATION (All counts should be 0) <<<
SELECT 'employees' AS table_name, COUNT(*) AS remaining_count FROM employees WHERE id = @EMP_ID
UNION ALL SELECT 'users', COUNT(*) FROM users WHERE id = @USER_ID
UNION ALL SELECT 'employee_masters', COUNT(*) FROM employee_masters WHERE employeeId = @EMP_ID
UNION ALL SELECT 'attendances', COUNT(*) FROM attendances WHERE employeeId = @EMP_ID
UNION ALL SELECT 'leave_balances', COUNT(*) FROM leave_balances WHERE employeeId = @EMP_ID;
