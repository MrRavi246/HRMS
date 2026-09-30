-- ==============================================================================
-- CMK HRMS: Production Database Migration Patch
-- Biometric Local SQL Database Sync Agent Integration
--
-- Safe, Idempotent DDL Migration (MySQL 8.0+ / MariaDB 10.3+)
-- Created: 2026-09-30
-- ==============================================================================

-- 1. Create table for registered Biometric Integration Devices
CREATE TABLE IF NOT EXISTS `attendance_integration_devices` (
  `id` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `deviceId` VARCHAR(100) NOT NULL,
  `deviceName` VARCHAR(150) NOT NULL,
  `apiKeyHash` VARCHAR(255) NOT NULL,
  `apiKeyPrefix` VARCHAR(20) NOT NULL,
  `status` VARCHAR(50) NOT NULL DEFAULT 'active',
  `agentVersion` VARCHAR(50) NULL,
  `hostname` VARCHAR(150) NULL,
  `osInfo` VARCHAR(150) NULL,
  `ipAddress` VARCHAR(64) NULL,
  `lastSeenAt` DATETIME(3) NULL,
  `lastSuccessfulSyncAt` DATETIME(3) NULL,
  `recordsSynced` INT NOT NULL DEFAULT 0,
  `pendingRecords` INT NOT NULL DEFAULT 0,
  `lastError` TEXT NULL,
  `syncRequested` BOOLEAN NOT NULL DEFAULT FALSE,
  `syncRequestedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `attendance_integration_devices_companyId_deviceId_key` (`companyId`, `deviceId`),
  KEY `attendance_integration_devices_companyId_idx` (`companyId`),
  KEY `attendance_integration_devices_status_idx` (`status`),
  CONSTRAINT `fk_att_int_dev_company` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Create table for Synchronization Batch Run Logs
CREATE TABLE IF NOT EXISTS `attendance_sync_logs` (
  `id` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `deviceId` VARCHAR(100) NOT NULL,
  `integrationDeviceId` VARCHAR(191) NULL,
  `requestId` VARCHAR(100) NOT NULL,
  `startedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `completedAt` DATETIME(3) NULL,
  `recordsReceived` INT NOT NULL DEFAULT 0,
  `recordsInserted` INT NOT NULL DEFAULT 0,
  `recordsDuplicate` INT NOT NULL DEFAULT 0,
  `recordsRejected` INT NOT NULL DEFAULT 0,
  `errorCount` INT NOT NULL DEFAULT 0,
  `status` VARCHAR(30) NOT NULL DEFAULT 'SUCCESS',
  `errorMessage` TEXT NULL,
  `cursorBefore` VARCHAR(191) NULL,
  `cursorAfter` VARCHAR(191) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `attendance_sync_logs_companyId_idx` (`companyId`),
  KEY `attendance_sync_logs_deviceId_idx` (`deviceId`),
  KEY `attendance_sync_logs_startedAt_idx` (`startedAt`),
  CONSTRAINT `fk_att_sync_log_company` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_att_sync_log_device` FOREIGN KEY (`integrationDeviceId`) REFERENCES `attendance_integration_devices` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Create table for Synchronization Errors & Unmapped Employee Codes
CREATE TABLE IF NOT EXISTS `attendance_sync_errors` (
  `id` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `deviceId` VARCHAR(100) NOT NULL,
  `integrationDeviceId` VARCHAR(191) NULL,
  `syncLogId` VARCHAR(191) NULL,
  `sourceRecordId` VARCHAR(191) NULL,
  `employeeCode` VARCHAR(100) NULL,
  `errorCode` VARCHAR(100) NOT NULL,
  `errorMessage` TEXT NOT NULL,
  `rawData` TEXT NULL,
  `receivedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `resolved` BOOLEAN NOT NULL DEFAULT FALSE,
  `resolvedAt` DATETIME(3) NULL,
  `resolvedNotes` TEXT NULL,
  PRIMARY KEY (`id`),
  KEY `attendance_sync_errors_companyId_idx` (`companyId`),
  KEY `attendance_sync_errors_deviceId_idx` (`deviceId`),
  KEY `attendance_sync_errors_employeeCode_idx` (`employeeCode`),
  KEY `attendance_sync_errors_receivedAt_idx` (`receivedAt`),
  CONSTRAINT `fk_att_sync_err_company` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_att_sync_err_device` FOREIGN KEY (`integrationDeviceId`) REFERENCES `attendance_integration_devices` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_att_sync_err_log` FOREIGN KEY (`syncLogId`) REFERENCES `attendance_sync_logs` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Create table for Raw Punch Logs & Deduplication (Idempotency Key)
CREATE TABLE IF NOT EXISTS `attendance_punch_logs` (
  `id` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `employeeId` VARCHAR(191) NULL,
  `employeeCode` VARCHAR(100) NOT NULL,
  `deviceId` VARCHAR(100) NOT NULL,
  `integrationDeviceId` VARCHAR(191) NULL,
  `sourceRecordId` VARCHAR(191) NOT NULL,
  `punchDateTime` DATETIME(3) NOT NULL,
  `direction` VARCHAR(30) NOT NULL DEFAULT 'In',
  `deviceSerialNumber` VARCHAR(100) NULL,
  `deviceIpAddress` VARCHAR(64) NULL,
  `rawPayload` TEXT NULL,
  `attendanceId` VARCHAR(191) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `attendance_punch_logs_companyId_sourceRecordId_key` (`companyId`, `sourceRecordId`),
  KEY `attendance_punch_logs_companyId_employeeCode_idx` (`companyId`, `employeeCode`),
  KEY `attendance_punch_logs_punchDateTime_idx` (`punchDateTime`),
  CONSTRAINT `fk_att_punch_log_company` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_att_punch_log_employee` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_att_punch_log_device` FOREIGN KEY (`integrationDeviceId`) REFERENCES `attendance_integration_devices` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
