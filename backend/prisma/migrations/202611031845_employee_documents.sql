-- =============================================================================
-- Migration: Employee Documents & Master Document Types
-- Database: MySQL (CMK HRMS)
-- Date: 2026-11-03
-- Purpose:
--   1. Create `document_types` table for configurable master list of document categories.
--   2. Seed default 16 document types with flags (mandatory, expiry, doc number, formats).
--   3. Create `employee_documents` table for storing employee uploaded personal & compliance files.
--   4. Grant document permissions to HR, Super Admin, and Employee roles.
--   5. Backfill any existing document records without deleting old tables.
--
-- How to run:
--   mysql -u <user> -p cmk_hrms < backend/prisma/migrations/202611031845_employee_documents.sql
-- =============================================================================

-- =============================================================================
-- UP MIGRATION
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Create `document_types` Table
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `document_types` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `name` VARCHAR(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `code` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` TEXT COLLATE utf8mb4_unicode_ci,
  `isMandatory` TINYINT(1) NOT NULL DEFAULT 0,
  `hasExpiryDate` TINYINT(1) NOT NULL DEFAULT 0,
  `hasDocumentNumber` TINYINT(1) NOT NULL DEFAULT 0,
  `allowedFormats` VARCHAR(100) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pdf,jpg,jpeg,png',
  `isActive` TINYINT(1) NOT NULL DEFAULT 1,
  `sortOrder` INT NOT NULL DEFAULT 0,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `document_types_code_key` (`code`),
  KEY `document_types_companyId_idx` (`companyId`),
  KEY `document_types_code_idx` (`code`),
  KEY `document_types_isActive_idx` (`isActive`),
  CONSTRAINT `document_types_companyId_fkey`
    FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 2. Seed Default 16 Document Types
-- -----------------------------------------------------------------------------
INSERT INTO `document_types`
  (`id`, `companyId`, `name`, `code`, `description`, `isMandatory`, `hasExpiryDate`, `hasDocumentNumber`, `allowedFormats`, `isActive`, `sortOrder`, `createdAt`, `updatedAt`)
VALUES
  ('dt-aadhaar', NULL, 'Aadhaar Card', 'aadhaar', 'Government of India 12-digit Unique Identification Aadhaar Card', 1, 0, 1, 'pdf,jpg,jpeg,png', 1, 1, NOW(3), NOW(3)),
  ('dt-pan', NULL, 'PAN Card', 'pan', 'Permanent Account Number Card issued by Income Tax Department', 1, 0, 1, 'pdf,jpg,jpeg,png', 1, 2, NOW(3), NOW(3)),
  ('dt-passport', NULL, 'Passport', 'passport', 'Official Passport booklet with photo, validity, and page stamps', 0, 1, 1, 'pdf,jpg,jpeg,png', 1, 3, NOW(3), NOW(3)),
  ('dt-driving-licence', NULL, 'Driving Licence', 'driving_licence', 'Motor Vehicle Driving Licence issued by Regional Transport Office', 0, 1, 1, 'pdf,jpg,jpeg,png', 1, 4, NOW(3), NOW(3)),
  ('dt-voter-id', NULL, 'Voter ID', 'voter_id', 'Election Commission of India Voter Identity Card (EPIC)', 0, 0, 1, 'pdf,jpg,jpeg,png', 1, 5, NOW(3), NOW(3)),
  ('dt-bank-proof', NULL, 'Bank Passbook / Cancelled Cheque', 'bank_proof', 'Bank Account Passbook front page or cancelled cheque for salary disbursal', 1, 0, 0, 'pdf,jpg,jpeg,png', 1, 6, NOW(3), NOW(3)),
  ('dt-photo', NULL, 'Passport-size Photo', 'photo', 'Recent formal colored passport-size photograph with light background', 1, 0, 0, 'jpg,jpeg,png', 1, 7, NOW(3), NOW(3)),
  ('dt-resume', NULL, 'Resume / Curriculum Vitae', 'resume', 'Latest updated professional resume and CV document', 1, 0, 0, 'pdf,doc,docx', 1, 8, NOW(3), NOW(3)),
  ('dt-education', NULL, 'Education Certificates', 'education_certificates', 'Degree, diploma, graduation, and post-graduation marks sheets or passing certificates', 1, 0, 0, 'pdf,jpg,jpeg,png', 1, 9, NOW(3), NOW(3)),
  ('dt-experience-letter', NULL, 'Experience / Relieving Letter', 'experience_letter', 'Previous employer relieving letter, service certificate, and work experience proofs', 0, 0, 0, 'pdf,doc,docx,jpg,jpeg,png', 1, 10, NOW(3), NOW(3)),
  ('dt-offer-letter', NULL, 'Offer Letter', 'offer_letter', 'Official employment offer letter issued by company', 0, 0, 0, 'pdf,doc,docx', 1, 11, NOW(3), NOW(3)),
  ('dt-appointment-letter', NULL, 'Appointment Letter', 'appointment_letter', 'Formal appointment and onboarding confirmation letter', 0, 0, 0, 'pdf,doc,docx', 1, 12, NOW(3), NOW(3)),
  ('dt-salary-slips', NULL, 'Salary Slips (Previous)', 'salary_slips', 'Last 3 consecutive months salary slips from previous employer', 0, 0, 0, 'pdf,jpg,jpeg,png', 1, 13, NOW(3), NOW(3)),
  ('dt-address-proof', NULL, 'Address Proof', 'address_proof', 'Electricity bill, telephone bill, rent agreement, or registered domicile certificate', 1, 0, 0, 'pdf,jpg,jpeg,png', 1, 14, NOW(3), NOW(3)),
  ('dt-medical-fitness', NULL, 'Medical / Fitness Certificate', 'medical_fitness', 'Physician certified fitness and health assessment certificate', 0, 1, 0, 'pdf,jpg,jpeg,png', 1, 15, NOW(3), NOW(3)),
  ('dt-other', NULL, 'Other Document', 'other', 'Custom statutory compliance or personal supporting document', 0, 0, 0, 'pdf,doc,docx,jpg,jpeg,png', 1, 16, NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE
  `name` = VALUES(`name`),
  `description` = VALUES(`description`),
  `isMandatory` = VALUES(`isMandatory`),
  `hasExpiryDate` = VALUES(`hasExpiryDate`),
  `hasDocumentNumber` = VALUES(`hasDocumentNumber`),
  `allowedFormats` = VALUES(`allowedFormats`),
  `sortOrder` = VALUES(`sortOrder`);

-- -----------------------------------------------------------------------------
-- 3. Create `employee_documents` Table
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `employee_documents` (
  `id` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `documentTypeId` VARCHAR(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `title` VARCHAR(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `documentNumber` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `issueDate` DATE DEFAULT NULL,
  `expiryDate` DATE DEFAULT NULL,
  `fileName` VARCHAR(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `originalName` VARCHAR(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `mimeType` VARCHAR(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `sizeBytes` INT NOT NULL DEFAULT 0,
  `storagePath` TEXT COLLATE utf8mb4_unicode_ci NOT NULL,
  `uploadedById` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `uploadedByRole` VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'EMPLOYEE',
  `status` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `rejectionReason` TEXT COLLATE utf8mb4_unicode_ci,
  `verifiedById` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `verifiedAt` DATETIME(3) DEFAULT NULL,
  `version` INT NOT NULL DEFAULT 1,
  `isDeleted` TINYINT(1) NOT NULL DEFAULT 0,
  `deletedAt` DATETIME(3) DEFAULT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `employee_documents_companyId_idx` (`companyId`),
  KEY `employee_documents_employeeId_idx` (`employeeId`),
  KEY `employee_documents_documentTypeId_idx` (`documentTypeId`),
  KEY `employee_documents_status_idx` (`status`),
  KEY `employee_documents_expiryDate_idx` (`expiryDate`),
  KEY `employee_documents_isDeleted_idx` (`isDeleted`),
  CONSTRAINT `employee_documents_companyId_fkey`
    FOREIGN KEY (`companyId`) REFERENCES `companies` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `employee_documents_employeeId_fkey`
    FOREIGN KEY (`employeeId`) REFERENCES `employees` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `employee_documents_documentTypeId_fkey`
    FOREIGN KEY (`documentTypeId`) REFERENCES `document_types` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `employee_documents_uploadedById_fkey`
    FOREIGN KEY (`uploadedById`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `employee_documents_verifiedById_fkey`
    FOREIGN KEY (`verifiedById`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 4. Backfill any existing rows from `documents` into `employee_documents`
-- -----------------------------------------------------------------------------
INSERT INTO `employee_documents` (
  `id`, `companyId`, `employeeId`, `documentTypeId`, `title`,
  `fileName`, `originalName`, `mimeType`, `sizeBytes`, `storagePath`,
  `uploadedById`, `uploadedByRole`, `status`, `verifiedById`, `verifiedAt`,
  `isDeleted`, `createdAt`, `updatedAt`
)
SELECT
  d.`id`,
  d.`companyId`,
  d.`employeeId`,
  CASE
    WHEN d.`subCategory` = 'aadhar_proof' THEN 'dt-aadhaar'
    WHEN d.`subCategory` = 'pan_proof' THEN 'dt-pan'
    WHEN d.`subCategory` = 'passport' THEN 'dt-passport'
    WHEN d.`subCategory` = 'driving_license' THEN 'dt-driving-licence'
    WHEN d.`subCategory` = 'bank_cheque' THEN 'dt-bank-proof'
    WHEN d.`subCategory` = 'education_certificate' THEN 'dt-education'
    WHEN d.`subCategory` = 'experience_certificate' THEN 'dt-experience-letter'
    WHEN d.`category` = 'offer_letter' THEN 'dt-offer-letter'
    WHEN d.`category` = 'appointment_letter' THEN 'dt-appointment-letter'
    WHEN d.`category` = 'relieving_letter' THEN 'dt-experience-letter'
    ELSE 'dt-other'
  END AS `documentTypeId`,
  d.`title`,
  d.`filePath` AS `fileName`,
  d.`fileName` AS `originalName`,
  d.`fileType` AS `mimeType`,
  d.`fileSize` AS `sizeBytes`,
  CONCAT('private/documents/', d.`filePath`) AS `storagePath`,
  d.`uploadedById`,
  'EMPLOYEE' AS `uploadedByRole`,
  UPPER(COALESCE(d.`verificationStatus`, 'PENDING')) AS `status`,
  NULL AS `verifiedById`,
  d.`verifiedAt`,
  0 AS `isDeleted`,
  d.`createdAt`,
  d.`updatedAt`
FROM `documents` d
WHERE d.`employeeId` IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM `employee_documents` ed WHERE ed.`id` = d.`id`);

-- -----------------------------------------------------------------------------
-- 5. Grant Granular Permissions to Roles
-- -----------------------------------------------------------------------------
UPDATE `roles`
SET `permissions` = JSON_MERGE_PATCH(
  COALESCE(`permissions`, '{}'),
  '{"documents.view": true, "documents.upload": true, "documents.verify": true, "documents.delete": true}'
)
WHERE `name` IN ('super_admin', 'hr_manager');

UPDATE `roles`
SET `permissions` = JSON_MERGE_PATCH(
  COALESCE(`permissions`, '{}'),
  '{"documents.view": true, "documents.upload": true, "documents.delete": true, "documents.verify": false}'
)
WHERE `name` IN ('employee', 'department_manager');

-- =============================================================================
-- DOWN MIGRATION (ROLLBACK)
-- =============================================================================
-- Run only if rollback is specifically required:
-- DROP TABLE IF EXISTS `employee_documents`;
-- DROP TABLE IF EXISTS `document_types`;

