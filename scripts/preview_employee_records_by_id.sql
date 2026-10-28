-- ==============================================================================
-- CMK HRMS: Preview Employee Records Before Deletion (Dry Run)
-- ==============================================================================
-- INSTRUCTIONS:
-- 1. Replace 'EMP-XXXX' with the Employee Code (e.g. 'EMP-7873') or UUID.
-- 2. Paste and run this script in phpMyAdmin to preview all linked data.
-- ==============================================================================

-- >>> 1. SET THE TARGET EMPLOYEE IDENTIFIER HERE <<<
SET @TARGET_ID = _utf8mb4'EMP-XXXX' COLLATE utf8mb4_unicode_ci;

-- >>> 2. RESOLVE IDENTIFIERS <<<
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

SELECT 
  @EMP_ID := COALESCE(@EMP_ID, employeeId)
FROM employee_masters 
WHERE employeeId = @TARGET_ID 
LIMIT 1;

-- >>> 3. DISPLAY TARGET EMPLOYEE SUMMARY <<<
SELECT 
  'Target Employee' AS record_type,
  @TARGET_ID AS input_value,
  @EMP_CODE AS employee_code,
  @EMP_ID AS employee_uuid,
  @USER_ID AS user_uuid;

-- >>> 4. COUNT ALL CONNECTED RECORDS ACROSS ALL TABLES <<<
SELECT 'employees' AS table_name, COUNT(*) AS count FROM employees WHERE id = @EMP_ID
UNION ALL SELECT 'users', COUNT(*) FROM users WHERE id = @USER_ID
UNION ALL SELECT 'employee_masters', COUNT(*) FROM employee_masters WHERE employeeId = @EMP_ID
UNION ALL SELECT 'attendances', COUNT(*) FROM attendances WHERE employeeId = @EMP_ID
UNION ALL SELECT 'attendance_punch_logs', COUNT(*) FROM attendance_punch_logs WHERE employeeId = @EMP_ID OR employeeCode = @EMP_CODE
UNION ALL SELECT 'attendance_permissions', COUNT(*) FROM attendance_permissions WHERE employeeId = @EMP_ID
UNION ALL SELECT 'attendance_sync_errors', COUNT(*) FROM attendance_sync_errors WHERE employeeCode = @EMP_CODE
UNION ALL SELECT 'face_enrollments', COUNT(*) FROM face_enrollments WHERE employeeId = @EMP_ID
UNION ALL SELECT 'fingerprint_enrollments', COUNT(*) FROM fingerprint_enrollments WHERE employeeId = @EMP_ID
UNION ALL SELECT 'biometric_audit_logs', COUNT(*) FROM biometric_audit_logs WHERE employeeId = @EMP_ID
UNION ALL SELECT 'leave_requests', COUNT(*) FROM leave_requests WHERE employeeId = @EMP_ID
UNION ALL SELECT 'leave_balances', COUNT(*) FROM leave_balances WHERE employeeId = @EMP_ID
UNION ALL SELECT 'leave_accrual_logs', COUNT(*) FROM leave_accrual_logs WHERE employeeId = @EMP_ID
UNION ALL SELECT 'leave_adjustments', COUNT(*) FROM leave_adjustments WHERE employeeId = @EMP_ID
UNION ALL SELECT 'payslips', COUNT(*) FROM payslips WHERE employeeId = @EMP_ID
UNION ALL SELECT 'salary_structures', COUNT(*) FROM salary_structures WHERE employeeId = @EMP_ID
UNION ALL SELECT 'salary_revisions', COUNT(*) FROM salary_revisions WHERE employeeId = @EMP_ID
UNION ALL SELECT 'ctc_change_histories', COUNT(*) FROM ctc_change_histories WHERE employeeId = @EMP_ID
UNION ALL SELECT 'bonus_records', COUNT(*) FROM bonus_records WHERE employeeId = @EMP_ID OR employeeCode = @EMP_CODE
UNION ALL SELECT 'expense_claims', COUNT(*) FROM expense_claims WHERE employeeId = @EMP_ID
UNION ALL SELECT 'loans', COUNT(*) FROM loans WHERE employeeId = @EMP_ID
UNION ALL SELECT 'loan_repayments', COUNT(*) FROM loan_repayments WHERE loanId IN (SELECT id FROM loans WHERE employeeId = @EMP_ID)
UNION ALL SELECT 'tasks', COUNT(*) FROM tasks WHERE assignedToId = @EMP_ID
UNION ALL SELECT 'subtasks', COUNT(*) FROM subtasks WHERE taskId IN (SELECT id FROM tasks WHERE assignedToId = @EMP_ID)
UNION ALL SELECT 'task_assignees', COUNT(*) FROM task_assignees WHERE employeeId = @EMP_ID
UNION ALL SELECT 'project_members', COUNT(*) FROM project_members WHERE employeeId = @EMP_ID
UNION ALL SELECT 'documents', COUNT(*) FROM documents WHERE employeeId = @EMP_ID
UNION ALL SELECT 'employee_lifecycle_events', COUNT(*) FROM employee_lifecycle_events WHERE employeeId = @EMP_ID
UNION ALL SELECT 'daily_activity_reports', COUNT(*) FROM daily_activity_reports WHERE employeeId = @EMP_ID
UNION ALL SELECT 'employee_achievements', COUNT(*) FROM employee_achievements WHERE employeeId = @EMP_ID OR employeeCode = @EMP_CODE
UNION ALL SELECT 'generated_letters', COUNT(*) FROM generated_letters WHERE employeeId = @EMP_ID
UNION ALL SELECT 'interview_feedbacks', COUNT(*) FROM interview_feedbacks WHERE interviewerEmployeeId = @EMP_ID
UNION ALL SELECT 'interview_panelists', COUNT(*) FROM interview_panelists WHERE employeeId = @EMP_ID
UNION ALL SELECT 'notifications', COUNT(*) FROM notifications WHERE userId = @USER_ID
UNION ALL SELECT 'push_devices', COUNT(*) FROM push_devices WHERE userId = @USER_ID
UNION ALL SELECT 'personal_todos', COUNT(*) FROM personal_todos WHERE userId = @USER_ID
UNION ALL SELECT 'notification_preferences', COUNT(*) FROM notification_preferences WHERE userId = @USER_ID
UNION ALL SELECT 'user_preferences', COUNT(*) FROM user_preferences WHERE userId = @USER_ID;
