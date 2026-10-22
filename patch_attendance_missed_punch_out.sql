-- ====================================================================================
-- CMK HRMS: Attendance Missed Punch-Out Schema Patch
-- Target Database: u287223531_cmk (Hostinger phpMyAdmin / MySQL 5.7+ / MySQL 8.0+ / MariaDB)
-- Date: 2026-10-21
--
-- ADDS:
--  1. attendances.missedPunchOut  BOOLEAN DEFAULT 0  (set by midnight cron when punch-in exists but no punch-out)
--  2. attendances.missedPunchOutAt DATETIME NULL      (UTC timestamp when flag was raised)
--  3. attendances.approvedById  VARCHAR(100) NULL     (HR user ID who resolved the missed punch-out)
--  4. Index: attendances_companyId_missedPunchOut_date_idx on (companyId, missedPunchOut, date)
--
-- 100% Safe and Idempotent across all MySQL & MariaDB versions.
-- Can be executed multiple times without errors.
-- ====================================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ------------------------------------------------------------------------------------
-- 1. Helper Stored Procedures for Safe Column, Index Operations
--    (Recreate here so this patch is standalone; safe to DROP and CREATE each run)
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

DROP PROCEDURE IF EXISTS cmk_add_idx_safe;
DELIMITER $$
CREATE PROCEDURE cmk_add_idx_safe(
    IN p_tbl VARCHAR(64),
    IN p_idx VARCHAR(64),
    IN p_cols VARCHAR(255)
)
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = p_tbl
    ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = p_tbl
          AND INDEX_NAME = p_idx
    ) THEN
        SET @sql = CONCAT('ALTER TABLE `', p_tbl, '` ADD INDEX `', p_idx, '` (', p_cols, ')');
        PREPARE stmt FROM @sql;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$
DELIMITER ;

-- ------------------------------------------------------------------------------------
-- 2. Apply Columns to attendances table
-- ------------------------------------------------------------------------------------

-- Flag: set to 1 when midnight cron detects punchIn without punchOut
-- Cleared to 0 when HR provides a valid punchOut via modify or regularization approval
CALL cmk_add_col_safe(
    'attendances',
    'missedPunchOut',
    'TINYINT(1) NOT NULL DEFAULT 0 COMMENT "1 when midnight cron flagged open punch-in with no punch-out" AFTER `regularizationReason`'
);

-- When the flag was raised (UTC). NULL if not flagged.
CALL cmk_add_col_safe(
    'attendances',
    'missedPunchOutAt',
    'DATETIME NULL DEFAULT NULL COMMENT "UTC timestamp when missedPunchOut flag was set" AFTER `missedPunchOut`'
);

-- HR user ID who resolved/cleared the missed punch-out flag
CALL cmk_add_col_safe(
    'attendances',
    'approvedById',
    'VARCHAR(100) COLLATE utf8mb4_unicode_ci NULL DEFAULT NULL COMMENT "HR user ID who resolved the missed punch-out" AFTER `missedPunchOutAt`'
);

-- ------------------------------------------------------------------------------------
-- 3. Add composite index for HR missed-punch-out queries
-- ------------------------------------------------------------------------------------
CALL cmk_add_idx_safe(
    'attendances',
    'attendances_companyId_missedPunchOut_date_idx',
    '`companyId`, `missedPunchOut`, `date`'
);

-- ------------------------------------------------------------------------------------
-- 4. Cleanup helper procedures
-- ------------------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS cmk_add_col_safe;
DROP PROCEDURE IF EXISTS cmk_add_idx_safe;

SET FOREIGN_KEY_CHECKS = 1;

-- ====================================================================================
-- DONE. Run this patch once on production with:
--   mysql -u <user> -p <database> < patch_attendance_missed_punch_out.sql
-- Then run on server: npm run prisma:generate
-- Then run db:push (or apply manually): npm run db:push
-- ====================================================================================
