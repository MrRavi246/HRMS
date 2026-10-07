-- ==============================================================================
-- CMK HRMS: Production Database Migration
-- Table: face_enrollments (Table #37 in schema)
-- Purpose: Biometric Face Kiosk Enrollment & Verification Storage
-- Compatibility: MySQL 5.7+ / MySQL 8.0+ / MariaDB 10.3+ / phpMyAdmin
-- ==============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- 1. Create face_enrollments table
CREATE TABLE IF NOT EXISTS `face_enrollments` (
  `id` VARCHAR(191) NOT NULL,
  `companyId` VARCHAR(191) NOT NULL,
  `employeeId` VARCHAR(191) NOT NULL,
  `faceDescriptor` LONGTEXT NOT NULL COMMENT 'JSON payload with 128D SFace embedding vectors',
  `facePhotoUrl` LONGTEXT NULL COMMENT 'Base64 data URI or image preview URL',
  `confidenceThreshold` DOUBLE NOT NULL DEFAULT 0.70,
  `totalPunches` INT NOT NULL DEFAULT 0,
  `lastPunchAt` DATETIME(3) NULL,
  `lastMatchedAt` DATETIME(3) NULL,
  `enrolledAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  `enrolledBy` VARCHAR(100) NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `face_enrollments_employeeId_key` (`employeeId`),
  KEY `face_enrollments_companyId_idx` (`companyId`),
  CONSTRAINT `face_enrollments_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `face_enrollments_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
