-- ====================================================================================
-- CMK HRMS: Production Recruitment Upgrade Schema Patch (Phase 1 to 4)
-- Target Database: MySQL 5.7+ / MySQL 8.0+ / MariaDB
-- Description:
--   1. Adds candidate profiling, resume parsing metadata, skills and experience columns.
--   2. Adds job opening requirements (skills, experience ranges, education).
--   3. Adds probation tracking columns to employees (defaulting to confirmed for existing staff).
--   4. Creates pipeline tables: job_applications, candidate_activities, interviews,
--      interview_panelists, interview_feedbacks, generated_letters, letter_sequences.
--
-- 100% Safe, Idempotent and Non-Destructive. Can be executed repeatedly without errors.
-- ====================================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ------------------------------------------------------------------------------------
-- 1. Helper Stored Procedures for Safe Column, Index & Constraint Operations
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
-- 2. Modify Existing Tables: job_openings
-- ------------------------------------------------------------------------------------
CALL cmk_add_col_safe('job_openings', 'requiredSkills', 'JSON NULL');
CALL cmk_add_col_safe('job_openings', 'preferredSkills', 'JSON NULL');
CALL cmk_add_col_safe('job_openings', 'minExperienceYears', 'DOUBLE NULL');
CALL cmk_add_col_safe('job_openings', 'maxExperienceYears', 'DOUBLE NULL');
CALL cmk_add_col_safe('job_openings', 'educationRequired', 'VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL');
CALL cmk_add_col_safe('job_openings', 'description', 'TEXT COLLATE utf8mb4_unicode_ci NULL');

-- ------------------------------------------------------------------------------------
-- 3. Modify Existing Tables: candidates
-- ------------------------------------------------------------------------------------
CALL cmk_add_col_safe('candidates', 'phoneNormalized', 'VARCHAR(15) COLLATE utf8mb4_unicode_ci NULL');
CALL cmk_add_col_safe('candidates', 'totalExperienceYears', 'DOUBLE NULL');
CALL cmk_add_col_safe('candidates', 'currentDesignation', 'VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL');
CALL cmk_add_col_safe('candidates', 'currentLocation', 'VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL');
CALL cmk_add_col_safe('candidates', 'education', 'JSON NULL');
CALL cmk_add_col_safe('candidates', 'currentCtc', 'DOUBLE NULL');
CALL cmk_add_col_safe('candidates', 'expectedCtc', 'DOUBLE NULL');
CALL cmk_add_col_safe('candidates', 'noticePeriodDays', 'INT NULL');
CALL cmk_add_col_safe('candidates', 'resumeFileName', 'VARCHAR(255) COLLATE utf8mb4_unicode_ci NULL');
CALL cmk_add_col_safe('candidates', 'resumeFileHash', 'VARCHAR(64) COLLATE utf8mb4_unicode_ci NULL');
CALL cmk_add_col_safe('candidates', 'resumeText', 'LONGTEXT COLLATE utf8mb4_unicode_ci NULL');
CALL cmk_add_col_safe('candidates', 'parseStatus', 'VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT "manual"');
CALL cmk_add_col_safe('candidates', 'parseConfidence', 'DOUBLE NULL');
CALL cmk_add_col_safe('candidates', 'parseNotes', 'TEXT COLLATE utf8mb4_unicode_ci NULL');
CALL cmk_add_col_safe('candidates', 'needsReview', 'TINYINT(1) NOT NULL DEFAULT 0');
CALL cmk_add_col_safe('candidates', 'createdById', 'VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL');
CALL cmk_add_col_safe('candidates', 'employeeId', 'VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL');
CALL cmk_add_col_safe('candidates', 'isArchived', 'TINYINT(1) NOT NULL DEFAULT 0');

CALL cmk_add_idx_safe('candidates', 'candidates_companyId_resumeFileHash_idx', '`companyId`, `resumeFileHash`');
CALL cmk_add_idx_safe('candidates', 'candidates_companyId_phoneNormalized_idx', '`companyId`, `phoneNormalized`');
CALL cmk_add_idx_safe('candidates', 'candidates_isArchived_idx', '`isArchived`');

-- ------------------------------------------------------------------------------------
-- 4. Modify Existing Tables: employees (Probation Tracking)
-- ------------------------------------------------------------------------------------
CALL cmk_add_col_safe('employees', 'probationMonths', 'INT NOT NULL DEFAULT 0');
CALL cmk_add_col_safe('employees', 'probationStartDate', 'DATE NULL');
CALL cmk_add_col_safe('employees', 'probationEndDate', 'DATE NULL');
CALL cmk_add_col_safe('employees', 'confirmationStatus', 'VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT "confirmed"');
CALL cmk_add_col_safe('employees', 'confirmedAt', 'DATE NULL');
CALL cmk_add_col_safe('employees', 'sourceCandidateId', 'VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL');

-- ------------------------------------------------------------------------------------
-- 5. Create Table: job_applications
-- ------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `job_applications` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `candidateId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `jobOpeningId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `stage` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'new',
  `shortlistedAt` DATETIME(3) NULL,
  `shortlistedById` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `callStatus` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pending',
  `calledAt` DATETIME(3) NULL,
  `calledById` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `callNotes` TEXT COLLATE utf8mb4_unicode_ci NULL,
  `rejectionReason` TEXT COLLATE utf8mb4_unicode_ci NULL,
  `matchScore` DOUBLE NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `job_applications_candidateId_jobOpeningId_key` (`candidateId`, `jobOpeningId`),
  KEY `job_applications_companyId_idx` (`companyId`),
  KEY `job_applications_companyId_jobOpeningId_stage_idx` (`companyId`, `jobOpeningId`, `stage`),
  CONSTRAINT `job_applications_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `job_applications_candidateId_fkey` FOREIGN KEY (`candidateId`) REFERENCES `candidates` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `job_applications_jobOpeningId_fkey` FOREIGN KEY (`jobOpeningId`) REFERENCES `job_openings` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------------
-- 6. Create Table: candidate_activities
-- ------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `candidate_activities` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `candidateId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `applicationId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `type` VARCHAR(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `fromStage` VARCHAR(30) COLLATE utf8mb4_unicode_ci NULL,
  `toStage` VARCHAR(30) COLLATE utf8mb4_unicode_ci NULL,
  `note` TEXT COLLATE utf8mb4_unicode_ci NULL,
  `performedById` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `candidate_activities_companyId_idx` (`companyId`),
  KEY `candidate_activities_candidateId_idx` (`candidateId`),
  KEY `candidate_activities_applicationId_idx` (`applicationId`),
  CONSTRAINT `candidate_activities_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `candidate_activities_candidateId_fkey` FOREIGN KEY (`candidateId`) REFERENCES `candidates` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `candidate_activities_applicationId_fkey` FOREIGN KEY (`applicationId`) REFERENCES `job_applications` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------------
-- 7. Create Table: interviews
-- ------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `interviews` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `applicationId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `round` INT NOT NULL DEFAULT 1,
  `roundName` VARCHAR(100) COLLATE utf8mb4_unicode_ci NULL,
  `scheduledAt` DATETIME(3) NOT NULL,
  `durationMinutes` INT NOT NULL DEFAULT 45,
  `mode` VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `location` VARCHAR(255) COLLATE utf8mb4_unicode_ci NULL,
  `meetingLink` VARCHAR(500) COLLATE utf8mb4_unicode_ci NULL,
  `status` VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'scheduled',
  `notes` TEXT COLLATE utf8mb4_unicode_ci NULL,
  `createdById` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `interviews_companyId_idx` (`companyId`),
  KEY `interviews_applicationId_idx` (`applicationId`),
  CONSTRAINT `interviews_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `interviews_applicationId_fkey` FOREIGN KEY (`applicationId`) REFERENCES `job_applications` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------------
-- 8. Create Table: interview_panelists
-- ------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `interview_panelists` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `interviewId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `interview_panelists_interviewId_employeeId_key` (`interviewId`, `employeeId`),
  KEY `interview_panelists_companyId_idx` (`companyId`),
  KEY `interview_panelists_employeeId_idx` (`employeeId`),
  CONSTRAINT `interview_panelists_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `interview_panelists_interviewId_fkey` FOREIGN KEY (`interviewId`) REFERENCES `interviews` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `interview_panelists_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------------
-- 9. Create Table: interview_feedbacks
-- ------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `interview_feedbacks` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `interviewId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `interviewerEmployeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `rating` INT NOT NULL,
  `recommendation` VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `strengths` TEXT COLLATE utf8mb4_unicode_ci NULL,
  `concerns` TEXT COLLATE utf8mb4_unicode_ci NULL,
  `comments` TEXT COLLATE utf8mb4_unicode_ci NULL,
  `submittedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `interview_feedbacks_interviewId_interviewerEmployeeId_key` (`interviewId`, `interviewerEmployeeId`),
  KEY `interview_feedbacks_companyId_idx` (`companyId`),
  KEY `interview_feedbacks_interviewerEmployeeId_idx` (`interviewerEmployeeId`),
  CONSTRAINT `interview_feedbacks_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `interview_feedbacks_interviewId_fkey` FOREIGN KEY (`interviewId`) REFERENCES `interviews` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `interview_feedbacks_interviewerEmployeeId_fkey` FOREIGN KEY (`interviewerEmployeeId`) REFERENCES `employees` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------------
-- 10. Create Table: generated_letters
-- ------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `generated_letters` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `letterType` VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `refNo` VARCHAR(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `applicationId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `payload` JSON NOT NULL,
  `fileUrl` TEXT COLLATE utf8mb4_unicode_ci NOT NULL,
  `fileName` VARCHAR(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `version` INT NOT NULL DEFAULT 1,
  `generatedById` VARCHAR(191) COLLATE utf8mb4_unicode_ci NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `generated_letters_companyId_idx` (`companyId`),
  KEY `generated_letters_applicationId_idx` (`applicationId`),
  KEY `generated_letters_employeeId_idx` (`employeeId`),
  KEY `generated_letters_letterType_idx` (`letterType`),
  CONSTRAINT `generated_letters_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `generated_letters_applicationId_fkey` FOREIGN KEY (`applicationId`) REFERENCES `job_applications` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `generated_letters_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------------
-- 11. Create Table: letter_sequences
-- ------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `letter_sequences` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `letterType` VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `lastNumber` INT NOT NULL DEFAULT 0,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `letter_sequences_companyId_letterType_key` (`companyId`, `letterType`),
  CONSTRAINT `letter_sequences_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------------------
-- 12. Clean up Temporary Helper Procedures
-- ------------------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS cmk_add_col_safe;
DROP PROCEDURE IF EXISTS cmk_add_idx_safe;

SET FOREIGN_KEY_CHECKS = 1;

SELECT 'CMK HRMS Recruitment v2 Schema Patch applied successfully!' AS status;
