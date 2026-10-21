-- ==============================================================================
-- CMK HRMS - 100% Idempotent Safe Database Migration Script (MySQL)
-- Updates: Bonus Records, Avatar Storage, Attendance Permissions, Fingerprints,
--          Bulk CTC Upload, Salary Revisions, Projects, Tasks, Notifications
-- Guaranteed: Safe to run multiple times, skips existing columns & constraints!
-- Date: 2026-10-20
-- ==============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ------------------------------------------------------------------------------
-- 1. Helper Stored Procedure to Safely Add Columns Only If Missing
-- ------------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS cmk_add_col_safe;
DELIMITER $$
CREATE PROCEDURE cmk_add_col_safe(
    IN p_tbl VARCHAR(64),
    IN p_col VARCHAR(64),
    IN p_def TEXT
)
BEGIN
    IF NOT EXISTS (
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

-- Apply safe column additions
CALL cmk_add_col_safe('daily_activity_reports', 'rejectionReason', 'TEXT NULL');
CALL cmk_add_col_safe('daily_activity_reports', 'revisionCount', 'INT NOT NULL DEFAULT 0');

CALL cmk_add_col_safe('tasks', 'projectId', 'VARCHAR(191) NULL');
CALL cmk_add_col_safe('tasks', 'assignedById', 'VARCHAR(191) NULL');
CALL cmk_add_col_safe('tasks', 'deadline', 'DATETIME(3) NULL');
CALL cmk_add_col_safe('tasks', 'department', 'VARCHAR(100) NULL');
CALL cmk_add_col_safe('tasks', 'attachments', 'JSON NULL');
CALL cmk_add_col_safe('tasks', 'comments', 'JSON NULL');
CALL cmk_add_col_safe('tasks', 'isDeleted', 'BOOLEAN NOT NULL DEFAULT false');

CALL cmk_add_col_safe('leave_requests', 'session', 'VARCHAR(20) NULL DEFAULT "full"');
CALL cmk_add_col_safe('employee_masters', 'avatar', 'MEDIUMTEXT NULL AFTER `employeeId`');

DROP PROCEDURE IF EXISTS cmk_add_col_safe;

-- Enlarge users.avatar to MEDIUMTEXT (safe to run repeatedly)
ALTER TABLE `users` MODIFY COLUMN `avatar` MEDIUMTEXT NULL;

-- ------------------------------------------------------------------------------
-- 2. New Table: salary_revisions (Track employee CTC/Salary history)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `salary_revisions` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `ctc` DOUBLE NOT NULL DEFAULT 0,
    `basicSalary` DOUBLE NOT NULL DEFAULT 0,
    `hra` DOUBLE NOT NULL DEFAULT 0,
    `otherAllowance` DOUBLE NOT NULL DEFAULT 0,
    `pfEmployee` DOUBLE NOT NULL DEFAULT 0,
    `pfEmployer` DOUBLE NOT NULL DEFAULT 0,
    `pt` DOUBLE NOT NULL DEFAULT 0,
    `tds` DOUBLE NOT NULL DEFAULT 0,
    `bonus` DOUBLE NOT NULL DEFAULT 0,
    `employeeType` VARCHAR(50) NULL,
    `effectiveFrom` DATE NULL,
    `effectiveTo` DATE NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'active',
    `remarks` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `salary_revisions_companyId_idx`(`companyId`),
    INDEX `salary_revisions_employeeId_idx`(`employeeId`),
    INDEX `salary_revisions_effectiveFrom_effectiveTo_idx`(`effectiveFrom`, `effectiveTo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 3. New Table: bulk_ctc_uploads (Bulk CTC Excel uploads and preview batches)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `bulk_ctc_uploads` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `token` VARCHAR(100) NOT NULL,
    `uploadedById` VARCHAR(100) NULL,
    `fileName` VARCHAR(255) NOT NULL,
    `mode` VARCHAR(50) NOT NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'scanned',
    `rowsInFile` INT NOT NULL DEFAULT 0,
    `matchedCount` INT NOT NULL DEFAULT 0,
    `missingCount` INT NOT NULL DEFAULT 0,
    `notInSystemCount` INT NOT NULL DEFAULT 0,
    `errorCount` INT NOT NULL DEFAULT 0,
    `payloadJson` LONGTEXT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `appliedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `bulk_ctc_uploads_token_key`(`token`),
    INDEX `bulk_ctc_uploads_companyId_idx`(`companyId`),
    INDEX `bulk_ctc_uploads_token_idx`(`token`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 4. New Table: ctc_change_histories (Audit log of all individual employee CTC changes)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `ctc_change_histories` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `bulkUploadId` VARCHAR(191) NULL,
    `previousCtc` DOUBLE NULL,
    `newCtc` DOUBLE NOT NULL,
    `previousBasic` DOUBLE NULL,
    `newBasic` DOUBLE NOT NULL,
    `effectiveFrom` DATE NULL,
    `reason` VARCHAR(255) NULL,
    `changedById` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ctc_change_histories_companyId_idx`(`companyId`),
    INDEX `ctc_change_histories_employeeId_idx`(`employeeId`),
    INDEX `ctc_change_histories_bulkUploadId_idx`(`bulkUploadId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 5. New Table: projects (Projects module to group tasks, owners, and dates)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `projects` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'active',
    `color` VARCHAR(20) NULL,
    `department` VARCHAR(100) NULL,
    `ownerId` VARCHAR(191) NULL,
    `ownerName` VARCHAR(100) NULL,
    `startDate` DATETIME(3) NULL,
    `deadline` DATETIME(3) NULL,
    `isDeleted` BOOLEAN NOT NULL DEFAULT false,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `projects_companyId_idx`(`companyId`),
    INDEX `projects_ownerId_idx`(`ownerId`),
    INDEX `projects_isDeleted_idx`(`isDeleted`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 6. New Table: project_members (Team members assigned to projects)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `project_members` (
    `id` VARCHAR(191) NOT NULL,
    `projectId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `role` VARCHAR(20) NOT NULL DEFAULT 'member',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `project_members_projectId_idx`(`projectId`),
    UNIQUE INDEX `project_members_projectId_employeeId_key`(`projectId`, `employeeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 7. New Table: task_assignees (Multi-assignee support for tasks)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `task_assignees` (
    `id` VARCHAR(191) NOT NULL,
    `taskId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `role` VARCHAR(20) NOT NULL DEFAULT 'member',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `task_assignees_taskId_idx`(`taskId`),
    UNIQUE INDEX `task_assignees_taskId_employeeId_key`(`taskId`, `employeeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 8. New Table: notifications (Persistent in-app notification bell)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `notifications` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `type` VARCHAR(50) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `body` TEXT NULL,
    `entityType` VARCHAR(50) NULL,
    `entityId` VARCHAR(100) NULL,
    `actorName` VARCHAR(100) NULL,
    `isRead` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `notifications_companyId_userId_isRead_idx`(`companyId`, `userId`, `isRead`),
    INDEX `notifications_userId_createdAt_idx`(`userId`, `createdAt`),
    INDEX `notifications_entityId_idx`(`entityId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 9. Table: loans (Company employee advances and loan ledger)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `loans` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `loanType` VARCHAR(50) NOT NULL DEFAULT 'personal',
    `amount` DOUBLE NOT NULL,
    `monthlyEmi` DOUBLE NOT NULL,
    `tenureMonths` INT NOT NULL,
    `paidMonths` INT NOT NULL DEFAULT 0,
    `totalPaid` DOUBLE NOT NULL DEFAULT 0,
    `balanceAmount` DOUBLE NOT NULL,
    `status` VARCHAR(50) NOT NULL DEFAULT 'pending',
    `disbursedDate` DATE NULL,
    `reason` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `loans_companyId_idx`(`companyId`),
    INDEX `loans_employeeId_idx`(`employeeId`),
    INDEX `loans_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 10. Table: loan_repayments (Monthly EMI deduction tracking)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `loan_repayments` (
    `id` VARCHAR(191) NOT NULL,
    `loanId` VARCHAR(191) NOT NULL,
    `payslipId` VARCHAR(191) NULL,
    `amount` DOUBLE NOT NULL,
    `deductedMonth` VARCHAR(30) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `loan_repayments_loanId_idx`(`loanId`),
    INDEX `loan_repayments_payslipId_idx`(`payslipId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 11. Table: attendance_permissions (Late Coming & Early Going permission workflow)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `attendance_permissions` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `type` VARCHAR(30) NOT NULL,
    `date` DATE NOT NULL,
    `durationMinutes` INT NOT NULL DEFAULT 60,
    `expectedTime` VARCHAR(30) NULL,
    `shiftTiming` VARCHAR(100) NULL,
    `reason` TEXT NOT NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'pending',
    `approvedById` VARCHAR(100) NULL,
    `approvedAt` DATETIME(3) NULL,
    `rejectionReason` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `attendance_permissions_companyId_idx`(`companyId`),
    INDEX `attendance_permissions_employeeId_date_idx`(`employeeId`, `date`),
    INDEX `attendance_permissions_companyId_status_idx`(`companyId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 12. Table: fingerprint_enrollments (Biometric Fingerprint ISO Templates)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `fingerprint_enrollments` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `fingerIndex` INT NOT NULL,
    `fingerName` VARCHAR(50) NOT NULL,
    `encryptedTemplate` LONGTEXT NOT NULL,
    `templateFormat` VARCHAR(30) NOT NULL DEFAULT 'ISO_19794_2',
    `qualityScore` DOUBLE NOT NULL DEFAULT 0.75,
    `totalPunches` INT NOT NULL DEFAULT 0,
    `lastPunchAt` DATETIME(3) NULL,
    `enrolledAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `enrolledBy` VARCHAR(100) NULL,

    INDEX `fingerprint_enrollments_companyId_employeeId_idx`(`companyId`, `employeeId`),
    UNIQUE INDEX `fingerprint_enrollments_companyId_employeeId_fingerIndex_key`(`companyId`, `employeeId`, `fingerIndex`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 13. Table: biometric_audit_logs (Biometric Audit Trail)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `biometric_audit_logs` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NULL,
    `action` VARCHAR(50) NOT NULL,
    `modality` VARCHAR(30) NOT NULL,
    `deviceId` VARCHAR(100) NULL,
    `performedBy` VARCHAR(100) NULL,
    `status` VARCHAR(30) NOT NULL,
    `details` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `biometric_audit_logs_companyId_employeeId_idx`(`companyId`, `employeeId`),
    INDEX `biometric_audit_logs_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 14. Table: bonus_records (Annual & Diwali Bonus allocations & bulk upload)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `bonus_records` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `employeeName` VARCHAR(150) NOT NULL,
    `employeeCode` VARCHAR(50) NULL,
    `year` INT NOT NULL DEFAULT 2026,
    `cycleName` VARCHAR(100) NOT NULL DEFAULT 'Bonus - 2026',
    `monthlyAmounts` JSON NOT NULL,
    `totalAmount` DOUBLE NOT NULL DEFAULT 0,
    `status` VARCHAR(50) NOT NULL DEFAULT 'active',
    `remarks` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `bonus_records_companyId_idx`(`companyId`),
    INDEX `bonus_records_employeeId_idx`(`employeeId`),
    INDEX `bonus_records_year_idx`(`year`),
    UNIQUE INDEX `bonus_records_companyId_employeeId_year_key`(`companyId`, `employeeId`, `year`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------
-- 15. Helper Stored Procedure to Safely Add Foreign Keys Only If Missing
-- ------------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS cmk_add_fk_safe;
DELIMITER $$
CREATE PROCEDURE cmk_add_fk_safe(
    IN p_tbl VARCHAR(64),
    IN p_fk VARCHAR(64),
    IN p_def TEXT
)
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.TABLE_CONSTRAINTS 
        WHERE CONSTRAINT_SCHEMA = DATABASE() 
          AND TABLE_NAME = p_tbl 
          AND CONSTRAINT_NAME = p_fk
    ) THEN
        SET @sql = CONCAT('ALTER TABLE `', p_tbl, '` ADD CONSTRAINT `', p_fk, '` ', p_def);
        PREPARE stmt FROM @sql;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$
DELIMITER ;

-- Apply safe foreign keys
CALL cmk_add_fk_safe('tasks', 'tasks_projectId_fkey', 'FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE');

CALL cmk_add_fk_safe('salary_revisions', 'salary_revisions_companyId_fkey', 'FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE');
CALL cmk_add_fk_safe('salary_revisions', 'salary_revisions_employeeId_fkey', 'FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE');

CALL cmk_add_fk_safe('bulk_ctc_uploads', 'bulk_ctc_uploads_companyId_fkey', 'FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE');

CALL cmk_add_fk_safe('ctc_change_histories', 'ctc_change_histories_companyId_fkey', 'FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE');
CALL cmk_add_fk_safe('ctc_change_histories', 'ctc_change_histories_employeeId_fkey', 'FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE');
CALL cmk_add_fk_safe('ctc_change_histories', 'ctc_change_histories_bulkUploadId_fkey', 'FOREIGN KEY (`bulkUploadId`) REFERENCES `bulk_ctc_uploads`(`id`) ON DELETE SET NULL ON UPDATE CASCADE');

CALL cmk_add_fk_safe('projects', 'projects_companyId_fkey', 'FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE');

CALL cmk_add_fk_safe('project_members', 'project_members_projectId_fkey', 'FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE');
CALL cmk_add_fk_safe('project_members', 'project_members_employeeId_fkey', 'FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE');

CALL cmk_add_fk_safe('task_assignees', 'task_assignees_taskId_fkey', 'FOREIGN KEY (`taskId`) REFERENCES `tasks`(`id`) ON DELETE CASCADE ON UPDATE CASCADE');
CALL cmk_add_fk_safe('task_assignees', 'task_assignees_employeeId_fkey', 'FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE');

CALL cmk_add_fk_safe('loans', 'loans_companyId_fkey', 'FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE');
CALL cmk_add_fk_safe('loans', 'loans_employeeId_fkey', 'FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE');

CALL cmk_add_fk_safe('loan_repayments', 'loan_repayments_loanId_fkey', 'FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE CASCADE ON UPDATE CASCADE');
CALL cmk_add_fk_safe('loan_repayments', 'loan_repayments_payslipId_fkey', 'FOREIGN KEY (`payslipId`) REFERENCES `payslips`(`id`) ON DELETE SET NULL ON UPDATE CASCADE');

CALL cmk_add_fk_safe('attendance_permissions', 'attendance_permissions_companyId_fkey', 'FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE');
CALL cmk_add_fk_safe('attendance_permissions', 'attendance_permissions_employeeId_fkey', 'FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE');

CALL cmk_add_fk_safe('fingerprint_enrollments', 'fingerprint_enrollments_companyId_fkey', 'FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE');
CALL cmk_add_fk_safe('fingerprint_enrollments', 'fingerprint_enrollments_employeeId_fkey', 'FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE');

CALL cmk_add_fk_safe('biometric_audit_logs', 'biometric_audit_logs_companyId_fkey', 'FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE');
CALL cmk_add_fk_safe('biometric_audit_logs', 'biometric_audit_logs_employeeId_fkey', 'FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE SET NULL ON UPDATE CASCADE');

CALL cmk_add_fk_safe('bonus_records', 'bonus_records_companyId_fkey', 'FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE');
CALL cmk_add_fk_safe('bonus_records', 'bonus_records_employeeId_fkey', 'FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE');

DROP PROCEDURE IF EXISTS cmk_add_fk_safe;

SET FOREIGN_KEY_CHECKS = 1;

SELECT 'CMK HRMS Safe Database Migration applied successfully!' AS status;
