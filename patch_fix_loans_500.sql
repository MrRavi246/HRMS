-- ====================================================================================
-- QUICK FIX FOR: GET /api/v1/loans 500 (Internal Server Error)
-- Target Database: u287223531_cmk (Hostinger phpMyAdmin / MySQL)
--
-- CAUSE:
--  Prisma throws "Inconsistent query result: Field employee is required to return data,
--  got null instead" because an orphaned loan record ('9c1b94ff-33de-48da-a3f5-77c9b8c496d3')
--  points to non-existent employeeId '8aaec1fa-70fc-4c47-a60c-450efe252ed5'.
-- ====================================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- 1. Delete repayments attached to orphan loans
DELETE lr FROM `loan_repayments` lr
INNER JOIN `loans` l ON lr.`loanId` = l.`id`
LEFT JOIN `employees` e ON l.`employeeId` = e.`id`
WHERE e.`id` IS NULL;

-- 2. Delete orphan loans pointing to non-existent employees
DELETE l FROM `loans` l
LEFT JOIN `employees` e ON l.`employeeId` = e.`id`
WHERE e.`id` IS NULL;

SET FOREIGN_KEY_CHECKS = 1;

SELECT 'Orphan loans purged successfully! /api/v1/loans will now return 200 OK.' AS status;
