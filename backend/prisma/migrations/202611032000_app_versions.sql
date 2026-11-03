-- ====================================================================
-- Migration: 202611032000_app_versions.sql
-- Description: Creates app_versions table for enterprise mandatory app update system
-- Author: CMK HRMS System Engineering
-- How to run:
--   mysql -u <user> -p <database> < backend/prisma/migrations/202611032000_app_versions.sql
-- ====================================================================

-- UP: Create app_versions table
CREATE TABLE IF NOT EXISTS `app_versions` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `platform` VARCHAR(50) NOT NULL UNIQUE,
  `latestVersion` VARCHAR(50) NOT NULL,
  `minimumSupportedVersion` VARCHAR(50) NOT NULL,
  `forceUpdate` BOOLEAN NOT NULL DEFAULT TRUE,
  `updateUrl` VARCHAR(500) NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `message` TEXT NOT NULL,
  `isActive` BOOLEAN NOT NULL DEFAULT TRUE,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX `app_versions_platform_idx` (`platform`),
  INDEX `app_versions_isActive_idx` (`isActive`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed default Android configuration
INSERT INTO `app_versions` (
  `id`,
  `platform`,
  `latestVersion`,
  `minimumSupportedVersion`,
  `forceUpdate`,
  `updateUrl`,
  `title`,
  `message`,
  `isActive`,
  `createdAt`,
  `updatedAt`
) VALUES (
  'ver-android-default',
  'ANDROID',
  '1.0.4',
  '1.0.0',
  FALSE,
  'https://play.google.com/store/apps/details?id=com.cmk.hrms',
  'App Update Required',
  'A new version of CMK HRMS is available on the Google Play Store with critical performance improvements, biometric security updates, and new features.',
  TRUE,
  NOW(3),
  NOW(3)
) ON DUPLICATE KEY UPDATE
  `updatedAt` = NOW(3);

-- Seed default iOS configuration
INSERT INTO `app_versions` (
  `id`,
  `platform`,
  `latestVersion`,
  `minimumSupportedVersion`,
  `forceUpdate`,
  `updateUrl`,
  `title`,
  `message`,
  `isActive`,
  `createdAt`,
  `updatedAt`
) VALUES (
  'ver-ios-default',
  'IOS',
  '1.0.4',
  '1.0.0',
  FALSE,
  'https://apps.apple.com/app/id6470000000',
  'App Update Required',
  'A new version of CMK HRMS is available on Apple App Store with critical security updates and features.',
  TRUE,
  NOW(3),
  NOW(3)
) ON DUPLICATE KEY UPDATE
  `updatedAt` = NOW(3);

-- If legacy app_release_configs has data, sync it safely into app_versions
INSERT INTO `app_versions` (`id`, `platform`, `latestVersion`, `minimumSupportedVersion`, `forceUpdate`, `updateUrl`, `title`, `message`, `isActive`, `createdAt`, `updatedAt`)
SELECT 
  CONCAT('ver-', LOWER(platform)),
  UPPER(platform),
  latestVersion,
  minSupportedVersion,
  TRUE,
  storeUrl,
  'App Update Required',
  COALESCE(message, 'Please update CMK HRMS to the latest version to continue.'),
  TRUE,
  createdAt,
  updatedAt
FROM `app_release_configs`
WHERE platform IS NOT NULL
ON DUPLICATE KEY UPDATE
  `latestVersion` = VALUES(`latestVersion`),
  `minimumSupportedVersion` = VALUES(`minimumSupportedVersion`),
  `updateUrl` = VALUES(`updateUrl`),
  `message` = VALUES(`message`);

-- ====================================================================
-- DOWN: Safe Rollback
-- To revert:
-- DROP TABLE IF EXISTS `app_versions`;
-- ====================================================================

