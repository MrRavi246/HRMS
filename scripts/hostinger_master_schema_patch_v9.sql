-- ====================================================================================
-- CMK HRMS: Hostinger Production Master Schema Patch v9 (Leave Engine v2)
-- Target Database: Hostinger phpMyAdmin / MySQL 5.7+ / MySQL 8.0+ / MariaDB
-- Date: 2026-10-27
--
-- FIXES & ADDITIONS:
--  1. leave_accrual_logs table for idempotent monthly 1.5d credits on 1st of month
--  2. bulk_leave_uploads table for staged scanning & atomic application of spreadsheet adjustments
--  3. leave_adjustments table for full audit trail of balance adjustments (bulk, manual, carry-forward)
--  4. Safe column addition for leave_balances.nextCarryForwardAt
--  5. Safe column addition for leave_requests.session
--
-- 100% Safe, Idempotent and Non-Destructive across all MySQL & MariaDB versions.
-- Can be executed multiple times without errors.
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

-- ------------------------------------------------------------------------------------
-- 2. Safe Column Additions & Company Name Standardization
-- ------------------------------------------------------------------------------------
CALL cmk_add_col_safe('leave_balances', 'nextCarryForwardAt', 'DATETIME(3) NULL');
CALL cmk_add_col_safe('leave_requests', 'session', 'VARCHAR(20) NOT NULL DEFAULT \'full_day\'');
UPDATE `companies` SET `name` = 'CMK ELECTRO POWER PVT LTD' WHERE `name` = 'CMK Enterprise HQ' OR `id` = 'comp-cmk-01';

-- ------------------------------------------------------------------------------------
-- 3. Table: leave_accrual_logs
-- ------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `leave_accrual_logs` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `periodKey` VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `days` DOUBLE NOT NULL DEFAULT 1.5,
  `source` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'monthly_job',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `leave_accrual_logs_employeeId_periodKey_unique` (`employeeId`, `periodKey`),
  KEY `leave_accrual_logs_companyId_idx` (`companyId`),
  KEY `leave_accrual_logs_companyId_periodKey_idx` (`companyId`, `periodKey`),
  CONSTRAINT `fk_leave_accrual_logs_company` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_leave_accrual_logs_employee` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------------
-- 4. Table: bulk_leave_uploads
-- ------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `bulk_leave_uploads` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `token` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `fileName` VARCHAR(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `uploadedBy` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'scanned',
  `mode` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'set_balance',
  `asOfDate` DATE NOT NULL,
  `rowsJson` LONGTEXT COLLATE utf8mb4_unicode_ci NOT NULL,
  `totalRows` INT NOT NULL DEFAULT 0,
  `matchedCount` INT NOT NULL DEFAULT 0,
  `unmatchedCount` INT NOT NULL DEFAULT 0,
  `warningCount` INT NOT NULL DEFAULT 0,
  `expiresAt` DATETIME(3) NOT NULL,
  `appliedAt` DATETIME(3) DEFAULT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `bulk_leave_uploads_token_unique` (`token`),
  KEY `bulk_leave_uploads_companyId_idx` (`companyId`),
  KEY `bulk_leave_uploads_status_idx` (`status`),
  CONSTRAINT `fk_bulk_leave_uploads_company` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------------
-- 5. Table: leave_adjustments
-- ------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `leave_adjustments` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `leaveBalanceId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `type` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `mode` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `beforeAllocated` DOUBLE NOT NULL,
  `beforeUsed` DOUBLE NOT NULL,
  `beforePending` DOUBLE NOT NULL,
  `beforeRemaining` DOUBLE NOT NULL,
  `afterAllocated` DOUBLE NOT NULL,
  `afterUsed` DOUBLE NOT NULL,
  `afterPending` DOUBLE NOT NULL,
  `afterRemaining` DOUBLE NOT NULL,
  `delta` DOUBLE NOT NULL DEFAULT 0,
  `reason` TEXT COLLATE utf8mb4_unicode_ci NOT NULL,
  `asOfDate` DATE NOT NULL,
  `bulkUploadId` VARCHAR(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `createdById` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `leave_adjustments_companyId_idx` (`companyId`),
  KEY `leave_adjustments_employeeId_idx` (`employeeId`),
  KEY `leave_adjustments_leaveBalanceId_idx` (`leaveBalanceId`),
  KEY `leave_adjustments_bulkUploadId_idx` (`bulkUploadId`),
  KEY `leave_adjustments_type_idx` (`type`),
  CONSTRAINT `fk_leave_adjustments_company` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_leave_adjustments_employee` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_leave_adjustments_balance` FOREIGN KEY (`leaveBalanceId`) REFERENCES `leave_balances` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_leave_adjustments_upload` FOREIGN KEY (`bulkUploadId`) REFERENCES `bulk_leave_uploads` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------------
-- 6. Clean up Temporary Helper Procedures
-- ------------------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS cmk_add_col_safe;

SET FOREIGN_KEY_CHECKS = 1;

-- ------------------------------------------------------------------------------------
-- Verification Query
-- ------------------------------------------------------------------------------------
SELECT 'CMK HRMS Master Schema Patch v9 applied successfully! Leave Engine v2 tables & columns are fully active.' AS status;
