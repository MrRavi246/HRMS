-- CreateTable
CREATE TABLE `companies` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `domain` VARCHAR(191) NULL,
    `status` VARCHAR(50) NOT NULL DEFAULT 'active',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `companies_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `roles` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(50) NOT NULL,
    `displayName` VARCHAR(100) NOT NULL,
    `description` TEXT NULL,
    `permissions` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `roles_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `users` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `roleId` INTEGER NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `email` VARCHAR(150) NOT NULL,
    `password` VARCHAR(255) NOT NULL,
    `phone` VARCHAR(30) NULL,
    `avatar` MEDIUMTEXT NULL,
    `status` VARCHAR(50) NOT NULL DEFAULT 'active',
    `customPermissions` JSON NULL,
    `lastLoginAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    INDEX `users_companyId_idx`(`companyId`),
    INDEX `users_roleId_idx`(`roleId`),
    INDEX `users_email_idx`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `departments` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `code` VARCHAR(50) NOT NULL,
    `hodName` VARCHAR(100) NULL,
    `hodDesignation` VARCHAR(100) NULL,
    `membersCount` INTEGER NOT NULL DEFAULT 0,
    `budget` VARCHAR(100) NULL,
    `status` VARCHAR(50) NOT NULL DEFAULT 'active',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `departments_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `employees` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `employeeCode` VARCHAR(50) NOT NULL,
    `departmentId` VARCHAR(191) NULL,
    `department` VARCHAR(100) NOT NULL,
    `designationId` VARCHAR(191) NULL,
    `designation` VARCHAR(100) NOT NULL,
    `branchId` VARCHAR(191) NULL,
    `branch` VARCHAR(100) NOT NULL DEFAULT 'Bengaluru Tech Park (HQ)',
    `workingSite` VARCHAR(100) NOT NULL DEFAULT 'Office',
    `workingSiteId` VARCHAR(191) NULL,
    `reportingManagerId` VARCHAR(191) NULL,
    `reportingManagerName` VARCHAR(100) NULL,
    `joiningDate` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `phone` VARCHAR(30) NULL,
    `shift` VARCHAR(100) NOT NULL DEFAULT 'General Shift (09:30 AM - 06:30 PM)',
    `shiftId` VARCHAR(191) NULL,
    `status` VARCHAR(50) NOT NULL DEFAULT 'active',
    `allowMobilePunch` BOOLEAN NOT NULL DEFAULT false,
    `panNumber` VARCHAR(30) NULL,
    `aadharNumber` VARCHAR(30) NULL,
    `uanNumber` VARCHAR(30) NULL,
    `esicNumber` VARCHAR(30) NULL,
    `drivingLicense` VARCHAR(30) NULL,
    `passportNumber` VARCHAR(30) NULL,
    `voterId` VARCHAR(30) NULL,
    `kycStatus` VARCHAR(30) NOT NULL DEFAULT 'pending',
    `kycVerifiedAt` DATETIME(3) NULL,
    `kycVerifiedBy` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `employees_userId_key`(`userId`),
    UNIQUE INDEX `employees_employeeCode_key`(`employeeCode`),
    INDEX `employees_companyId_idx`(`companyId`),
    INDEX `employees_department_idx`(`department`),
    INDEX `employees_status_idx`(`status`),
    INDEX `employees_companyId_status_idx`(`companyId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `attendances` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `date` DATE NOT NULL,
    `punchIn` VARCHAR(30) NULL,
    `lunchOut` VARCHAR(30) NULL,
    `lunchIn` VARCHAR(30) NULL,
    `lunchMinutes` INTEGER NULL,
    `punchOut` VARCHAR(30) NULL,
    `workingHours` VARCHAR(30) NULL DEFAULT '0 hrs',
    `status` VARCHAR(50) NOT NULL DEFAULT 'present',
    `location` VARCHAR(150) NOT NULL DEFAULT 'Bengaluru HQ (Office Floor 4)',
    `geofenceValid` BOOLEAN NOT NULL DEFAULT true,
    `regularizationStatus` VARCHAR(50) NOT NULL DEFAULT 'none',
    `regularizationReason` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `attendances_companyId_idx`(`companyId`),
    INDEX `attendances_date_idx`(`date`),
    INDEX `attendances_status_idx`(`status`),
    INDEX `attendances_companyId_date_status_idx`(`companyId`, `date`, `status`),
    UNIQUE INDEX `attendances_employeeId_date_key`(`employeeId`, `date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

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
CREATE TABLE `leave_balances` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `type` VARCHAR(30) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `allocated` DOUBLE NOT NULL DEFAULT 0,
    `used` DOUBLE NOT NULL DEFAULT 0,
    `pending` DOUBLE NOT NULL DEFAULT 0,
    `remaining` DOUBLE NOT NULL DEFAULT 0,
    `monthlyAccrual` DOUBLE NOT NULL DEFAULT 1.5,
    `year` INTEGER NOT NULL DEFAULT 2026,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `leave_balances_companyId_idx`(`companyId`),
    UNIQUE INDEX `leave_balances_employeeId_type_year_key`(`employeeId`, `type`, `year`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `leave_requests` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `type` VARCHAR(50) NOT NULL,
    `startDate` DATE NOT NULL,
    `endDate` DATE NOT NULL,
    `days` DOUBLE NOT NULL DEFAULT 1.0,
    `session` VARCHAR(20) NULL,
    `reason` TEXT NOT NULL,
    `status` VARCHAR(50) NOT NULL DEFAULT 'pending_manager',
    `appliedOn` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `managerApprovalStatus` VARCHAR(30) NULL DEFAULT 'pending',
    `managerApprovedAt` DATETIME(3) NULL,
    `managerApprovedById` VARCHAR(100) NULL,
    `hrApprovalStatus` VARCHAR(30) NULL DEFAULT 'pending',
    `hrApprovedAt` DATETIME(3) NULL,
    `hrApprovedById` VARCHAR(100) NULL,
    `approvedById` VARCHAR(100) NULL,
    `rejectionReason` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `leave_requests_companyId_idx`(`companyId`),
    INDEX `leave_requests_employeeId_idx`(`employeeId`),
    INDEX `leave_requests_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payslips` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `month` VARCHAR(30) NOT NULL,
    `year` INTEGER NOT NULL,
    `grossSalary` DOUBLE NOT NULL DEFAULT 0,
    `basicSalary` DOUBLE NOT NULL DEFAULT 0,
    `hra` DOUBLE NOT NULL DEFAULT 0,
    `conveyance` DOUBLE NOT NULL DEFAULT 0,
    `specialAllowance` DOUBLE NOT NULL DEFAULT 0,
    `overtimePay` DOUBLE NOT NULL DEFAULT 0,
    `diwaliBonusPayout` DOUBLE NOT NULL DEFAULT 0,
    `totalEarnings` DOUBLE NOT NULL DEFAULT 0,
    `pf` DOUBLE NOT NULL DEFAULT 0,
    `employerPf` DOUBLE NOT NULL DEFAULT 0,
    `esic` DOUBLE NOT NULL DEFAULT 0,
    `pt` DOUBLE NOT NULL DEFAULT 0,
    `tds` DOUBLE NOT NULL DEFAULT 0,
    `loanEmi` DOUBLE NOT NULL DEFAULT 0,
    `diwaliBonusDeduction` DOUBLE NOT NULL DEFAULT 0,
    `lopDeduction` DOUBLE NOT NULL DEFAULT 0,
    `gratuity` DOUBLE NOT NULL DEFAULT 0,
    `totalDeductions` DOUBLE NOT NULL DEFAULT 0,
    `netSalary` DOUBLE NOT NULL DEFAULT 0,
    `workingDays` INTEGER NOT NULL DEFAULT 30,
    `unpaidDays` INTEGER NOT NULL DEFAULT 0,
    `remarks` TEXT NULL,
    `status` VARCHAR(50) NOT NULL DEFAULT 'paid',
    `paidOn` VARCHAR(50) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `payslips_companyId_idx`(`companyId`),
    INDEX `payslips_employeeId_idx`(`employeeId`),
    INDEX `payslips_companyId_month_year_idx`(`companyId`, `month`, `year`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `salary_structures` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `ctc` DOUBLE NOT NULL DEFAULT 0,
    `grossSalary` DOUBLE NOT NULL DEFAULT 0,
    `basicSalary` DOUBLE NOT NULL DEFAULT 0,
    `hra` DOUBLE NOT NULL DEFAULT 0,
    `conveyance` DOUBLE NOT NULL DEFAULT 0,
    `specialAllowance` DOUBLE NOT NULL DEFAULT 0,
    `pfApplicable` BOOLEAN NOT NULL DEFAULT true,
    `pfType` VARCHAR(20) NOT NULL DEFAULT 'percentage',
    `pfValue` DOUBLE NOT NULL DEFAULT 12.0,
    `employerPfApplicable` BOOLEAN NOT NULL DEFAULT true,
    `employerPfType` VARCHAR(20) NOT NULL DEFAULT 'percentage',
    `employerPfValue` DOUBLE NOT NULL DEFAULT 12.0,
    `esicApplicable` BOOLEAN NOT NULL DEFAULT false,
    `ptApplicable` BOOLEAN NOT NULL DEFAULT true,
    `ptAmount` DOUBLE NOT NULL DEFAULT 200,
    `tdsMonthly` DOUBLE NOT NULL DEFAULT 0,
    `gratuityApplicable` BOOLEAN NOT NULL DEFAULT false,
    `gratuityType` VARCHAR(20) NOT NULL DEFAULT 'percentage',
    `gratuityValue` DOUBLE NOT NULL DEFAULT 4.81,
    `diwaliBonusApplicable` BOOLEAN NOT NULL DEFAULT true,
    `diwaliBonusType` VARCHAR(20) NOT NULL DEFAULT 'percentage',
    `diwaliBonusValue` DOUBLE NOT NULL DEFAULT 8.33,
    `diwaliBonusMonthlyDeduction` DOUBLE NOT NULL DEFAULT 0,
    `bankName` VARCHAR(100) NULL,
    `accountNumber` VARCHAR(100) NULL,
    `ifscCode` VARCHAR(50) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `salary_structures_employeeId_key`(`employeeId`),
    INDEX `salary_structures_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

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
CREATE TABLE `loans` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `loanType` VARCHAR(50) NOT NULL DEFAULT 'personal',
    `amount` DOUBLE NOT NULL,
    `monthlyEmi` DOUBLE NOT NULL,
    `tenureMonths` INTEGER NOT NULL,
    `paidMonths` INTEGER NOT NULL DEFAULT 0,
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

-- CreateTable
CREATE TABLE `loan_repayments` (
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

-- CreateTable
CREATE TABLE `job_openings` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(150) NOT NULL,
    `department` VARCHAR(100) NOT NULL,
    `location` VARCHAR(100) NOT NULL,
    `experience` VARCHAR(50) NOT NULL,
    `vacancies` INTEGER NOT NULL DEFAULT 1,
    `applicantsCount` INTEGER NOT NULL DEFAULT 0,
    `status` VARCHAR(50) NOT NULL DEFAULT 'active',
    `salaryRange` VARCHAR(100) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `job_openings_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `candidates` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `jobOpeningId` VARCHAR(191) NULL,
    `name` VARCHAR(100) NOT NULL,
    `role` VARCHAR(100) NOT NULL,
    `email` VARCHAR(150) NOT NULL,
    `phone` VARCHAR(30) NOT NULL,
    `experience` VARCHAR(50) NOT NULL,
    `source` VARCHAR(50) NOT NULL DEFAULT 'LinkedIn',
    `matchScore` INTEGER NOT NULL DEFAULT 85,
    `skills` JSON NULL,
    `status` VARCHAR(50) NOT NULL DEFAULT 'recommended',
    `aiRecommendation` TEXT NULL,
    `avatar` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `candidates_companyId_idx`(`companyId`),
    INDEX `candidates_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `expense_claims` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(150) NOT NULL,
    `category` VARCHAR(50) NOT NULL,
    `amount` DOUBLE NOT NULL DEFAULT 0,
    `date` DATE NOT NULL,
    `status` VARCHAR(50) NOT NULL DEFAULT 'pending',
    `receiptUrl` TEXT NULL,
    `approvedById` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `expense_claims_companyId_idx`(`companyId`),
    INDEX `expense_claims_employeeId_idx`(`employeeId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `assets` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NULL,
    `assetCode` VARCHAR(50) NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `category` VARCHAR(50) NOT NULL,
    `serialNumber` VARCHAR(100) NOT NULL,
    `assignedDate` DATE NULL,
    `warrantyExpiry` DATE NULL,
    `status` VARCHAR(50) NOT NULL DEFAULT 'in_use',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `assets_assetCode_key`(`assetCode`),
    INDEX `assets_companyId_idx`(`companyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tasks` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'todo',
    `priority` VARCHAR(30) NOT NULL DEFAULT 'medium',
    `dueDate` DATE NULL,
    `deadline` DATETIME(3) NULL,
    `progress` INTEGER NOT NULL DEFAULT 0,
    `completed` BOOLEAN NOT NULL DEFAULT false,
    `assignedToId` VARCHAR(191) NOT NULL,
    `assignedById` VARCHAR(191) NULL,
    `createdById` VARCHAR(191) NULL,
    `department` VARCHAR(100) NULL,
    `attachments` JSON NULL,
    `comments` JSON NULL,
    `isDeleted` BOOLEAN NOT NULL DEFAULT false,
    `taskType` VARCHAR(50) NOT NULL DEFAULT 'task',
    `reviewerId` VARCHAR(191) NULL,
    `reviewStatus` VARCHAR(50) NOT NULL DEFAULT 'none',
    `projectId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `tasks_companyId_idx`(`companyId`),
    INDEX `tasks_assignedToId_idx`(`assignedToId`),
    INDEX `tasks_status_idx`(`status`),
    INDEX `tasks_isDeleted_idx`(`isDeleted`),
    INDEX `tasks_projectId_idx`(`projectId`),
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
CREATE TABLE `subtasks` (
    `id` VARCHAR(191) NOT NULL,
    `taskId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `done` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `subtasks_taskId_idx`(`taskId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_logs` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NULL,
    `event` VARCHAR(100) NOT NULL,
    `ipAddress` VARCHAR(50) NULL,
    `userAgent` TEXT NULL,
    `payload` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `audit_logs_companyId_idx`(`companyId`),
    INDEX `audit_logs_userId_idx`(`userId`),
    INDEX `audit_logs_event_idx`(`event`),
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
CREATE TABLE `branches` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `code` VARCHAR(50) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `address` TEXT NULL,
    `city` VARCHAR(100) NULL,
    `state` VARCHAR(100) NULL,
    `country` VARCHAR(100) NOT NULL DEFAULT 'India',
    `timezone` VARCHAR(50) NOT NULL DEFAULT 'Asia/Kolkata',
    `geofenceLat` DOUBLE NULL,
    `geofenceLng` DOUBLE NULL,
    `geofenceRadius` INTEGER NOT NULL DEFAULT 250,
    `status` VARCHAR(50) NOT NULL DEFAULT 'active',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `branches_companyId_idx`(`companyId`),
    UNIQUE INDEX `branches_companyId_code_key`(`companyId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `working_sites` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `code` VARCHAR(50) NULL,
    `type` VARCHAR(50) NOT NULL DEFAULT 'plant',
    `address` TEXT NULL,
    `status` VARCHAR(50) NOT NULL DEFAULT 'active',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `working_sites_companyId_idx`(`companyId`),
    UNIQUE INDEX `working_sites_companyId_name_key`(`companyId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `designations` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `departmentId` VARCHAR(191) NULL,
    `title` VARCHAR(100) NOT NULL,
    `code` VARCHAR(50) NOT NULL,
    `level` INTEGER NOT NULL DEFAULT 1,
    `description` TEXT NULL,
    `status` VARCHAR(50) NOT NULL DEFAULT 'active',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `designations_companyId_idx`(`companyId`),
    INDEX `designations_departmentId_idx`(`departmentId`),
    UNIQUE INDEX `designations_companyId_code_key`(`companyId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `documents` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NULL,
    `title` VARCHAR(150) NOT NULL,
    `category` VARCHAR(50) NOT NULL,
    `subCategory` VARCHAR(50) NULL,
    `filePath` TEXT NOT NULL,
    `fileName` VARCHAR(255) NOT NULL,
    `fileType` VARCHAR(50) NOT NULL,
    `fileSize` INTEGER NOT NULL DEFAULT 0,
    `uploadedById` VARCHAR(100) NULL,
    `expiryDate` DATE NULL,
    `verificationStatus` VARCHAR(30) NOT NULL DEFAULT 'pending',
    `verifiedAt` DATETIME(3) NULL,
    `verifiedBy` VARCHAR(100) NULL,
    `status` VARCHAR(50) NOT NULL DEFAULT 'active',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `documents_companyId_idx`(`companyId`),
    INDEX `documents_employeeId_idx`(`employeeId`),
    INDEX `documents_category_idx`(`category`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `employee_lifecycle_events` (
    `id` VARCHAR(191) NOT NULL,
    `companyId` VARCHAR(191) NOT NULL,
    `employeeId` VARCHAR(191) NOT NULL,
    `eventType` VARCHAR(50) NOT NULL,
    `previousValue` JSON NULL,
    `newValue` JSON NULL,
    `effectiveDate` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `reason` TEXT NULL,
    `approvedById` VARCHAR(100) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `employee_lifecycle_events_companyId_idx`(`companyId`),
    INDEX `employee_lifecycle_events_employeeId_idx`(`employeeId`),
    INDEX `employee_lifecycle_events_eventType_idx`(`eventType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_preferences` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `themeMode` VARCHAR(10) NOT NULL DEFAULT 'light',
    `accentColor` VARCHAR(7) NOT NULL DEFAULT '#A3E635',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `user_preferences_userId_key`(`userId`),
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
    `avatar` MEDIUMTEXT NULL,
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
ALTER TABLE `users` ADD CONSTRAINT `users_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `roles`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `departments` ADD CONSTRAINT `departments_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employees` ADD CONSTRAINT `employees_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employees` ADD CONSTRAINT `employees_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employees` ADD CONSTRAINT `employees_departmentId_fkey` FOREIGN KEY (`departmentId`) REFERENCES `departments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employees` ADD CONSTRAINT `employees_branchId_fkey` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employees` ADD CONSTRAINT `employees_workingSiteId_fkey` FOREIGN KEY (`workingSiteId`) REFERENCES `working_sites`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employees` ADD CONSTRAINT `employees_designationId_fkey` FOREIGN KEY (`designationId`) REFERENCES `designations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employees` ADD CONSTRAINT `employees_shiftId_fkey` FOREIGN KEY (`shiftId`) REFERENCES `shifts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attendances` ADD CONSTRAINT `attendances_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attendances` ADD CONSTRAINT `attendances_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attendance_permissions` ADD CONSTRAINT `attendance_permissions_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `attendance_permissions` ADD CONSTRAINT `attendance_permissions_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `leave_balances` ADD CONSTRAINT `leave_balances_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `leave_balances` ADD CONSTRAINT `leave_balances_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `leave_requests` ADD CONSTRAINT `leave_requests_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `leave_requests` ADD CONSTRAINT `leave_requests_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payslips` ADD CONSTRAINT `payslips_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payslips` ADD CONSTRAINT `payslips_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `salary_structures` ADD CONSTRAINT `salary_structures_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `salary_structures` ADD CONSTRAINT `salary_structures_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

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
ALTER TABLE `loans` ADD CONSTRAINT `loans_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loans` ADD CONSTRAINT `loans_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loan_repayments` ADD CONSTRAINT `loan_repayments_loanId_fkey` FOREIGN KEY (`loanId`) REFERENCES `loans`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loan_repayments` ADD CONSTRAINT `loan_repayments_payslipId_fkey` FOREIGN KEY (`payslipId`) REFERENCES `payslips`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `job_openings` ADD CONSTRAINT `job_openings_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `candidates` ADD CONSTRAINT `candidates_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `candidates` ADD CONSTRAINT `candidates_jobOpeningId_fkey` FOREIGN KEY (`jobOpeningId`) REFERENCES `job_openings`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `expense_claims` ADD CONSTRAINT `expense_claims_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `expense_claims` ADD CONSTRAINT `expense_claims_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `assets` ADD CONSTRAINT `assets_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `assets` ADD CONSTRAINT `assets_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tasks` ADD CONSTRAINT `tasks_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tasks` ADD CONSTRAINT `tasks_assignedToId_fkey` FOREIGN KEY (`assignedToId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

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
ALTER TABLE `subtasks` ADD CONSTRAINT `subtasks_taskId_fkey` FOREIGN KEY (`taskId`) REFERENCES `tasks`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `branches` ADD CONSTRAINT `branches_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `working_sites` ADD CONSTRAINT `working_sites_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `designations` ADD CONSTRAINT `designations_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `designations` ADD CONSTRAINT `designations_departmentId_fkey` FOREIGN KEY (`departmentId`) REFERENCES `departments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `documents` ADD CONSTRAINT `documents_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `documents` ADD CONSTRAINT `documents_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employee_lifecycle_events` ADD CONSTRAINT `employee_lifecycle_events_companyId_fkey` FOREIGN KEY (`companyId`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employee_lifecycle_events` ADD CONSTRAINT `employee_lifecycle_events_employeeId_fkey` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_preferences` ADD CONSTRAINT `user_preferences_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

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

