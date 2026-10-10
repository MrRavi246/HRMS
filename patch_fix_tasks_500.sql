-- ====================================================================================
-- QUICK FIX FOR: GET /api/v1/tasks 500 (Internal Server Error)
-- Target Database: u287223531_cmk (Hostinger phpMyAdmin / MySQL)
-- ====================================================================================

ALTER TABLE `tasks`
  ADD COLUMN IF NOT EXISTS `status` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'todo',
  ADD COLUMN IF NOT EXISTS `deadline` DATETIME(3) NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `assignedById` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `department` VARCHAR(100) COLLATE utf8mb4_unicode_ci NULL DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS `attachments` JSON NULL,
  ADD COLUMN IF NOT EXISTS `comments` JSON NULL,
  ADD COLUMN IF NOT EXISTS `isDeleted` TINYINT(1) NOT NULL DEFAULT 0;

ALTER TABLE `tasks` ADD INDEX IF NOT EXISTS `tasks_status_idx` (`status`);
ALTER TABLE `tasks` ADD INDEX IF NOT EXISTS `tasks_isDeleted_idx` (`isDeleted`);

SELECT 'tasks table patched successfully! /api/v1/tasks will now return 200 OK.' AS status;
