-- ====================================================================================
-- CMK HRMS: Database Performance Index Optimization
-- Safe, Idempotent, High-Performance Composite Indexes
-- ====================================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP PROCEDURE IF EXISTS cmk_add_idx_safe;
DELIMITER $$
CREATE PROCEDURE cmk_add_idx_safe(
    IN p_tbl VARCHAR(64),
    IN p_idx VARCHAR(64),
    IN p_cols VARCHAR(255)
)
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = p_tbl
    ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = p_tbl
          AND INDEX_NAME = p_idx
    ) THEN
        SET @sql = CONCAT('ALTER TABLE `', p_tbl, '` ADD INDEX `', p_idx, '` (', p_cols, ')');
        PREPARE stmt FROM @sql;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$
DELIMITER ;

-- 1. employees
CALL cmk_add_idx_safe('employees', 'employees_companyId_department_idx', '`companyId`, `department`');
CALL cmk_add_idx_safe('employees', 'employees_companyId_branchId_idx', '`companyId`, `branchId`');
CALL cmk_add_idx_safe('employees', 'employees_companyId_employeeCode_idx', '`companyId`, `employeeCode`');
CALL cmk_add_idx_safe('employees', 'employees_companyId_joiningDate_idx', '`companyId`, `joiningDate`');

-- 2. attendances
CALL cmk_add_idx_safe('attendances', 'attendances_companyId_date_idx', '`companyId`, `date`');
CALL cmk_add_idx_safe('attendances', 'attendances_employeeId_date_status_idx', '`employeeId`, `date`, `status`');

-- 3. leave_requests
CALL cmk_add_idx_safe('leave_requests', 'leave_requests_companyId_status_appliedOn_idx', '`companyId`, `status`, `appliedOn`');
CALL cmk_add_idx_safe('leave_requests', 'leave_requests_companyId_startDate_endDate_idx', '`companyId`, `startDate`, `endDate`');
CALL cmk_add_idx_safe('leave_requests', 'leave_requests_employeeId_status_idx', '`employeeId`, `status`');

-- 4. payslips
CALL cmk_add_idx_safe('payslips', 'payslips_companyId_status_idx', '`companyId`, `status`');
CALL cmk_add_idx_safe('payslips', 'payslips_companyId_year_month_status_idx', '`companyId`, `year`, `month`, `status`');
CALL cmk_add_idx_safe('payslips', 'payslips_employeeId_year_idx', '`employeeId`, `year`');

-- 5. tasks
CALL cmk_add_idx_safe('tasks', 'tasks_companyId_status_priority_idx', '`companyId`, `status`, `priority`');
CALL cmk_add_idx_safe('tasks', 'tasks_companyId_isDeleted_status_idx', '`companyId`, `isDeleted`, `status`');
CALL cmk_add_idx_safe('tasks', 'tasks_assignedToId_isDeleted_status_idx', '`assignedToId`, `isDeleted`, `status`');

-- 6. expense_claims
CALL cmk_add_idx_safe('expense_claims', 'expense_claims_companyId_status_idx', '`companyId`, `status`');
CALL cmk_add_idx_safe('expense_claims', 'expense_claims_companyId_date_idx', '`companyId`, `date`');
CALL cmk_add_idx_safe('expense_claims', 'expense_claims_employeeId_status_idx', '`employeeId`, `status`');

-- 7. daily_activity_reports
CALL cmk_add_idx_safe('daily_activity_reports', 'daily_activity_reports_companyId_date_status_idx', '`companyId`, `date`, `status`');

-- 8. holidays
CALL cmk_add_idx_safe('holidays', 'holidays_companyId_date_idx', '`companyId`, `date`');
CALL cmk_add_idx_safe('holidays', 'holidays_companyId_year_idx', '`companyId`, `year`');

-- 9. salary_structures
CALL cmk_add_idx_safe('salary_structures', 'salary_structures_companyId_idx', '`companyId`');

DROP PROCEDURE IF EXISTS cmk_add_idx_safe;
SET FOREIGN_KEY_CHECKS = 1;

SELECT 'Indexes optimized successfully!' AS status;

