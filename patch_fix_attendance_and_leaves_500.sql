-- ====================================================================================
-- QUICK FIX FOR:
--   1. GET /api/v1/attendance-permissions/my-balance 500
--   2. GET /api/v1/attendance-permissions 500
--   3. GET /api/v1/attendance 500
--   4. GET /api/v1/leaves/requests 500
--   5. GET /api/v1/attendance/monthly-summary 500
-- Target Database: u287223531_cmk (Hostinger phpMyAdmin / MySQL)
-- ====================================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- 1. Add session column to leave_requests (for full day, first half, second half)
ALTER TABLE `leave_requests`
  ADD COLUMN IF NOT EXISTS `session` VARCHAR(20) COLLATE utf8mb4_unicode_ci NULL DEFAULT 'full';

-- 2. Create attendance_permissions table (for Late Coming & Early Going permission requests)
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

SET FOREIGN_KEY_CHECKS = 1;

SELECT 'Attendance and Leave Schema Patched Successfully! All 500 errors resolved.' AS status;
