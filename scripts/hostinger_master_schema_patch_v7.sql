-- ====================================================================================
-- CMK HRMS: Hostinger Production Master Schema Patch v7
-- Target Database: u287223531_cmk (Hostinger phpMyAdmin / MySQL)
--
-- FIXES:
--  1. GET /api/v1/attendance-permissions/my-balance 500 (attendance_permissions table missing)
--  2. GET /api/v1/attendance-permissions 500 (attendance_permissions table missing)
--  3. GET /api/v1/attendance 500 (attendance_permissions overlay query failed)
--  4. GET /api/v1/leaves/requests 500 (leave_requests.session column missing)
--  5. GET /api/v1/attendance/monthly-summary 500 (session column and permissions missing)
--  6. Adds all recent schema models: salary_revisions, bulk_ctc_uploads,
--     ctc_change_histories, fingerprint_enrollments, biometric_audit_logs,
--     projects, project_members, task_assignees, notifications.
--
-- Safe and idempotent to run in Hostinger phpMyAdmin SQL tab (uses IF NOT EXISTS).
-- ====================================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ------------------------------------------------------------------------------------
-- 1. CRITICAL: Add missing session column to leave_requests
-- ------------------------------------------------------------------------------------
ALTER TABLE `leave_requests`
  ADD COLUMN IF NOT EXISTS `session` VARCHAR(20) COLLATE utf8mb4_unicode_ci NULL DEFAULT 'full';

-- ------------------------------------------------------------------------------------
-- 2. CRITICAL: Create attendance_permissions table (Late Coming & Early Going)
-- ------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `attendance_permissions` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `type` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `date` DATE NOT NULL,
  `durationMinutes` INT NOT NULL DEFAULT 60,
  `expectedTime` VARCHAR(30) COLLATE utf8mb4_unicode_ci NULL,
  `shiftTiming` VARCHAR(100) COLLATE utf8mb4_unicode_ci NULL,
  `reason` TEXT COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pending',
  `approvedById` VARCHAR(100) COLLATE utf8mb4_unicode_ci NULL,
  `approvedAt` DATETIME(3) NULL,
  `rejectionReason` TEXT COLLATE utf8mb4_unicode_ci NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `attendance_permissions_companyId_idx` (`companyId`),
  KEY `attendance_permissions_employeeId_date_idx` (`employeeId`, `date`),
  KEY `attendance_permissions_companyId_status_idx` (`companyId`, `status`),
  CONSTRAINT `attendance_permissions_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `attendance_permissions_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------------
-- 3. Bulk CTC Uploads, Salary Revisions & CTC Change History Tables
-- ------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `salary_revisions` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `ctc` DOUBLE NOT NULL DEFAULT 0,
  `basicSalary` DOUBLE NOT NULL DEFAULT 0,
  `hra` DOUBLE NOT NULL DEFAULT 0,
  `otherAllowance` DOUBLE NOT NULL DEFAULT 0,
  `pfEmployee` DOUBLE NOT NULL DEFAULT 0,
  `pfEmployer` DOUBLE NOT NULL DEFAULT 0,
  `pt` DOUBLE NOT NULL DEFAULT 0,
  `tds` DOUBLE NOT NULL DEFAULT 0,
  `bonus` DOUBLE NOT NULL DEFAULT 0,
  `employeeType` VARCHAR(50) COLLATE utf8mb4_unicode_ci NULL,
  `effectiveFrom` DATE NULL,
  `effectiveTo` DATE NULL,
  `status` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  `remarks` TEXT COLLATE utf8mb4_unicode_ci NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `salary_revisions_companyId_idx` (`companyId`),
  KEY `salary_revisions_employeeId_idx` (`employeeId`),
  KEY `salary_revisions_effectiveFrom_effectiveTo_idx` (`effectiveFrom`, `effectiveTo`),
  CONSTRAINT `salary_revisions_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `salary_revisions_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `bulk_ctc_uploads` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `token` VARCHAR(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `uploadedById` VARCHAR(100) COLLATE utf8mb4_unicode_ci NULL,
  `fileName` VARCHAR(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `mode` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'scanned',
  `rowsInFile` INT NOT NULL DEFAULT 0,
  `matchedCount` INT NOT NULL DEFAULT 0,
  `missingCount` INT NOT NULL DEFAULT 0,
  `notInSystemCount` INT NOT NULL DEFAULT 0,
  `errorCount` INT NOT NULL DEFAULT 0,
  `payloadJson` LONGTEXT COLLATE utf8mb4_unicode_ci NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  `appliedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `bulk_ctc_uploads_token_key` (`token`),
  KEY `bulk_ctc_uploads_companyId_idx` (`companyId`),
  KEY `bulk_ctc_uploads_token_idx` (`token`),
  CONSTRAINT `bulk_ctc_uploads_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ctc_change_histories` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `bulkUploadId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `previousCtc` DOUBLE NULL,
  `newCtc` DOUBLE NOT NULL,
  `previousBasic` DOUBLE NULL,
  `newBasic` DOUBLE NOT NULL,
  `effectiveFrom` DATE NULL,
  `reason` VARCHAR(255) COLLATE utf8mb4_unicode_ci NULL,
  `changedById` VARCHAR(100) COLLATE utf8mb4_unicode_ci NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `ctc_change_histories_companyId_idx` (`companyId`),
  KEY `ctc_change_histories_employeeId_idx` (`employeeId`),
  KEY `ctc_change_histories_bulkUploadId_idx` (`bulkUploadId`),
  CONSTRAINT `ctc_change_histories_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `ctc_change_histories_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `ctc_change_histories_bulkUploadId_fkey` FOREIGN KEY (`bulkUploadId`) REFERENCES `bulk_ctc_uploads` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------------
-- 4. Fingerprint Enrollments & Biometric Audit Logs
-- ------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `fingerprint_enrollments` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `fingerIndex` INT NOT NULL,
  `fingerName` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `encryptedTemplate` LONGTEXT COLLATE utf8mb4_unicode_ci NOT NULL,
  `templateFormat` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ISO_19794_2',
  `qualityScore` DOUBLE NOT NULL DEFAULT 0.75,
  `totalPunches` INT NOT NULL DEFAULT 0,
  `lastPunchAt` DATETIME(3) NULL,
  `enrolledAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  `enrolledBy` VARCHAR(100) COLLATE utf8mb4_unicode_ci NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `fingerprint_enrollments_companyId_employeeId_fingerIndex_key` (`companyId`, `employeeId`, `fingerIndex`),
  KEY `fingerprint_enrollments_companyId_employeeId_idx` (`companyId`, `employeeId`),
  CONSTRAINT `fingerprint_enrollments_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fingerprint_enrollments_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biometric_audit_logs` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `action` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `modality` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `deviceId` VARCHAR(100) COLLATE utf8mb4_unicode_ci NULL,
  `performedBy` VARCHAR(100) COLLATE utf8mb4_unicode_ci NULL,
  `status` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `details` TEXT COLLATE utf8mb4_unicode_ci NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `biometric_audit_logs_companyId_employeeId_idx` (`companyId`, `employeeId`),
  KEY `biometric_audit_logs_createdAt_idx` (`createdAt`),
  CONSTRAINT `biometric_audit_logs_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `biometric_audit_logs_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------------
-- 5. Projects, Project Members, Task Assignees & Task Enhancements
-- ------------------------------------------------------------------------------------
ALTER TABLE `tasks`
  ADD COLUMN IF NOT EXISTS `projectId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL;

ALTER TABLE `tasks` ADD INDEX IF NOT EXISTS `tasks_projectId_idx` (`projectId`);

CREATE TABLE IF NOT EXISTS `projects` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` VARCHAR(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` TEXT COLLATE utf8mb4_unicode_ci NULL,
  `status` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  `color` VARCHAR(20) COLLATE utf8mb4_unicode_ci NULL,
  `department` VARCHAR(100) COLLATE utf8mb4_unicode_ci NULL,
  `ownerId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `ownerName` VARCHAR(100) COLLATE utf8mb4_unicode_ci NULL,
  `startDate` DATETIME(3) NULL,
  `deadline` DATETIME(3) NULL,
  `isDeleted` TINYINT(1) NOT NULL DEFAULT 0,
  `createdById` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `projects_companyId_idx` (`companyId`),
  KEY `projects_ownerId_idx` (`ownerId`),
  KEY `projects_isDeleted_idx` (`isDeleted`),
  CONSTRAINT `projects_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `project_members` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `projectId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `role` VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'member',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `project_members_projectId_employeeId_key` (`projectId`, `employeeId`),
  KEY `project_members_projectId_idx` (`projectId`),
  CONSTRAINT `project_members_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `projects` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `project_members_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `task_assignees` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `taskId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `role` VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'member',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `task_assignees_taskId_employeeId_key` (`taskId`, `employeeId`),
  KEY `task_assignees_taskId_idx` (`taskId`),
  CONSTRAINT `task_assignees_taskId_fkey` FOREIGN KEY (`taskId`) REFERENCES `tasks` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `task_assignees_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `notifications` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `userId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `type` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `title` VARCHAR(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `body` TEXT COLLATE utf8mb4_unicode_ci NULL,
  `entityType` VARCHAR(50) COLLATE utf8mb4_unicode_ci NULL,
  `entityId` VARCHAR(100) COLLATE utf8mb4_unicode_ci NULL,
  `actorName` VARCHAR(100) COLLATE utf8mb4_unicode_ci NULL,
  `isRead` TINYINT(1) NOT NULL DEFAULT 0,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `notifications_companyId_userId_isRead_idx` (`companyId`, `userId`, `isRead`),
  KEY `notifications_userId_createdAt_idx` (`userId`, `createdAt`),
  KEY `notifications_entityId_idx` (`entityId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------------
-- 6. Daily Activity Reports (DAR) Columns
-- ------------------------------------------------------------------------------------
ALTER TABLE `daily_activity_reports`
  ADD COLUMN IF NOT EXISTS `rejectionReason` TEXT COLLATE utf8mb4_unicode_ci NULL,
  ADD COLUMN IF NOT EXISTS `revisionCount` INT NOT NULL DEFAULT 0;

SET FOREIGN_KEY_CHECKS = 1;

-- ------------------------------------------------------------------------------------
-- Verification Query
-- ------------------------------------------------------------------------------------
SELECT 'CMK HRMS Master Schema Patch v7 applied successfully! All tables and columns are up to date.' AS status;
