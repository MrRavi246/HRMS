-- ====================================================================================
-- CMK HRMS: Patch Employee Master Marriage Date
-- Adds marriageDate (DATE NULL) to employee_masters
-- Safe and Idempotent across MySQL 5.7+ / MySQL 8.0+ / MariaDB
-- ====================================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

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

-- Apply addition of marriageDate column to employee_masters
CALL cmk_add_col_safe('employee_masters', 'marriageDate', 'DATE NULL');

DROP PROCEDURE IF EXISTS cmk_add_col_safe;

SET FOREIGN_KEY_CHECKS = 1;
