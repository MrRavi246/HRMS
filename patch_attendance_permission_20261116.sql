-- ====================================================================================
-- CMK HRMS: Attendance Permission 1-hr Multi-Stage Approval Patch
-- Target Database: MySQL 5.7+ / MySQL 8.0+ / MariaDB
-- Date: 2026-11-16
-- Description:
--   Adds multi-stage approval (dept manager -> HR) and snapshot approver names
--   to `attendance_permissions`.
--
-- 100% Idempotent, Additive, and Safe.
-- ====================================================================================

SET NAMES utf8mb4;

DROP PROCEDURE IF EXISTS cmk_add_perm_col_safe;
DELIMITER $$
CREATE PROCEDURE cmk_add_perm_col_safe(
    IN p_tbl VARCHAR(64),
    IN p_col VARCHAR(64),
    IN p_def TEXT
)
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = p_tbl
    ) AND NOT EXISTS (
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

CALL cmk_add_perm_col_safe('attendance_permissions', 'currentStage', 'VARCHAR(30) NULL AFTER `status`');
CALL cmk_add_perm_col_safe('attendance_permissions', 'approvedByName', 'VARCHAR(100) NULL AFTER `approvedById`');
CALL cmk_add_perm_col_safe('attendance_permissions', 'managerApprovalStatus', 'VARCHAR(30) NULL AFTER `approvedAt`');
CALL cmk_add_perm_col_safe('attendance_permissions', 'managerApprovedById', 'VARCHAR(100) NULL AFTER `managerApprovalStatus`');
CALL cmk_add_perm_col_safe('attendance_permissions', 'managerApprovedByName', 'VARCHAR(100) NULL AFTER `managerApprovedById`');
CALL cmk_add_perm_col_safe('attendance_permissions', 'managerApprovedAt', 'DATETIME(3) NULL AFTER `managerApprovedByName`');
CALL cmk_add_perm_col_safe('attendance_permissions', 'hrApprovalStatus', 'VARCHAR(30) NULL AFTER `managerApprovedAt`');
CALL cmk_add_perm_col_safe('attendance_permissions', 'hrApprovedById', 'VARCHAR(100) NULL AFTER `hrApprovalStatus`');
CALL cmk_add_perm_col_safe('attendance_permissions', 'hrApprovedByName', 'VARCHAR(100) NULL AFTER `hrApprovedById`');
CALL cmk_add_perm_col_safe('attendance_permissions', 'hrApprovedAt', 'DATETIME(3) NULL AFTER `hrApprovedByName`');
CALL cmk_add_perm_col_safe('attendance_permissions', 'rejectedStage', 'VARCHAR(30) NULL AFTER `hrApprovedAt`');
CALL cmk_add_perm_col_safe('attendance_permissions', 'rejectedByName', 'VARCHAR(100) NULL AFTER `rejectedStage`');

DROP PROCEDURE IF EXISTS cmk_add_perm_col_safe;
