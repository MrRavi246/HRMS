-- AlterTable
ALTER TABLE `users` ADD COLUMN `customPermissions` JSON NULL;

-- AlterTable
ALTER TABLE `employees` ADD COLUMN `aadharNumber` VARCHAR(30) NULL,
    ADD COLUMN `allowMobilePunch` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `drivingLicense` VARCHAR(30) NULL,
    ADD COLUMN `esicNumber` VARCHAR(30) NULL,
    ADD COLUMN `kycStatus` VARCHAR(30) NOT NULL DEFAULT 'pending',
    ADD COLUMN `kycVerifiedAt` DATETIME(3) NULL,
    ADD COLUMN `kycVerifiedBy` VARCHAR(100) NULL,
    ADD COLUMN `panNumber` VARCHAR(30) NULL,
    ADD COLUMN `passportNumber` VARCHAR(30) NULL,
    ADD COLUMN `shiftId` VARCHAR(191) NULL,
    ADD COLUMN `uanNumber` VARCHAR(30) NULL,
    ADD COLUMN `voterId` VARCHAR(30) NULL;

-- AlterTable
ALTER TABLE `attendances` ADD COLUMN `lunchIn` VARCHAR(30) NULL,
    ADD COLUMN `lunchMinutes` INTEGER NULL,
    ADD COLUMN `lunchOut` VARCHAR(30) NULL;

-- AlterTable
ALTER TABLE `payslips` ADD COLUMN `employerPf` DOUBLE NOT NULL DEFAULT 0,
    ADD COLUMN `gratuity` DOUBLE NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE `salary_structures` ADD COLUMN `employerPfApplicable` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `employerPfType` VARCHAR(20) NOT NULL DEFAULT 'percentage',
    ADD COLUMN `employerPfValue` DOUBLE NOT NULL DEFAULT 12.0,
    ADD COLUMN `gratuityApplicable` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `gratuityType` VARCHAR(20) NOT NULL DEFAULT 'percentage',
    ADD COLUMN `gratuityValue` DOUBLE NOT NULL DEFAULT 4.81,
    ADD COLUMN `ptAmount` DOUBLE NOT NULL DEFAULT 200;

-- AlterTable
ALTER TABLE `tasks` ADD COLUMN `assignedById` VARCHAR(191) NULL,
    ADD COLUMN `attachments` JSON NULL,
    ADD COLUMN `comments` JSON NULL,
    ADD COLUMN `deadline` DATETIME(3) NULL,
    ADD COLUMN `department` VARCHAR(100) NULL,
    ADD COLUMN `isDeleted` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `projectId` VARCHAR(191) NULL,
    ADD COLUMN `status` VARCHAR(30) NOT NULL DEFAULT 'todo';

-- AlterTable
ALTER TABLE `documents` ADD COLUMN `subCategory` VARCHAR(50) NULL,
    ADD COLUMN `verificationStatus` VARCHAR(30) NOT NULL DEFAULT 'pending',
    ADD COLUMN `verifiedAt` DATETIME(3) NULL,
    ADD COLUMN `verifiedBy` VARCHAR(100) NULL;

-- CreateTable
CREATE TABLE `salary_revisions` (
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

-- CreateTable
CREATE TABLE `bulk_ctc_uploads` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `token` VARCHAR(100) NOT NULL,
    `uploadedById` VARCHAR(100) NULL,
    `fileName` VARCHAR(255) NOT NULL,
    `mode` VARCHAR(50) NOT NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'scanned',
    `rowsInFile` INTEGER NOT NULL DEFAULT 0,
    `matchedCount` INTEGER NOT NULL DEFAULT 0,
    `missingCount` INTEGER NOT NULL DEFAULT 0,
    `notInSystemCount` INTEGER NOT NULL DEFAULT 0,
    `errorCount` INTEGER NOT NULL DEFAULT 0,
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

-- CreateTable
CREATE TABLE `ctc_change_histories` (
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

-- CreateTable
CREATE TABLE `projects` (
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

-- CreateTable
CREATE TABLE `project_members` (
    `id` VARCHAR(191) NOT NULL,
    `projectId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `role` VARCHAR(20) NOT NULL DEFAULT 'member',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `project_members_projectId_idx`(`projectId`),
    UNIQUE INDEX `project_members_projectId_employeeId_key`(`projectId`, `employeeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `task_assignees` (
    `id` VARCHAR(191) NOT NULL,
    `taskId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `role` VARCHAR(20) NOT NULL DEFAULT 'member',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `task_assignees_taskId_idx`(`taskId`),
    UNIQUE INDEX `task_assignees_taskId_employeeId_key`(`taskId`, `employeeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notifications` (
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

-- CreateTable
CREATE TABLE `shifts` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `code` VARCHAR(50) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `inTime` VARCHAR(30) NOT NULL,
    `outTime` VARCHAR(30) NOT NULL,
    `cutoffTime` VARCHAR(30) NULL,
    `workingHours` VARCHAR(30) NULL,
    `status` VARCHAR(50) NOT NULL DEFAULT 'active',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `shifts_companyId_idx`(`companyId`),
    UNIQUE INDEX `shifts_companyId_code_key`(`companyId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `employee_masters` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `firstName` VARCHAR(100) NULL,
    `middleName` VARCHAR(100) NULL,
    `lastName` VARCHAR(100) NULL,
    `fullName` VARCHAR(200) NULL,
    `gender` VARCHAR(30) NULL,
    `dateOfBirth` DATE NULL,
    `age` INTEGER NULL,
    `bloodGroup` VARCHAR(10) NULL,
    `maritalStatus` VARCHAR(30) NULL,
    `nationality` VARCHAR(50) NULL DEFAULT 'Indian',
    `personalMobile` VARCHAR(30) NULL,
    `personalEmail` VARCHAR(150) NULL,
    `officialEmail` VARCHAR(150) NULL,
    `aadhaarNumber` VARCHAR(30) NULL,
    `panNumber` VARCHAR(30) NULL,
    `drivingLicenseNumber` VARCHAR(50) NULL,
    `passportNumber` VARCHAR(50) NULL,
    `passportExpiryDate` DATE NULL,
    `currentAddressLine1` VARCHAR(255) NULL,
    `currentAddressLine2` VARCHAR(255) NULL,
    `currentCity` VARCHAR(100) NULL,
    `currentState` VARCHAR(100) NULL,
    `currentDistrict` VARCHAR(100) NULL,
    `currentPincode` VARCHAR(20) NULL,
    `currentCountry` VARCHAR(100) NULL DEFAULT 'India',
    `permanentAddressLine1` VARCHAR(255) NULL,
    `permanentAddressLine2` VARCHAR(255) NULL,
    `permanentCity` VARCHAR(100) NULL,
    `permanentState` VARCHAR(100) NULL,
    `permanentDistrict` VARCHAR(100) NULL,
    `permanentPincode` VARCHAR(20) NULL,
    `permanentCountry` VARCHAR(100) NULL DEFAULT 'India',
    `isPermanentSameAsCurrent` BOOLEAN NOT NULL DEFAULT true,
    `emergencyContact1Name` VARCHAR(100) NULL,
    `emergencyContact1Relation` VARCHAR(50) NULL,
    `emergencyContact1Mobile` VARCHAR(30) NULL,
    `emergencyContact1Alternate` VARCHAR(30) NULL,
    `emergencyContact1Address` TEXT NULL,
    `emergencyContact1Email` VARCHAR(150) NULL,
    `emergencyContact1Priority` BOOLEAN NOT NULL DEFAULT true,
    `emergencyContact2Name` VARCHAR(100) NULL,
    `emergencyContact2Relation` VARCHAR(50) NULL,
    `emergencyContact2Mobile` VARCHAR(30) NULL,
    `emergencyContact2Alternate` VARCHAR(30) NULL,
    `emergencyContact2Address` TEXT NULL,
    `emergencyContact2Email` VARCHAR(150) NULL,
    `emergencyContact2Priority` BOOLEAN NOT NULL DEFAULT false,
    `employmentType` VARCHAR(50) NULL DEFAULT 'Permanent',
    `subDepartment` VARCHAR(100) NULL,
    `grade` VARCHAR(50) NULL,
    `jobLevel` VARCHAR(50) NULL,
    `functionalHead` VARCHAR(100) NULL,
    `location` VARCHAR(100) NULL,
    `zone` VARCHAR(50) NULL,
    `costCentre` VARCHAR(100) NULL,
    `businessUnit` VARCHAR(100) NULL,
    `probationPeriod` VARCHAR(50) NULL,
    `probationEndDate` DATE NULL,
    `confirmationDate` DATE NULL,
    `employmentCategory` VARCHAR(50) NULL,
    `weeklyOff` VARCHAR(50) NULL DEFAULT 'Sunday',
    `workMode` VARCHAR(50) NULL DEFAULT 'Office',
    `companyName` VARCHAR(100) NULL DEFAULT 'CMK Electro Power Pvt. Ltd.',
    `division` VARCHAR(100) NULL,
    `region` VARCHAR(100) NULL,
    `secondLevelManager` VARCHAR(100) NULL,
    `departmentHead` VARCHAR(100) NULL,
    `hrBusinessPartner` VARCHAR(100) NULL,
    `recruitmentSource` VARCHAR(50) NULL,
    `referredBy` VARCHAR(100) NULL,
    `recruitmentAgency` VARCHAR(100) NULL,
    `applicationDate` DATE NULL,
    `interviewDate` DATE NULL,
    `selectedDate` DATE NULL,
    `offerLetterDate` DATE NULL,
    `offerLetterNumber` VARCHAR(100) NULL,
    `joiningLocation` VARCHAR(100) NULL,
    `joiningDesignation` VARCHAR(100) NULL,
    `previousExperienceYears` VARCHAR(50) NULL,
    `totalExperienceYears` VARCHAR(50) NULL,
    `relevantExperienceYears` VARCHAR(50) NULL,
    `joiningDocuments` JSON NULL,
    `educationList` JSON NULL,
    `certificationsList` JSON NULL,
    `previousEmployments` JSON NULL,
    `completionPercentage` INTEGER NOT NULL DEFAULT 0,
    `isCompleted` BOOLEAN NOT NULL DEFAULT false,
    `pendingItems` JSON NULL,
    `verificationStatus` VARCHAR(30) NOT NULL DEFAULT 'pending',
    `verifiedBy` VARCHAR(100) NULL,
    `verifiedAt` DATETIME(3) NULL,
    `rejectionReason` TEXT NULL,
    `notes` TEXT NULL,
    `lastRemindedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `employee_masters_employeeId_key`(`employeeId`),
    INDEX `employee_masters_companyId_idx`(`companyId`),
    INDEX `employee_masters_employeeId_idx`(`employeeId`),
    INDEX `employee_masters_completionPercentage_idx`(`completionPercentage`),
    INDEX `employee_masters_verificationStatus_idx`(`verificationStatus`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `holidays` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `branchId` VARCHAR(191) NULL,
    `branchName` VARCHAR(100) NULL,
    `name` VARCHAR(150) NOT NULL,
    `date` DATETIME(3) NOT NULL,
    `dayOfWeek` VARCHAR(50) NULL,
    `type` VARCHAR(100) NOT NULL DEFAULT 'Gazetted Holiday',
    `description` TEXT NULL,
    `year` INTEGER NOT NULL DEFAULT 2026,
    `status` VARCHAR(50) NOT NULL DEFAULT 'active',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `holidays_companyId_idx`(`companyId`),
    INDEX `holidays_branchId_idx`(`branchId`),
    INDEX `holidays_date_idx`(`date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `daily_activity_reports` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `date` DATE NOT NULL,
    `tasksCompleted` JSON NOT NULL,
    `totalHoursWorked` DOUBLE NOT NULL DEFAULT 8.0,
    `summary` TEXT NOT NULL,
    `challenges` TEXT NULL,
    `nextDayPlan` TEXT NULL,
    `attachments` JSON NULL,
    `status` VARCHAR(50) NOT NULL DEFAULT 'submitted',
    `submittedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `reviewedById` VARCHAR(100) NULL,
    `reviewedByName` VARCHAR(100) NULL,
    `reviewedAt` DATETIME(3) NULL,
    `reviewRemarks` TEXT NULL,
    `rejectionReason` TEXT NULL,
    `revisionCount` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `daily_activity_reports_companyId_idx`(`companyId`),
    INDEX `daily_activity_reports_date_idx`(`date`),
    INDEX `daily_activity_reports_status_idx`(`status`),
    INDEX `daily_activity_reports_companyId_date_idx`(`companyId`, `date`),
    UNIQUE INDEX `daily_activity_reports_employeeId_date_key`(`employeeId`, `date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `company_events` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `eventType` VARCHAR(50) NOT NULL DEFAULT 'celebration',
    `eventDate` DATE NOT NULL,
    `startTime` VARCHAR(20) NULL,
    `endTime` VARCHAR(20) NULL,
    `isAllDay` BOOLEAN NOT NULL DEFAULT false,
    `venue` VARCHAR(200) NULL,
    `targetAudience` VARCHAR(50) NOT NULL DEFAULT 'all',
    `branchId` VARCHAR(191) NULL,
    `departmentId` VARCHAR(191) NULL,
    `bannerUrl` VARCHAR(500) NULL,
    `themeColor` VARCHAR(30) NULL DEFAULT '#EC4899',
    `organizer` VARCHAR(100) NULL DEFAULT 'HR Team',
    `dressCode` VARCHAR(100) NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'upcoming',
    `createdById` VARCHAR(100) NULL,
    `createdByName` VARCHAR(100) NULL,
    `rsvpCount` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `company_events_companyId_idx`(`companyId`),
    INDEX `company_events_eventDate_idx`(`eventDate`),
    INDEX `company_events_eventType_idx`(`eventType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `employee_achievements` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `employeeCode` VARCHAR(50) NULL,
    `employeeName` VARCHAR(150) NOT NULL,
    `department` VARCHAR(100) NULL,
    `title` VARCHAR(200) NOT NULL,
    `category` VARCHAR(50) NOT NULL DEFAULT 'excellence',
    `description` TEXT NULL,
    `awardDate` DATE NOT NULL,
    `badgeIcon` VARCHAR(50) NULL DEFAULT 'trophy',
    `awardedBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `employee_achievements_companyId_idx`(`companyId`),
    INDEX `employee_achievements_employeeId_idx`(`employeeId`),
    INDEX `employee_achievements_awardDate_idx`(`awardDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `personal_todos` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `description` TEXT NULL,
    `category` VARCHAR(50) NOT NULL DEFAULT 'work',
    `priority` VARCHAR(20) NOT NULL DEFAULT 'medium',
    `dueDate` DATE NULL,
    `dueTime` VARCHAR(20) NULL,
    `completed` BOOLEAN NOT NULL DEFAULT false,
    `completedAt` DATETIME(3) NULL,
    `order` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `personal_todos_companyId_idx`(`companyId`),
    INDEX `personal_todos_userId_idx`(`userId`),
    INDEX `personal_todos_completed_idx`(`completed`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `attendance_integration_devices` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `deviceId` VARCHAR(100) NOT NULL,
    `deviceName` VARCHAR(150) NOT NULL,
    `apiKeyHash` VARCHAR(255) NOT NULL,
    `apiKeyPrefix` VARCHAR(20) NOT NULL,
    `status` VARCHAR(50) NOT NULL DEFAULT 'active',
    `agentVersion` VARCHAR(50) NULL,
    `hostname` VARCHAR(150) NULL,
    `osInfo` VARCHAR(150) NULL,
    `ipAddress` VARCHAR(64) NULL,
    `lastSeenAt` DATETIME(3) NULL,
    `lastSuccessfulSyncAt` DATETIME(3) NULL,
    `recordsSynced` INTEGER NOT NULL DEFAULT 0,
    `pendingRecords` INTEGER NOT NULL DEFAULT 0,
    `lastError` TEXT NULL,
    `syncRequested` BOOLEAN NOT NULL DEFAULT false,
    `syncRequestedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `attendance_integration_devices_companyId_idx`(`companyId`),
    INDEX `attendance_integration_devices_status_idx`(`status`),
    UNIQUE INDEX `attendance_integration_devices_companyId_deviceId_key`(`companyId`, `deviceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `attendance_sync_logs` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `deviceId` VARCHAR(100) NOT NULL,
    `integrationDeviceId` VARCHAR(191) NULL,
    `requestId` VARCHAR(100) NOT NULL,
    `startedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `completedAt` DATETIME(3) NULL,
    `recordsReceived` INTEGER NOT NULL DEFAULT 0,
    `recordsInserted` INTEGER NOT NULL DEFAULT 0,
    `recordsDuplicate` INTEGER NOT NULL DEFAULT 0,
    `recordsRejected` INTEGER NOT NULL DEFAULT 0,
    `errorCount` INTEGER NOT NULL DEFAULT 0,
    `status` VARCHAR(30) NOT NULL DEFAULT 'SUCCESS',
    `errorMessage` TEXT NULL,
    `cursorBefore` VARCHAR(191) NULL,
    `cursorAfter` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `attendance_sync_logs_companyId_idx`(`companyId`),
    INDEX `attendance_sync_logs_deviceId_idx`(`deviceId`),
    INDEX `attendance_sync_logs_startedAt_idx`(`startedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `attendance_sync_errors` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `deviceId` VARCHAR(100) NOT NULL,
    `integrationDeviceId` VARCHAR(191) NULL,
    `syncLogId` VARCHAR(191) NULL,
    `sourceRecordId` VARCHAR(191) NULL,
    `employeeCode` VARCHAR(100) NULL,
    `errorCode` VARCHAR(100) NOT NULL,
    `errorMessage` TEXT NOT NULL,
    `rawData` TEXT NULL,
    `receivedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `resolved` BOOLEAN NOT NULL DEFAULT false,
    `resolvedAt` DATETIME(3) NULL,
    `resolvedNotes` TEXT NULL,

    INDEX `attendance_sync_errors_companyId_idx`(`companyId`),
    INDEX `attendance_sync_errors_deviceId_idx`(`deviceId`),
    INDEX `attendance_sync_errors_employeeCode_idx`(`employeeCode`),
    INDEX `attendance_sync_errors_receivedAt_idx`(`receivedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `attendance_punch_logs` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NULL,
    `employeeCode` VARCHAR(100) NOT NULL,
    `deviceId` VARCHAR(100) NOT NULL,
    `integrationDeviceId` VARCHAR(191) NULL,
    `sourceRecordId` VARCHAR(191) NOT NULL,
    `punchDateTime` DATETIME(3) NOT NULL,
    `direction` VARCHAR(30) NOT NULL DEFAULT 'In',
    `punchType` VARCHAR(20) NULL,
    `punchNumber` INTEGER NULL,
    `source` VARCHAR(30) NULL,
    `deviceSerialNumber` VARCHAR(100) NULL,
    `deviceIpAddress` VARCHAR(64) NULL,
    `rawPayload` TEXT NULL,
    `attendanceId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `attendance_punch_logs_companyId_employeeCode_idx`(`companyId`, `employeeCode`),
    INDEX `attendance_punch_logs_punchDateTime_idx`(`punchDateTime`),
    UNIQUE INDEX `attendance_punch_logs_companyId_sourceRecordId_key`(`companyId`, `sourceRecordId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `face_enrollments` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `faceDescriptor` LONGTEXT NOT NULL,
    `facePhotoUrl` LONGTEXT NULL,
    `confidenceThreshold` DOUBLE NOT NULL DEFAULT 0.70,
    `totalPunches` INTEGER NOT NULL DEFAULT 0,
    `lastPunchAt` DATETIME(3) NULL,
    `lastMatchedAt` DATETIME(3) NULL,
    `enrolledAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `enrolledBy` VARCHAR(100) NULL,

    UNIQUE INDEX `face_enrollments_employeeId_key`(`employeeId`),
    INDEX `face_enrollments_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `tasks_status_idx` ON `tasks`(`status`);

-- CreateIndex
CREATE INDEX `tasks_isDeleted_idx` ON `tasks`(`isDeleted`);

-- CreateIndex
CREATE INDEX `tasks_projectId_idx` ON `tasks`(`projectId`);

-- AddForeignKey
ALTER TABLE `employees` ADD CONSTRAINT `employees_shiftId_fkey` FOREIGN KEY (`shiftId`) REFERENCES `shifts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `salary_revisions` ADD CONSTRAINT `salary_revisions_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `salary_revisions` ADD CONSTRAINT `salary_revisions_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bulk_ctc_uploads` ADD CONSTRAINT `bulk_ctc_uploads_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ctc_change_histories` ADD CONSTRAINT `ctc_change_histories_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ctc_change_histories` ADD CONSTRAINT `ctc_change_histories_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ctc_change_histories` ADD CONSTRAINT `ctc_change_histories_bulkUploadId_fkey` FOREIGN KEY (`bulkUploadId`) REFERENCES `bulk_ctc_uploads`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tasks` ADD CONSTRAINT `tasks_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `projects` ADD CONSTRAINT `projects_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_members` ADD CONSTRAINT `project_members_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_members` ADD CONSTRAINT `project_members_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `task_assignees` ADD CONSTRAINT `task_assignees_taskId_fkey` FOREIGN KEY (`taskId`) REFERENCES `tasks`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `task_assignees` ADD CONSTRAINT `task_assignees_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shifts` ADD CONSTRAINT `shifts_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employee_masters` ADD CONSTRAINT `employee_masters_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `holidays` ADD CONSTRAINT `holidays_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `holidays` ADD CONSTRAINT `holidays_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `daily_activity_reports` ADD CONSTRAINT `daily_activity_reports_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `daily_activity_reports` ADD CONSTRAINT `daily_activity_reports_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `company_events` ADD CONSTRAINT `company_events_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employee_achievements` ADD CONSTRAINT `employee_achievements_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employee_achievements` ADD CONSTRAINT `employee_achievements_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `personal_todos` ADD CONSTRAINT `personal_todos_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `personal_todos` ADD CONSTRAINT `personal_todos_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attendance_integration_devices` ADD CONSTRAINT `attendance_integration_devices_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attendance_sync_logs` ADD CONSTRAINT `attendance_sync_logs_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attendance_sync_logs` ADD CONSTRAINT `attendance_sync_logs_integrationDeviceId_fkey` FOREIGN KEY (`integrationDeviceId`) REFERENCES `attendance_integration_devices`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attendance_sync_errors` ADD CONSTRAINT `attendance_sync_errors_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attendance_sync_errors` ADD CONSTRAINT `attendance_sync_errors_integrationDeviceId_fkey` FOREIGN KEY (`integrationDeviceId`) REFERENCES `attendance_integration_devices`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attendance_sync_errors` ADD CONSTRAINT `attendance_sync_errors_syncLogId_fkey` FOREIGN KEY (`syncLogId`) REFERENCES `attendance_sync_logs`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attendance_punch_logs` ADD CONSTRAINT `attendance_punch_logs_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attendance_punch_logs` ADD CONSTRAINT `attendance_punch_logs_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attendance_punch_logs` ADD CONSTRAINT `attendance_punch_logs_integrationDeviceId_fkey` FOREIGN KEY (`integrationDeviceId`) REFERENCES `attendance_integration_devices`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `face_enrollments` ADD CONSTRAINT `face_enrollments_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `face_enrollments` ADD CONSTRAINT `face_enrollments_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE `users` MODIFY COLUMN `avatar` MEDIUMTEXT NULL;

-- AlterTable
ALTER TABLE `employee_masters` ADD COLUMN `avatar` MEDIUMTEXT NULL;

-- AlterTable
ALTER TABLE `leave_requests` ADD COLUMN `session` VARCHAR(20) NULL;

-- CreateTable
CREATE TABLE `attendance_permissions` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `type` VARCHAR(30) NOT NULL,
    `date` DATE NOT NULL,
    `durationMinutes` INTEGER NOT NULL DEFAULT 60,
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

-- CreateTable
CREATE TABLE `fingerprint_enrollments` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `fingerIndex` INTEGER NOT NULL,
    `fingerName` VARCHAR(50) NOT NULL,
    `encryptedTemplate` LONGTEXT NOT NULL,
    `templateFormat` VARCHAR(30) NOT NULL DEFAULT 'ISO_19794_2',
    `qualityScore` DOUBLE NOT NULL DEFAULT 0.75,
    `totalPunches` INTEGER NOT NULL DEFAULT 0,
    `lastPunchAt` DATETIME(3) NULL,
    `enrolledAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `enrolledBy` VARCHAR(100) NULL,

    INDEX `fingerprint_enrollments_companyId_employeeId_idx`(`companyId`, `employeeId`),
    UNIQUE INDEX `fingerprint_enrollments_companyId_employeeId_fingerIndex_key`(`companyId`, `employeeId`, `fingerIndex`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `biometric_audit_logs` (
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

-- CreateTable
CREATE TABLE `bonus_records` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `employeeName` VARCHAR(150) NOT NULL,
    `employeeCode` VARCHAR(50) NULL,
    `year` INTEGER NOT NULL DEFAULT 2026,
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

-- AddForeignKey
ALTER TABLE `attendance_permissions` ADD CONSTRAINT `attendance_permissions_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attendance_permissions` ADD CONSTRAINT `attendance_permissions_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fingerprint_enrollments` ADD CONSTRAINT `fingerprint_enrollments_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fingerprint_enrollments` ADD CONSTRAINT `fingerprint_enrollments_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `biometric_audit_logs` ADD CONSTRAINT `biometric_audit_logs_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `biometric_audit_logs` ADD CONSTRAINT `biometric_audit_logs_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bonus_records` ADD CONSTRAINT `bonus_records_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bonus_records` ADD CONSTRAINT `bonus_records_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;


