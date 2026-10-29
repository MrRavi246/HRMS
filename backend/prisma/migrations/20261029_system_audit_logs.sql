-- =============================================================================
-- Migration: System Audit Logs & Activity Monitoring Module
-- Database: MySQL (CMK HRMS)
-- Date: 2026-10-29
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Add Categorized Event & Audit Metadata Columns to `audit_logs`
-- -----------------------------------------------------------------------------
ALTER TABLE `audit_logs`
  ADD COLUMN `category` VARCHAR(50) NOT NULL DEFAULT 'system' AFTER `event`,
  ADD COLUMN `action` VARCHAR(50) NOT NULL DEFAULT 'action' AFTER `category`,
  ADD COLUMN `targetType` VARCHAR(50) NULL AFTER `action`,
  ADD COLUMN `targetId` VARCHAR(100) NULL AFTER `targetType`,
  ADD COLUMN `targetName` VARCHAR(150) NULL AFTER `targetId`,
  ADD COLUMN `summary` VARCHAR(255) NULL AFTER `targetName`,
  ADD COLUMN `result` VARCHAR(30) NOT NULL DEFAULT 'success' AFTER `summary`,
  ADD COLUMN `source` VARCHAR(50) NOT NULL DEFAULT 'ui' AFTER `result`,
  ADD COLUMN `actorRole` VARCHAR(50) NULL AFTER `source`;

-- -----------------------------------------------------------------------------
-- 2. Add Composite Performance Indexes for High-Speed Filtering & Pagination
-- -----------------------------------------------------------------------------
ALTER TABLE `audit_logs`
  ADD INDEX `audit_logs_companyId_category_idx` (`companyId`, `category`),
  ADD INDEX `audit_logs_companyId_action_idx` (`companyId`, `action`),
  ADD INDEX `audit_logs_companyId_result_idx` (`companyId`, `result`),
  ADD INDEX `audit_logs_companyId_createdAt_idx` (`companyId`, `createdAt`),
  ADD INDEX `audit_logs_targetId_idx` (`targetId`);

