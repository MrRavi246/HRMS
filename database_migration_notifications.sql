-- ==============================================================================
-- CMK HRMS: Notifications, Push Devices & App Release Configuration Migration
-- Safe & Idempotent Migration Script for MySQL / MariaDB / Hostinger
-- ==============================================================================

-- 1. Add notification flags to companies table (if not exists)
ALTER TABLE `companies` 
  ADD COLUMN IF NOT EXISTS `notifyHrOnPunch` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `hrPunchNotificationCopy` TEXT NULL;

-- 2. Add data and readAt columns to notifications table (if not exists)
ALTER TABLE `notifications`
  ADD COLUMN IF NOT EXISTS `data` JSON NULL AFTER `body`,
  ADD COLUMN IF NOT EXISTS `readAt` DATETIME(3) NULL AFTER `isRead`;

-- 3. Create push_devices table
CREATE TABLE IF NOT EXISTS `push_devices` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `token` VARCHAR(255) NOT NULL,
  `platform` VARCHAR(20) NOT NULL DEFAULT 'android',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `push_devices_token_key` (`token`),
  INDEX `push_devices_userId_idx` (`userId`),
  INDEX `push_devices_companyId_idx` (`companyId`),
  CONSTRAINT `push_devices_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `push_devices_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Create notification_preferences table
CREATE TABLE IF NOT EXISTS `notification_preferences` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `waterReminders` TINYINT(1) NOT NULL DEFAULT 1,
  `engagementMessages` TINYINT(1) NOT NULL DEFAULT 1,
  `punchConfirmations` TINYINT(1) NOT NULL DEFAULT 1,
  `leaveUpdates` TINYINT(1) NOT NULL DEFAULT 1,
  `soundEnabled` TINYINT(1) NOT NULL DEFAULT 1,
  `waterIntervalMinutes` INT NOT NULL DEFAULT 90,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `notification_preferences_userId_key` (`userId`),
  CONSTRAINT `notification_preferences_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Create app_release_configs table
CREATE TABLE IF NOT EXISTS `app_release_configs` (
  `id` VARCHAR(191) NOT NULL,
  `platform` VARCHAR(20) NOT NULL,
  `latestVersion` VARCHAR(20) NOT NULL,
  `minSupportedVersion` VARCHAR(20) NOT NULL,
  `storeUrl` VARCHAR(500) NOT NULL,
  `message` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `app_release_configs_platform_key` (`platform`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Upsert default android release config
INSERT INTO `app_release_configs` (`id`, `platform`, `latestVersion`, `minSupportedVersion`, `storeUrl`, `message`, `createdAt`, `updatedAt`)
VALUES (
  UUID(),
  'android',
  '1.0.1',
  '1.0.0',
  'https://play.google.com/store/apps/details?id=com.cmk.hrms',
  'A new version of CMK HRMS is available with performance improvements and offline punch reliability.',
  NOW(3),
  NOW(3)
)
ON DUPLICATE KEY UPDATE `latestVersion` = VALUES(`latestVersion`), `minSupportedVersion` = VALUES(`minSupportedVersion`), `storeUrl` = VALUES(`storeUrl`);
