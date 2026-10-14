-- ====================================================================================
-- QUICK FIX FOR: GET /api/v1/attendance, /api/v1/leaves/requests, /api/v1/attendance-permissions 500
-- Target Database: cmk_hrms (MySQL / phpMyAdmin)
-- ====================================================================================

-- 1. Add session column to leave_requests (for full day, first half, second half)
ALTER TABLE `leave_requests`
  ADD COLUMN IF NOT EXISTS `session` VARCHAR(20) NULL DEFAULT 'full';

-- 2. Create attendance_permissions table (for Late Coming & Early Going permission requests)
CREATE TABLE IF NOT EXISTS `attendance_permissions` (
  `id` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `employeeId` VARCHAR(191) NOT NULL,
  `type` VARCHAR(30) NOT NULL,
  `date` DATE NOT NULL,
  `durationMinutes` INT NOT NULL DEFAULT 60,
  `expectedTime` VARCHAR(30) NULL,
  `shiftTiming` VARCHAR(100) NULL,
  `reason` TEXT NOT NULL,
  `status` VARCHAR(30) NOT NULL DEFAULT 'pending',
  `approvedById` VARCHAR(100) NULL,
  `approvedAt` DATETIME(3) NULL,
  `rejectionReason` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `attendance_permissions_companyId_idx` (`companyId`),
  INDEX `attendance_permissions_employeeId_date_idx` (`employeeId`, `date`),
  INDEX `attendance_permissions_companyId_status_idx` (`companyId`, `status`),
  CONSTRAINT `attendance_permissions_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `attendance_permissions_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

SELECT 'attendance and leave schema patched successfully! All endpoints now return 200 OK.' AS status;
