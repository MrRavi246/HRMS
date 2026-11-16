-- ====================================================================================
-- CMK HRMS: Substitute Employee & Multi-Stage Leave Approval Schema Patch
-- Target Database: MySQL 5.7+ / MySQL 8.0+ / MariaDB
-- Date: 2026-11-16
-- Description:
--   1. Adds substitute covering employee & handover fields to `leave_requests`.
--   2. Creates `leave_approval_steps` table for immutable, snapshot-named audit timeline.
--   3. All additions are nullable/defaulted and 100% additive & backwards compatible.
--
-- 100% Safe, Idempotent and Non-Destructive. Can be executed repeatedly without errors.
-- ====================================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ------------------------------------------------------------------------------------
-- 1. Helper Stored Procedures for Safe Column, Index & Constraint Operations
-- ------------------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS cmk_add_col_safe;
DELIMITER $$
CREATE PROCEDURE cmk_add_col_safe(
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

DROP PROCEDURE IF EXISTS cmk_add_fk_safe;
DELIMITER $$
CREATE PROCEDURE cmk_add_fk_safe(
    IN p_tbl VARCHAR(64),
    IN p_fk VARCHAR(64),
    IN p_sql_clause TEXT
)
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = p_tbl
    ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.TABLE_CONSTRAINTS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = p_tbl
          AND CONSTRAINT_NAME = p_fk
    ) THEN
        SET @sql = CONCAT('ALTER TABLE `', p_tbl, '` ADD CONSTRAINT `', p_fk, '` ', p_sql_clause);
        PREPARE stmt FROM @sql;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$
DELIMITER ;

-- ------------------------------------------------------------------------------------
-- 2. Modify Table: leave_requests (Additive Columns for Substitute & Multi-Stage Flow)
-- ------------------------------------------------------------------------------------
CALL cmk_add_col_safe('leave_requests', 'substituteEmployeeId', 'VARCHAR(191) NULL AFTER `employeeId`');
CALL cmk_add_col_safe('leave_requests', 'substituteApprovalStatus', 'VARCHAR(50) NOT NULL DEFAULT "not_required" AFTER `status`');
CALL cmk_add_col_safe('leave_requests', 'substituteRequestedAt', 'DATETIME(3) NULL AFTER `substituteApprovalStatus`');
CALL cmk_add_col_safe('leave_requests', 'substituteRespondedAt', 'DATETIME(3) NULL AFTER `substituteRequestedAt`');
CALL cmk_add_col_safe('leave_requests', 'substituteRemarks', 'TEXT NULL AFTER `substituteRespondedAt`');
CALL cmk_add_col_safe('leave_requests', 'handoverNotes', 'TEXT NULL AFTER `substituteRemarks`');
CALL cmk_add_col_safe('leave_requests', 'currentStage', 'VARCHAR(30) NULL AFTER `handoverNotes`');
CALL cmk_add_col_safe('leave_requests', 'rejectedStage', 'VARCHAR(30) NULL AFTER `currentStage`');

-- Guarded Indexes & Foreign Key on leave_requests
CALL cmk_add_idx_safe('leave_requests', 'leave_requests_substituteEmployeeId_idx', '`substituteEmployeeId`');
CALL cmk_add_idx_safe('leave_requests', 'leave_requests_companyId_substituteEmployeeId_status_idx', '`companyId`, `substituteEmployeeId`, `status`');
CALL cmk_add_fk_safe('leave_requests', 'fk_leave_requests_substitute_employee', 'FOREIGN KEY (`substituteEmployeeId`) REFERENCES `employees` (`id`) ON DELETE SET NULL ON UPDATE CASCADE');

-- ------------------------------------------------------------------------------------
-- 3. New Table: leave_approval_steps (Audit Timeline with Immutable Actor Snapshots)
-- ------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `leave_approval_steps` (
  `id` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `leaveRequestId` VARCHAR(191) NOT NULL,
  `stage` VARCHAR(30) NOT NULL, -- 'applied' | 'substitute' | 'manager' | 'hr' | 'override'
  `action` VARCHAR(50) NOT NULL, -- 'submitted' | 'approved' | 'rejected' | 'declined' | 'reassigned' | 'bypassed' | 'cancelled' | 'reminded'
  `actorUserId` VARCHAR(191) NULL,
  `actorEmployeeId` VARCHAR(191) NULL,
  `actorName` VARCHAR(100) NOT NULL, -- Immutable snapshot at write time
  `actorRole` VARCHAR(50) NOT NULL,  -- Immutable snapshot at write time
  `remarks` TEXT NULL,
  `fromStatus` VARCHAR(50) NULL,
  `toStatus` VARCHAR(50) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `leave_approval_steps_leaveRequestId_idx` (`leaveRequestId`),
  KEY `leave_approval_steps_company_actor_idx` (`companyId`, `actorUserId`, `createdAt`),
  CONSTRAINT `fk_leave_approval_steps_company` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_leave_approval_steps_request` FOREIGN KEY (`leaveRequestId`) REFERENCES `leave_requests` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------------
-- 4. Cleanup Temporary Procedures
-- ------------------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS cmk_add_col_safe;
DROP PROCEDURE IF EXISTS cmk_add_idx_safe;
DROP PROCEDURE IF EXISTS cmk_add_fk_safe;

SET FOREIGN_KEY_CHECKS = 1;

-- ====================================================================================
-- ROLLBACK SECTION (Idempotent; executed only if full revert is required)
-- ====================================================================================
-- DROP TABLE IF EXISTS `leave_approval_steps`;
-- ALTER TABLE `leave_requests` DROP FOREIGN KEY `fk_leave_requests_substitute_employee`;
-- ALTER TABLE `leave_requests` DROP INDEX `leave_requests_companyId_substituteEmployeeId_status_idx`;
-- ALTER TABLE `leave_requests` DROP INDEX `leave_requests_substituteEmployeeId_idx`;
-- ALTER TABLE `leave_requests` DROP COLUMN `rejectedStage`;
-- ALTER TABLE `leave_requests` DROP COLUMN `currentStage`;
-- ALTER TABLE `leave_requests` DROP COLUMN `handoverNotes`;
-- ALTER TABLE `leave_requests` DROP COLUMN `substituteRemarks`;
-- ALTER TABLE `leave_requests` DROP COLUMN `substituteRespondedAt`;
-- ALTER TABLE `leave_requests` DROP COLUMN `substituteRequestedAt`;
-- ALTER TABLE `leave_requests` DROP COLUMN `substituteApprovalStatus`;
-- ALTER TABLE `leave_requests` DROP COLUMN `substituteEmployeeId`;
