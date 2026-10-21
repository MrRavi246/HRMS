-- ====================================================================================
-- CMK HRMS: Database Migration - Bonus Records & Avatar Storage (MySQL)
-- Date: 2026-10-20
-- Compatible with: MySQL 5.7+, MySQL 8.0+, MariaDB 10.3+ (Hostinger phpMyAdmin & CLI)
--
-- PURPOSE:
--  1. Creates `bonus_records` table for Diwali & Annual Bonus tracking, monthly breakdown,
--     and Excel bulk bonus reconciliation.
--  2. Upgrades `users.avatar` from TEXT to MEDIUMTEXT (supports up to 16MB base64 images).
--  3. Adds `avatar` MEDIUMTEXT column to `employee_masters` table.
--
-- Safe and 100% idempotent: can be run multiple times without errors.
-- ====================================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ------------------------------------------------------------------------------------
-- 1. Helper Stored Procedures for 100% Idempotent Column Additions & Modifications
-- ------------------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS cmk_add_col_safe;
DELIMITER $$
CREATE PROCEDURE cmk_add_col_safe(
    IN p_tbl VARCHAR(64),
    IN p_col VARCHAR(64),
    IN p_def TEXT
)
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = p_tbl
    ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.COLUMNS 
        WHERE TABLE_SCHEMA = DATABASE() 
          AND TABLE_NAME = p_tbl 
          AND COLUMN_NAME = p_col
    ) THEN
        SET @sql = CONCAT('ALTER TABLE `', p_tbl, '` ADD COLUMN `', p_col, '` ', p_def);
        PREPARE stmt FROM @sql;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$
DELIMITER ;

DROP PROCEDURE IF EXISTS cmk_modify_col_safe;
DELIMITER $$
CREATE PROCEDURE cmk_modify_col_safe(
    IN p_tbl VARCHAR(64),
    IN p_col VARCHAR(64),
    IN p_def TEXT
)
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.COLUMNS 
        WHERE TABLE_SCHEMA = DATABASE() 
          AND TABLE_NAME = p_tbl 
          AND COLUMN_NAME = p_col
    ) THEN
        SET @sql = CONCAT('ALTER TABLE `', p_tbl, '` MODIFY COLUMN `', p_col, '` ', p_def);
        PREPARE stmt FROM @sql;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$
DELIMITER ;

-- ------------------------------------------------------------------------------------
-- 2. Create bonus_records Table (Annual & Diwali Bonus Tracking & Bulk Upload)
-- ------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `bonus_records` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeName` VARCHAR(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeCode` VARCHAR(50) COLLATE utf8mb4_unicode_ci NULL,
  `year` INT NOT NULL DEFAULT 2026,
  `cycleName` VARCHAR(100) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Bonus - 2026',
  `monthlyAmounts` JSON NOT NULL,
  `totalAmount` DOUBLE NOT NULL DEFAULT 0,
  `status` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  `remarks` TEXT COLLATE utf8mb4_unicode_ci NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `bonus_records_companyId_employeeId_year_key` (`companyId`, `employeeId`, `year`),
  KEY `bonus_records_companyId_idx` (`companyId`),
  KEY `bonus_records_employeeId_idx` (`employeeId`),
  KEY `bonus_records_year_idx` (`year`),
  CONSTRAINT `bonus_records_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `bonus_records_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------------
-- 3. Upgrade Avatar Storage to MEDIUMTEXT
-- ------------------------------------------------------------------------------------
CALL cmk_modify_col_safe('users', 'avatar', 'MEDIUMTEXT COLLATE utf8mb4_unicode_ci NULL');
CALL cmk_add_col_safe('employee_masters', 'avatar', 'MEDIUMTEXT COLLATE utf8mb4_unicode_ci NULL AFTER `employeeId`');

-- Clean up temporary helper procedures
DROP PROCEDURE IF EXISTS cmk_add_col_safe;
DROP PROCEDURE IF EXISTS cmk_modify_col_safe;

SET FOREIGN_KEY_CHECKS = 1;

-- ------------------------------------------------------------------------------------
-- Verification Query
-- ------------------------------------------------------------------------------------
SELECT 'Bonus Records and Avatar Migration executed successfully!' AS status;
