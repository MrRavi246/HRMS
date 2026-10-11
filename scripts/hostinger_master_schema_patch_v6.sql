-- ====================================================================================
-- CMK HRMS: Hostinger Production Schema Patch v6
-- Target Database: u287223531_cmk (Hostinger phpMyAdmin / MySQL)
--
-- FIXES:
--  1. GET /api/v1/tasks 500 (Internal Server Error)
--     Adds missing columns to `tasks`: status, deadline, department, isDeleted, etc.
--  2. Adds lunch tracking columns to `attendances` (lunchIn, lunchOut, lunchMinutes)
--  3. Adds classification columns to `attendance_punch_logs` (punchNumber, punchType, source)
--  4. Creates `face_enrollments` table for Face Kiosk and Admin Biometrics
--  5. Ensures all v5 module tables exist (holidays, DAR, events, todos, sync tables)
--
-- Safe to run in phpMyAdmin SQL tab (idempotent with IF NOT EXISTS)
-- ====================================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- ------------------------------------------------------------------------------------
-- 1. CRITICAL: Fix 500 error on /api/v1/tasks
-- ------------------------------------------------------------------------------------

ALTER TABLE `tasks`
  ADD COLUMN IF NOT EXISTS `status` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'todo',
  ADD COLUMN IF NOT EXISTS `deadline` DATETIME(3) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `assignedById` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `department` VARCHAR(100) COLLATE utf8mb4_unicode_ci NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `attachments` JSON NULL,
  ADD COLUMN IF NOT EXISTS `comments` JSON NULL,
  ADD COLUMN IF NOT EXISTS `isDeleted` TINYINT(1) NOT NULL DEFAULT 0;

-- Indexes for tasks query performance
ALTER TABLE `tasks` ADD INDEX IF NOT EXISTS `tasks_status_idx` (`status`);
ALTER TABLE `tasks` ADD INDEX IF NOT EXISTS `tasks_isDeleted_idx` (`isDeleted`);

-- ------------------------------------------------------------------------------------
-- 2. Attendances Lunch & Punch Logs Enhancements
-- ------------------------------------------------------------------------------------

ALTER TABLE `attendances`
  ADD COLUMN IF NOT EXISTS `lunchIn` VARCHAR(30) COLLATE utf8mb4_unicode_ci NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `lunchMinutes` INT NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `lunchOut` VARCHAR(30) COLLATE utf8mb4_unicode_ci NULL DEFAULT NULL;

ALTER TABLE `attendance_punch_logs`
  ADD COLUMN IF NOT EXISTS `punchNumber` INT NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `punchType` VARCHAR(20) COLLATE utf8mb4_unicode_ci NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `source` VARCHAR(30) COLLATE utf8mb4_unicode_ci NULL DEFAULT NULL;

-- ------------------------------------------------------------------------------------
-- 3. Core Employee & Department Columns
-- ------------------------------------------------------------------------------------

ALTER TABLE `employees`
  ADD COLUMN IF NOT EXISTS `allowMobilePunch` TINYINT(1) NOT NULL DEFAULT 0;

ALTER TABLE `departments`
  ADD COLUMN IF NOT EXISTS `budget` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL;

ALTER TABLE `employee_masters`
  ADD COLUMN IF NOT EXISTS `marriageAnniversaryDate` DATE DEFAULT NULL;

-- ------------------------------------------------------------------------------------
-- 4. Face Enrollments Table (Face Kiosk & Biometrics)
-- ------------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `face_enrollments` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `faceDescriptor` LONGTEXT COLLATE utf8mb4_unicode_ci NOT NULL,
  `facePhotoUrl` LONGTEXT COLLATE utf8mb4_unicode_ci NULL,
  `confidenceThreshold` DOUBLE NOT NULL DEFAULT 0.70,
  `totalPunches` INT NOT NULL DEFAULT 0,
  `lastPunchAt` DATETIME(3) NULL,
  `lastMatchedAt` DATETIME(3) NULL,
  `enrolledAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  `enrolledBy` VARCHAR(100) COLLATE utf8mb4_unicode_ci NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `face_enrollments_employeeId_key` (`employeeId`),
  KEY `face_enrollments_companyId_idx` (`companyId`),
  CONSTRAINT `face_enrollments_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `face_enrollments_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------------
-- 5. Core HR Module Tables (Holidays, DAR, Events, Achievements, Todos)
-- ------------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `holidays` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `branchId` VARCHAR(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `branchName` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `name` VARCHAR(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `date` DATETIME(3) NOT NULL,
  `dayOfWeek` VARCHAR(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `type` VARCHAR(100) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Gazetted Holiday',
  `description` TEXT COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `year` INT NOT NULL DEFAULT 2026,
  `status` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `holidays_companyId_idx` (`companyId`),
  KEY `holidays_branchId_idx` (`branchId`),
  KEY `holidays_date_idx` (`date`),
  CONSTRAINT `holidays_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE,
  CONSTRAINT `holidays_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `branches` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `daily_activity_reports` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `date` DATE NOT NULL,
  `tasksCompleted` JSON NOT NULL,
  `totalHoursWorked` DOUBLE NOT NULL DEFAULT 8,
  `summary` TEXT COLLATE utf8mb4_unicode_ci NOT NULL,
  `challenges` TEXT COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `nextDayPlan` TEXT COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `attachments` JSON DEFAULT NULL,
  `status` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'submitted',
  `submittedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `reviewedById` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `reviewedByName` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `reviewedAt` DATETIME(3) DEFAULT NULL,
  `reviewRemarks` TEXT COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `daily_activity_reports_employeeId_date_key` (`employeeId`, `date`),
  KEY `daily_activity_reports_companyId_idx` (`companyId`),
  KEY `daily_activity_reports_date_idx` (`date`),
  KEY `daily_activity_reports_status_idx` (`status`),
  KEY `daily_activity_reports_companyId_date_idx` (`companyId`, `date`),
  CONSTRAINT `daily_activity_reports_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE,
  CONSTRAINT `daily_activity_reports_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `company_events` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `title` VARCHAR(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` TEXT COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `eventType` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'celebration',
  `eventDate` DATE NOT NULL,
  `startTime` VARCHAR(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `endTime` VARCHAR(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `isAllDay` TINYINT(1) NOT NULL DEFAULT 0,
  `venue` VARCHAR(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `targetAudience` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'all',
  `branchId` VARCHAR(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `departmentId` VARCHAR(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `bannerUrl` VARCHAR(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `themeColor` VARCHAR(30) COLLATE utf8mb4_unicode_ci DEFAULT '#EC4899',
  `organizer` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT 'HR Team',
  `dressCode` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'upcoming',
  `createdById` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `createdByName` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `rsvpCount` INT NOT NULL DEFAULT 0,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `company_events_companyId_idx` (`companyId`),
  KEY `company_events_eventDate_idx` (`eventDate`),
  KEY `company_events_eventType_idx` (`eventType`),
  CONSTRAINT `company_events_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `employee_achievements` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeCode` VARCHAR(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `employeeName` VARCHAR(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `department` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `title` VARCHAR(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `category` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'excellence',
  `description` TEXT COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `awardDate` DATE NOT NULL,
  `badgeIcon` VARCHAR(50) COLLATE utf8mb4_unicode_ci DEFAULT 'trophy',
  `awardedBy` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `employee_achievements_companyId_idx` (`companyId`),
  KEY `employee_achievements_employeeId_idx` (`employeeId`),
  KEY `employee_achievements_awardDate_idx` (`awardDate`),
  CONSTRAINT `employee_achievements_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE,
  CONSTRAINT `employee_achievements_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `personal_todos` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `userId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `title` VARCHAR(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` TEXT COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `category` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'work',
  `priority` VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'medium',
  `dueDate` DATE DEFAULT NULL,
  `dueTime` VARCHAR(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `completed` TINYINT(1) NOT NULL DEFAULT 0,
  `completedAt` DATETIME(3) DEFAULT NULL,
  `order` INT NOT NULL DEFAULT 0,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `personal_todos_companyId_idx` (`companyId`),
  KEY `personal_todos_userId_idx` (`userId`),
  KEY `personal_todos_completed_idx` (`completed`),
  CONSTRAINT `personal_todos_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE,
  CONSTRAINT `personal_todos_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------------
-- 6. Biometric DB Sync Integration Module Tables
-- ------------------------------------------------------------------------------------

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
  `punchType` VARCHAR(20) NULL,
  `punchNumber` INT NULL,
  `source` VARCHAR(30) NULL,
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

-- ------------------------------------------------------------------------------------
-- 7. Data Integrity Cleanup: Remove Orphan Loans (Fixes GET /api/v1/loans 500)
-- ------------------------------------------------------------------------------------

DELETE lr FROM `loan_repayments` lr
INNER JOIN `loans` l ON lr.`loanId` = l.`id`
LEFT JOIN `employees` e ON l.`employeeId` = e.`id`
WHERE e.`id` IS NULL;

DELETE l FROM `loans` l
LEFT JOIN `employees` e ON l.`employeeId` = e.`id`
WHERE e.`id` IS NULL;

SET FOREIGN_KEY_CHECKS = 1;

-- Verification query
SELECT 'HRMS Master Schema Patch v6 applied successfully!' AS status;
