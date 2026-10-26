-- ====================================================================================
-- CMK HRMS: Leave Engine v2 Schema Patch (Idempotent & Safe)
-- Target Database: MySQL 5.7+ / MySQL 8.0+ / MariaDB
-- Description:
--   1. Creates `leave_accrual_logs` for idempotent monthly 1.5d credits.
--   2. Creates `leave_adjustments` for auditable balance adjustments (bulk, manual, baseline, carry-forward).
--   3. Creates `bulk_leave_uploads` for staged scanning & atomic application of spreadsheet adjustments.
--
-- 100% Safe, Idempotent and Non-Destructive. Can be executed repeatedly without errors.
-- ====================================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ------------------------------------------------------------------------------------
-- 1. Table: leave_accrual_logs
-- ------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `leave_accrual_logs` (
  `id` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `employeeId` VARCHAR(191) NOT NULL,
  `periodKey` VARCHAR(20) NOT NULL,
  `days` DOUBLE NOT NULL DEFAULT 1.5,
  `source` VARCHAR(50) NOT NULL DEFAULT 'monthly_job',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `leave_accrual_logs_employeeId_periodKey_unique` (`employeeId`, `periodKey`),
  KEY `leave_accrual_logs_companyId_idx` (`companyId`),
  KEY `leave_accrual_logs_companyId_periodKey_idx` (`companyId`, `periodKey`),
  CONSTRAINT `fk_leave_accrual_logs_company` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_leave_accrual_logs_employee` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------------
-- 2. Table: bulk_leave_uploads
-- ------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `bulk_leave_uploads` (
  `id` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `token` VARCHAR(191) NOT NULL,
  `fileName` VARCHAR(255) NOT NULL,
  `uploadedBy` VARCHAR(191) NOT NULL,
  `status` VARCHAR(50) NOT NULL DEFAULT 'scanned',
  `mode` VARCHAR(50) NOT NULL DEFAULT 'set_balance',
  `asOfDate` DATE NOT NULL,
  `rowsJson` LONGTEXT NOT NULL,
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
-- 3. Table: leave_adjustments
-- ------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `leave_adjustments` (
  `id` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `employeeId` VARCHAR(191) NOT NULL,
  `leaveBalanceId` VARCHAR(191) NOT NULL,
  `type` VARCHAR(50) NOT NULL,
  `mode` VARCHAR(50) NOT NULL,
  `beforeAllocated` DOUBLE NOT NULL,
  `beforeUsed` DOUBLE NOT NULL,
  `beforePending` DOUBLE NOT NULL,
  `beforeRemaining` DOUBLE NOT NULL,
  `afterAllocated` DOUBLE NOT NULL,
  `afterUsed` DOUBLE NOT NULL,
  `afterPending` DOUBLE NOT NULL,
  `afterRemaining` DOUBLE NOT NULL,
  `delta` DOUBLE NOT NULL DEFAULT 0,
  `reason` TEXT NOT NULL,
  `asOfDate` DATE NOT NULL,
  `bulkUploadId` VARCHAR(191) DEFAULT NULL,
  `createdById` VARCHAR(191) NOT NULL,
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

SET FOREIGN_KEY_CHECKS = 1;
