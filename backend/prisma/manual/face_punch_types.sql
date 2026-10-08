-- ==============================================================================
-- CMK HRMS Manual Migration: Multi-Punch Face Kiosk Attendance Support
-- Date: 2026-10-08
-- Timezone: Asia/Kolkata (IST)
--
-- Note: Additive and nullable columns only.
-- Do NOT run prisma migrate dev or db push directly. Run this SQL manually.
-- ==============================================================================

-- 1. Add lunch tracking fields to attendances table
ALTER TABLE `attendances`
  ADD COLUMN `lunchOut` VARCHAR(30) NULL AFTER `punchIn`,
  ADD COLUMN `lunchIn` VARCHAR(30) NULL AFTER `lunchOut`,
  ADD COLUMN `lunchMinutes` INT NULL AFTER `lunchIn`;

-- 2. Add punch audit fields to attendance_punch_logs table
ALTER TABLE `attendance_punch_logs`
  ADD COLUMN `punchType` VARCHAR(20) NULL AFTER `direction`,
  ADD COLUMN `punchNumber` INT NULL AFTER `punchType`,
  ADD COLUMN `source` VARCHAR(30) NULL AFTER `punchNumber`;
