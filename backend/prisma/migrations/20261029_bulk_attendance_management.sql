-- =============================================================================
-- Migration: Bulk Attendance Management & Manual Record Priority Protection
-- Database: MySQL (CMK HRMS)
-- Date: 2026-10-29
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Add Manual Override Protection & Origin Tracking Columns to `attendances`
-- -----------------------------------------------------------------------------
ALTER TABLE `attendances`
  ADD COLUMN `isManualOverride` TINYINT(1) NOT NULL DEFAULT 0 AFTER `approvedById`,
  ADD COLUMN `manualModifiedAt` DATETIME(3) NULL AFTER `isManualOverride`,
  ADD COLUMN `manualModifiedById` VARCHAR(100) NULL AFTER `manualModifiedAt`,
  ADD COLUMN `manualRemarks` TEXT NULL AFTER `manualModifiedById`,
  ADD COLUMN `source` VARCHAR(50) NOT NULL DEFAULT 'system' AFTER `manualRemarks`;

-- -----------------------------------------------------------------------------
-- 2. Create `bulk_attendance_uploads` Staging & Reconciliation Table
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `bulk_attendance_uploads` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `token` VARCHAR(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `uploadedById` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fileName` VARCHAR(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'scanned',
  `rowsInFile` INT NOT NULL DEFAULT 0,
  `validCount` INT NOT NULL DEFAULT 0,
  `newCount` INT NOT NULL DEFAULT 0,
  `updateCount` INT NOT NULL DEFAULT 0,
  `unchangedCount` INT NOT NULL DEFAULT 0,
  `conflictCount` INT NOT NULL DEFAULT 0,
  `missingEmpCount` INT NOT NULL DEFAULT 0,
  `errorCount` INT NOT NULL DEFAULT 0,
  `payloadJson` LONGTEXT COLLATE utf8mb4_unicode_ci,
  `expiresAt` DATETIME(3) NOT NULL,
  `appliedAt` DATETIME(3) DEFAULT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `bulk_attendance_uploads_token_key` (`token`),
  KEY `bulk_attendance_uploads_companyId_idx` (`companyId`),
  KEY `bulk_attendance_uploads_token_idx` (`token`),
  KEY `bulk_attendance_uploads_status_idx` (`status`),
  CONSTRAINT `bulk_attendance_uploads_companyId_fkey` 
    FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) 
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 3. Widen `source` Column in `candidates` Table
-- -----------------------------------------------------------------------------
ALTER TABLE `candidates`
  MODIFY COLUMN `source` VARCHAR(50) NOT NULL DEFAULT 'manual';

-- -----------------------------------------------------------------------------
-- 4. Backward Compatibility Data Backfill (Protect Historical Manual Records)
-- -----------------------------------------------------------------------------
UPDATE `attendances`
SET
  `isManualOverride` = 1,
  `source` = 'manual',
  `manualRemarks` = COALESCE(`manualRemarks`, `regularizationReason`, 'Manual override (legacy record)'),
  `manualModifiedAt` = COALESCE(`manualModifiedAt`, `updatedAt`)
WHERE
  `regularizationStatus` = 'approved'
  OR `approvedById` IS NOT NULL
  OR `regularizationReason` IS NOT NULL
  OR `location` LIKE '%Manual Override%';

