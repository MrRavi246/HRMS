-- ====================================================================================
-- CMK HRMS: Hostinger Quick Patch v4 (FIXED - allowMobilePunch and new schema modules)
-- Run this in phpMyAdmin on database: u287223531_cmk
-- This file FIXES the corrupted v3 patch. Safe to re-run (all use IF NOT EXISTS).
-- ====================================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- 1. Add allowMobilePunch column to employees (CRITICAL - this is what causes 500 on login)
ALTER TABLE employees
  ADD COLUMN IF NOT EXISTS allowMobilePunch TINYINT(1) NOT NULL DEFAULT 0;

-- 2. Add budget column to departments
ALTER TABLE departments
  ADD COLUMN IF NOT EXISTS budget VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL;

-- 3. Add marriageAnniversaryDate column to employee_masters
ALTER TABLE employee_masters
  ADD COLUMN IF NOT EXISTS marriageAnniversaryDate DATE DEFAULT NULL;

-- 4. Holidays Table
CREATE TABLE IF NOT EXISTS holidays (
  id varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  companyId varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  branchId varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  branchName varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  name varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  date datetime(3) NOT NULL,
  dayOfWeek varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  type varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Gazetted Holiday',
  description text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  year int NOT NULL DEFAULT 2026,
  status varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  createdAt datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updatedAt datetime(3) NOT NULL,
  PRIMARY KEY (id),
  KEY holidays_companyId_idx (companyId),
  KEY holidays_branchId_idx (branchId),
  KEY holidays_date_idx (date),
  CONSTRAINT holidays_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT holidays_branchId_fkey FOREIGN KEY (branchId) REFERENCES branches (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Daily Activity Reports Table
CREATE TABLE IF NOT EXISTS daily_activity_reports (
  id varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  companyId varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  employeeId varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  date date NOT NULL,
  tasksCompleted json NOT NULL,
  totalHoursWorked double NOT NULL DEFAULT 8,
  summary text COLLATE utf8mb4_unicode_ci NOT NULL,
  challenges text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  nextDayPlan text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  attachments json DEFAULT NULL,
  status varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'submitted',
  submittedAt datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  reviewedById varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  reviewedByName varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  reviewedAt datetime(3) DEFAULT NULL,
  reviewRemarks text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  createdAt datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updatedAt datetime(3) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY daily_activity_reports_employeeId_date_key (employeeId, date),
  KEY daily_activity_reports_companyId_idx (companyId),
  KEY daily_activity_reports_date_idx (date),
  KEY daily_activity_reports_status_idx (status),
  KEY daily_activity_reports_companyId_date_idx (companyId, date),
  CONSTRAINT daily_activity_reports_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT daily_activity_reports_employeeId_fkey FOREIGN KEY (employeeId) REFERENCES employees (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Company Events Table
CREATE TABLE IF NOT EXISTS company_events (
  id varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  companyId varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  title varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  description text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  eventType varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'celebration',
  eventDate date NOT NULL,
  startTime varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  endTime varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  isAllDay tinyint(1) NOT NULL DEFAULT 0,
  venue varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  targetAudience varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'all',
  branchId varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  departmentId varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  bannerUrl varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  themeColor varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT '#EC4899',
  organizer varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT 'HR Team',
  dressCode varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  status varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'upcoming',
  createdById varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  createdByName varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  rsvpCount int NOT NULL DEFAULT 0,
  createdAt datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updatedAt datetime(3) NOT NULL,
  PRIMARY KEY (id),
  KEY company_events_companyId_idx (companyId),
  KEY company_events_eventDate_idx (eventDate),
  KEY company_events_eventType_idx (eventType),
  CONSTRAINT company_events_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Employee Achievements Table
CREATE TABLE IF NOT EXISTS employee_achievements (
  id varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  companyId varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  employeeId varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  employeeCode varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  employeeName varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  department varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  title varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  category varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'excellence',
  description text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  awardDate date NOT NULL,
  badgeIcon varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT 'trophy',
  awardedBy varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  createdAt datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updatedAt datetime(3) NOT NULL,
  PRIMARY KEY (id),
  KEY employee_achievements_companyId_idx (companyId),
  KEY employee_achievements_employeeId_idx (employeeId),
  KEY employee_achievements_awardDate_idx (awardDate),
  CONSTRAINT employee_achievements_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT employee_achievements_employeeId_fkey FOREIGN KEY (employeeId) REFERENCES employees (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Personal Todos Table
CREATE TABLE IF NOT EXISTS personal_todos (
  id varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  companyId varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  userId varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  title varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  description text COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  category varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'work',
  priority varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'medium',
  dueDate date DEFAULT NULL,
  dueTime varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  completed tinyint(1) NOT NULL DEFAULT 0,
  completedAt datetime(3) DEFAULT NULL,
  order int NOT NULL DEFAULT 0,
  createdAt datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updatedAt datetime(3) NOT NULL,
  PRIMARY KEY (id),
  KEY personal_todos_companyId_idx (companyId),
  KEY personal_todos_userId_idx (userId),
  KEY personal_todos_completed_idx (completed),
  CONSTRAINT personal_todos_companyId_fkey FOREIGN KEY (companyId) REFERENCES companies (id) ON DELETE CASCADE,
  CONSTRAINT personal_todos_userId_fkey FOREIGN KEY (userId) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- Verification queries (uncomment to run after patch):
-- SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = DATABASE()
--   AND TABLE_NAME IN ('holidays', 'daily_activity_reports', 'company_events', 'employee_achievements', 'personal_todos');
-- SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
--   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'employees' AND COLUMN_NAME = 'allowMobilePunch';
