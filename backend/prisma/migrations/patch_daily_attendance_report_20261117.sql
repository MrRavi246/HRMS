-- =============================================================================
-- Migration: Daily Attendance Report Scheduling & Run Logs
-- File: patch_daily_attendance_report_20261117.sql
-- Database: MySQL (CMK HRMS)
-- Timestamp: 2026-11-17 12:35
--
-- PURPOSE:
--   Creates tables for automated daily attendance report scheduling and execution history:
--   1. `report_schedules`: Multi-tenant report configuration per company and report type.
--   2. `report_run_logs`: Execution history, idempotency lock, attempts, and audit metadata.
--   3. Seeds a default DISABLED schedule (`enabled = 0`) for every company in the system
--      with default recipients: info@cmkindia.com, hr@cmkindia.com, rahul.maru@cmkindia.com.
--
-- HOW TO RUN:
--   mysql -u <user> -p <database_name> < backend/prisma/migrations/patch_daily_attendance_report_20261117.sql
--
-- ROLLBACK:
--   See the commented statements in the DOWN section at the bottom.
-- =============================================================================

-- =============================================================================
-- SECTION: UP MIGRATION
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Create Table: `report_schedules`
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `report_schedules` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `reportType` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'daily_attendance',
  `enabled` TINYINT(1) NOT NULL DEFAULT 0,
  `sendTime` VARCHAR(5) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '10:30',
  `timezone` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Asia/Kolkata',
  `toEmails` JSON NOT NULL,
  `ccEmails` JSON NULL,
  `mode` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'today_snapshot_plus_previous_final',
  `sendOnHolidays` TINYINT(1) NOT NULL DEFAULT 1,
  `updatedById` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `report_schedules_company_reportType_unique` (`companyId`, `reportType`),
  CONSTRAINT `fk_report_schedules_company`
    FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 2. Create Table: `report_run_logs`
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `report_run_logs` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `reportType` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'daily_attendance',
  `reportDate` DATE NOT NULL,
  `scheduledFor` DATETIME(3) NOT NULL,
  `status` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'sending',
  `attempts` INT NOT NULL DEFAULT 1,
  `recipients` JSON NOT NULL,
  `messageId` VARCHAR(255) COLLATE utf8mb4_unicode_ci NULL,
  `attachmentName` VARCHAR(255) COLLATE utf8mb4_unicode_ci NULL,
  `summaryJson` JSON NULL,
  `error` TEXT COLLATE utf8mb4_unicode_ci NULL,
  `startedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `sentAt` DATETIME(3) NULL,
  `triggeredBy` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'cron_http',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `report_run_logs_company_type_date_unique` (`companyId`, `reportType`, `reportDate`),
  KEY `report_run_logs_company_type_created_idx` (`companyId`, `reportType`, `createdAt`),
  CONSTRAINT `fk_report_run_logs_company`
    FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 3. Seed Default Disabled Schedule for Every Company (Idempotent)
-- Defaults:
--   - reportType: 'daily_attendance'
--   - enabled: 0 (Disabled until explicitly activated by Super Admin)
--   - sendTime: '10:30' (IST)
--   - toEmails: ["info@cmkindia.com", "hr@cmkindia.com", "rahul.maru@cmkindia.com"]
-- -----------------------------------------------------------------------------
INSERT INTO `report_schedules` (
  `id`,
  `companyId`,
  `reportType`,
  `enabled`,
  `sendTime`,
  `timezone`,
  `toEmails`,
  `ccEmails`,
  `mode`,
  `sendOnHolidays`,
  `updatedById`,
  `createdAt`,
  `updatedAt`
)
SELECT
  CONCAT('sched-daily-', c.`id`),
  c.`id`,
  'daily_attendance',
  0,
  '10:30',
  'Asia/Kolkata',
  JSON_ARRAY('info@cmkindia.com', 'hr@cmkindia.com', 'rahul.maru@cmkindia.com'),
  NULL,
  'today_snapshot_plus_previous_final',
  1,
  NULL,
  NOW(3),
  NOW(3)
FROM `companies` c
WHERE NOT EXISTS (
  SELECT 1 FROM `report_schedules` s
  WHERE s.`companyId` = c.`id` AND s.`reportType` = 'daily_attendance'
);

-- =============================================================================
-- SECTION: DOWN ROLLBACK (EXECUTE ONLY IF ROLLING BACK THIS MIGRATION)
-- =============================================================================
--
-- DROP TABLE IF EXISTS `report_run_logs`;
-- DROP TABLE IF EXISTS `report_schedules`;
--
-- =============================================================================
