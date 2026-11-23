-- ==============================================================================
-- CMK CRM — MIGRATION: ADD MULTIPLE CONTACT PERSONS SUPPORT TO LEADS
-- ==============================================================================
-- Target Engine: MySQL 8.0+
-- Database:      cmk_crm / u287223531_crm
-- Table:         leads
-- Date:          2026-11-22
-- Description:
--   Adds `contactPersons` JSON column to `leads` table to support storing
--   multiple contact persons (name, email, phone/number, designation, isPrimary)
--   for a single lead.
-- ==============================================================================

SET @col_exists = (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'leads'
    AND column_name = 'contactPersons'
);

SET @stmt = IF(
  @col_exists = 0,
  'ALTER TABLE `leads` ADD COLUMN `contactPersons` JSON NULL AFTER `rawState`;',
  'SELECT "Column contactPersons already exists on table leads" AS status;'
);

PREPARE stmt_exec FROM @stmt;
EXECUTE stmt_exec;
DEALLOCATE PREPARE stmt_exec;

-- ------------------------------------------------------------------------------
-- ROLLBACK SCRIPT (Run only if needed to undo this migration):
-- ------------------------------------------------------------------------------
-- ALTER TABLE `leads` DROP COLUMN `contactPersons`;
