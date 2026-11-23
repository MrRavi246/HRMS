-- Migration: Add packingCharges and packingTerms to quotations table
-- Date: 2026-11-22
-- Idempotent script for MySQL / MariaDB / TiDB

SET @dbname = DATABASE();
SET @tablename = "quotations";

-- 1. Add packingCharges column if not exists
SET @preparedStatement = (SELECT IF(
  (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = @dbname
      AND TABLE_NAME = @tablename
      AND COLUMN_NAME = "packingCharges"
  ) > 0,
  "SELECT 1",
  "ALTER TABLE quotations ADD COLUMN packingCharges DECIMAL(12,2) DEFAULT 0"
));
PREPARE stmt FROM @preparedStatement;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 2. Add packingTerms column if not exists
SET @preparedStatement = (SELECT IF(
  (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = @dbname
      AND TABLE_NAME = @tablename
      AND COLUMN_NAME = "packingTerms"
  ) > 0,
  "SELECT 1",
  "ALTER TABLE quotations ADD COLUMN packingTerms VARCHAR(191) NULL"
));
PREPARE stmt FROM @preparedStatement;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
