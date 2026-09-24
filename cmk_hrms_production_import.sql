-- ====================================================================================
-- CMK HRMS: Production-Ready Database Import Dump
-- Generated At: 2026-09-23T13:20:45.751Z
-- Environment: Hostinger MySQL / phpMyAdmin / Standalone MySQL 8.0+
-- Workforce: 109 Verified Active Employees + 1 Master Super Administrator (110 Total Accounts)
-- Financials: ₹35,89,501.00 Monthly Gross | ₹4,37,12,388.00 Annual CTC
-- ====================================================================================

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;

-- --------------------------------------------------------
-- Table structure for companies
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `companies` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `slug` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `domain` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `companies_slug_key` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for roles
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `roles` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `displayName` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `permissions` json DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `roles_name_key` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for departments
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `departments` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `code` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `hodName` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `hodDesignation` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `membersCount` int NOT NULL DEFAULT '0',
  `budget` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `departments_companyId_idx` (`companyId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for branches
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `branches` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `code` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `address` text COLLATE utf8mb4_unicode_ci,
  `city` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `state` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `country` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'India',
  `timezone` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Asia/Kolkata',
  `geofenceLat` double DEFAULT NULL,
  `geofenceLng` double DEFAULT NULL,
  `geofenceRadius` int NOT NULL DEFAULT '250',
  `status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `branches_companyId_code_key` (`companyId`,`code`),
  KEY `branches_companyId_idx` (`companyId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for designations
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `designations` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `departmentId` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `title` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `code` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `level` int NOT NULL DEFAULT '1',
  `description` text COLLATE utf8mb4_unicode_ci,
  `status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `designations_companyId_code_key` (`companyId`,`code`),
  KEY `designations_companyId_idx` (`companyId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for working_sites
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `working_sites` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `code` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `type` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'plant',
  `address` text COLLATE utf8mb4_unicode_ci,
  `status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `working_sites_companyId_name_key` (`companyId`,`name`),
  KEY `working_sites_companyId_idx` (`companyId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for users
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `roleId` int NOT NULL,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `avatar` text COLLATE utf8mb4_unicode_ci,
  `status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  `lastLoginAt` datetime(3) DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_email_key` (`email`),
  KEY `users_companyId_idx` (`companyId`),
  KEY `users_roleId_idx` (`roleId`),
  KEY `users_email_idx` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for employees
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `employees` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `userId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeCode` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `departmentId` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `department` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `designationId` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `designation` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `branchId` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `branch` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Head Office',
  `workingSite` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Office',
  `workingSiteId` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `reportingManagerId` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `reportingManagerName` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `joiningDate` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `phone` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `shift` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'General Shift (09:30 AM - 06:30 PM)',
  `shiftId` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `panNumber` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `aadharNumber` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `uanNumber` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `esicNumber` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `drivingLicense` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `passportNumber` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `voterId` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `kycStatus` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pending',
  `kycVerifiedAt` datetime(3) DEFAULT NULL,
  `kycVerifiedBy` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `employees_userId_key` (`userId`),
  UNIQUE KEY `employees_employeeCode_key` (`employeeCode`),
  KEY `employees_companyId_idx` (`companyId`),
  KEY `employees_department_idx` (`department`),
  KEY `employees_status_idx` (`status`),
  KEY `employees_companyId_status_idx` (`companyId`,`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for salary_structures
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `salary_structures` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `ctc` double NOT NULL DEFAULT '0',
  `grossSalary` double NOT NULL DEFAULT '0',
  `basicSalary` double NOT NULL DEFAULT '0',
  `hra` double NOT NULL DEFAULT '0',
  `conveyance` double NOT NULL DEFAULT '0',
  `specialAllowance` double NOT NULL DEFAULT '0',
  `pfApplicable` tinyint(1) NOT NULL DEFAULT '1',
  `pfType` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'amount',
  `pfValue` double NOT NULL DEFAULT '1800',
  `esicApplicable` tinyint(1) NOT NULL DEFAULT '0',
  `ptApplicable` tinyint(1) NOT NULL DEFAULT '1',
  `tdsMonthly` double NOT NULL DEFAULT '0',
  `diwaliBonusApplicable` tinyint(1) NOT NULL DEFAULT '1',
  `diwaliBonusType` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'percentage',
  `diwaliBonusValue` double NOT NULL DEFAULT '8.33',
  `diwaliBonusMonthlyDeduction` double NOT NULL DEFAULT '0',
  `bankName` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `accountNumber` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `ifscCode` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `salary_structures_employeeId_key` (`employeeId`),
  KEY `salary_structures_companyId_idx` (`companyId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for leave_balances
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `leave_balances` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `type` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `allocated` double NOT NULL DEFAULT '0',
  `used` double NOT NULL DEFAULT '0',
  `pending` double NOT NULL DEFAULT '0',
  `remaining` double NOT NULL DEFAULT '0',
  `monthlyAccrual` double NOT NULL DEFAULT '1.5',
  `year` int NOT NULL DEFAULT '2026',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `leave_balances_employeeId_type_year_key` (`employeeId`,`type`,`year`),
  KEY `leave_balances_companyId_idx` (`companyId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for attendances
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `attendances` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `date` date NOT NULL,
  `punchIn` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `punchOut` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `workingHours` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT '0 hrs',
  `status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'present',
  `location` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Head Office',
  `geofenceValid` tinyint(1) NOT NULL DEFAULT '1',
  `regularizationStatus` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'none',
  `regularizationReason` text COLLATE utf8mb4_unicode_ci,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `attendances_employeeId_date_key` (`employeeId`,`date`),
  KEY `attendances_companyId_idx` (`companyId`),
  KEY `attendances_date_idx` (`date`),
  KEY `attendances_status_idx` (`status`),
  KEY `attendances_companyId_date_status_idx` (`companyId`,`date`,`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Table structure for user_preferences
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `user_preferences` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `userId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `themeMode` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'light',
  `accentColor` varchar(7) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '#A3E635',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `user_preferences_userId_key` (`userId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- PURGE PREVIOUS DATA FOR CLEAN RECONCILIATION
-- --------------------------------------------------------
DELETE FROM `user_preferences`;
DELETE FROM `attendances` WHERE `companyId` = 'comp-cmk-01';
DELETE FROM `leave_balances` WHERE `companyId` = 'comp-cmk-01';
DELETE FROM `salary_structures` WHERE `companyId` = 'comp-cmk-01';
DELETE FROM `employees` WHERE `companyId` = 'comp-cmk-01';
DELETE FROM `users` WHERE `companyId` = 'comp-cmk-01';
DELETE FROM `designations` WHERE `companyId` = 'comp-cmk-01';
DELETE FROM `working_sites` WHERE `companyId` = 'comp-cmk-01';
DELETE FROM `branches` WHERE `companyId` = 'comp-cmk-01';
DELETE FROM `departments` WHERE `companyId` = 'comp-cmk-01';

-- --------------------------------------------------------
-- 1. COMPANY DATA
-- --------------------------------------------------------
INSERT INTO `companies` (`id`, `name`, `slug`, `domain`, `status`, `createdAt`, `updatedAt`) VALUES
('comp-cmk-01', 'CMK Enterprise HQ', 'cmk-enterprise', 'cmkindia.com', 'active', NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `name`=VALUES(`name`), `domain`=VALUES(`domain`), `status`=VALUES(`status`);

-- --------------------------------------------------------
-- 2. ROLES DATA
-- --------------------------------------------------------
INSERT INTO `roles` (`id`, `name`, `displayName`, `description`, `permissions`, `createdAt`, `updatedAt`) VALUES
(1, 'super_admin', 'Super Admin', 'Enterprise Director, system administration and full access', NULL, NOW(3), NOW(3)),
(2, 'hr_manager', 'HR Manager', 'People operations, recruitment, and workforce administration', NULL, NOW(3), NOW(3)),
(3, 'department_manager', 'Department Manager', 'Department approvals, team coordination, and operations head', NULL, NOW(3), NOW(3)),
(4, 'employee', 'Employee ESS', 'Self-service employee portal, leaves, and attendance', NULL, NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `displayName`=VALUES(`displayName`), `description`=VALUES(`description`);

-- --------------------------------------------------------
-- 3. DEPARTMENTS DATA (11 Company Departments)
-- --------------------------------------------------------
INSERT INTO `departments` (`id`, `companyId`, `name`, `code`, `hodName`, `hodDesignation`, `membersCount`, `budget`, `status`, `createdAt`, `updatedAt`) VALUES
('dept-prod', 'comp-cmk-01', 'PRODUCTION', 'PROD', 'Malaviya Nitinkumar Vishnubhai', 'OPERATION HEAD', 52, '₹1.80 Cr / Q3', 'active', NOW(3), NOW(3)),
('dept-sales', 'comp-cmk-01', 'SALES_MARKETING', 'SALES', 'Daxini Charmi Bharatbhai', 'MANAGER', 26, '₹95.0 Lakhs / Q3', 'active', NOW(3), NOW(3)),
('dept-disp', 'comp-cmk-01', 'DISPATCH', 'DISPATCH', 'Rathod Aavesh Sazidbhai', 'MANAGER', 9, '₹35.0 Lakhs / Q3', 'active', NOW(3), NOW(3)),
('dept-acc', 'comp-cmk-01', 'ACCOUNT', 'ACCOUNT', 'Raviraj Mandaliya', 'MANAGER', 3, '₹30.0 Lakhs / Q3', 'active', NOW(3), NOW(3)),
('dept-mgmt', 'comp-cmk-01', 'MANAGEMENT', 'MGMT', 'Ghanshyambhai Chovatiya', 'DIRECTOR', 7, '₹60.0 Lakhs / Q3', 'active', NOW(3), NOW(3)),
('dept-qcqa', 'comp-cmk-01', 'QC_QA', 'QCQA', 'Jayeshkumar Premajibhai Chaudhari', 'MANAGER', 3, '₹25.0 Lakhs / Q3', 'active', NOW(3), NOW(3)),
('dept-hr', 'comp-cmk-01', 'HR _ADMIN', 'HRADMIN', 'Riddhi Yogesh Puranik', 'HR EXECUTIVE', 3, '₹22.0 Lakhs / Q3', 'active', NOW(3), NOW(3)),
('dept-purch', 'comp-cmk-01', 'PURCHASE', 'PURCH', 'Deshani Nikunj Ashokbhai', 'MANAGER', 2, '₹40.0 Lakhs / Q3', 'active', NOW(3), NOW(3)),
('dept-store', 'comp-cmk-01', 'STORE', 'STORE', 'Babariya Vipul Babubhai', 'MANAGER', 2, '₹18.0 Lakhs / Q3', 'active', NOW(3), NOW(3)),
('dept-npd', 'comp-cmk-01', 'NPD', 'NPD', 'Haresh Viradiya', 'MANAGER', 1, '₹15.0 Lakhs / Q3', 'active', NOW(3), NOW(3)),
('dept-it', 'comp-cmk-01', 'IT', 'IT', 'IT Systems Admin', 'IT EXECUTIVE', 1, '₹12.0 Lakhs / Q3', 'active', NOW(3), NOW(3));

-- --------------------------------------------------------
-- 4. BRANCHES DATA (6 Branch Hubs)
-- --------------------------------------------------------
INSERT INTO `branches` (`id`, `companyId`, `code`, `name`, `address`, `city`, `state`, `country`, `timezone`, `geofenceLat`, `geofenceLng`, `geofenceRadius`, `status`, `createdAt`, `updatedAt`) VALUES
('branch-ho', 'comp-cmk-01', 'HQ-RAJ', 'Head Office', NULL, 'Rajkot', 'Gujarat', 'India', 'Asia/Kolkata', NULL, NULL, 250, 'active', NOW(3), NOW(3)),
('branch-ind', 'comp-cmk-01', 'BR-IND', 'Indore', NULL, 'Indore', 'Madhya Pradesh', 'India', 'Asia/Kolkata', NULL, NULL, 250, 'active', NOW(3), NOW(3)),
('branch-jai', 'comp-cmk-01', 'BR-JAI', 'Jaipur', NULL, 'Jaipur', 'Rajasthan', 'India', 'Asia/Kolkata', NULL, NULL, 250, 'active', NOW(3), NOW(3)),
('branch-pun', 'comp-cmk-01', 'BR-PUN', 'Pune', NULL, 'Pune', 'Maharashtra', 'India', 'Asia/Kolkata', NULL, NULL, 250, 'active', NOW(3), NOW(3)),
('branch-blr', 'comp-cmk-01', 'BR-BLR', 'Bangaluru', NULL, 'Bangaluru', 'Karnataka', 'India', 'Asia/Kolkata', NULL, NULL, 250, 'active', NOW(3), NOW(3)),
('branch-far', 'comp-cmk-01', 'BR-FAR', 'Faridabad', NULL, 'Faridabad', 'Haryana', 'India', 'Asia/Kolkata', NULL, NULL, 250, 'active', NOW(3), NOW(3));

-- --------------------------------------------------------
-- 5. DESIGNATIONS DATA (20 Key Roles)
-- --------------------------------------------------------
INSERT INTO `designations` (`id`, `companyId`, `departmentId`, `title`, `code`, `level`, `description`, `status`, `createdAt`, `updatedAt`) VALUES
('des-om', 'comp-cmk-01', NULL, 'OPERATION HEAD', 'OPHEAD', 5, NULL, 'active', NOW(3), NOW(3)),
('des-mgr', 'comp-cmk-01', NULL, 'MANAGER', 'MGR', 4, NULL, 'active', NOW(3), NOW(3)),
('des-am', 'comp-cmk-01', NULL, 'Assistant Manager', 'AM', 3, NULL, 'active', NOW(3), NOW(3)),
('des-pm', 'comp-cmk-01', NULL, 'Project Manager', 'PM', 4, NULL, 'active', NOW(3), NOW(3)),
('des-dir', 'comp-cmk-01', NULL, 'DIRECTOR', 'DIR', 6, NULL, 'active', NOW(3), NOW(3)),
('des-ceo', 'comp-cmk-01', NULL, 'CEO', 'CEO', 6, NULL, 'active', NOW(3), NOW(3)),
('des-ea', 'comp-cmk-01', NULL, 'EA', 'EA', 2, NULL, 'active', NOW(3), NOW(3)),
('des-se', 'comp-cmk-01', NULL, 'SR EXECUTIVE', 'SREXEC', 3, NULL, 'active', NOW(3), NOW(3)),
('des-ex', 'comp-cmk-01', NULL, 'EXECUTIVE', 'EXEC', 2, NULL, 'active', NOW(3), NOW(3)),
('des-oe', 'comp-cmk-01', NULL, 'OFFICE EXECUTIVE', 'OFFEXEC', 2, NULL, 'active', NOW(3), NOW(3)),
('des-ee', 'comp-cmk-01', NULL, 'Executive Export', 'EXEXP', 2, NULL, 'active', NOW(3), NOW(3)),
('des-gde', 'comp-cmk-01', NULL, 'GRAPHIC DESIGN EXECUTIVE', 'GDEXEC', 2, NULL, 'active', NOW(3), NOW(3)),
('des-sc', 'comp-cmk-01', NULL, 'SALES COORDINAOR', 'SALESCOORD', 2, NULL, 'active', NOW(3), NOW(3)),
('des-bdm', 'comp-cmk-01', NULL, 'BDM', 'BDM', 3, NULL, 'active', NOW(3), NOW(3)),
('des-bde', 'comp-cmk-01', NULL, 'BDE', 'BDE', 2, NULL, 'active', NOW(3), NOW(3)),
('des-sbde', 'comp-cmk-01', NULL, 'Senior BDE', 'SRBDE', 3, NULL, 'active', NOW(3), NOW(3)),
('des-sup', 'comp-cmk-01', NULL, 'SUPERVISOR', 'SUP', 2, NULL, 'active', NOW(3), NOW(3)),
('des-tech', 'comp-cmk-01', NULL, 'TECHNICIAN', 'TECH', 1, NULL, 'active', NOW(3), NOW(3)),
('des-weld', 'comp-cmk-01', NULL, 'WELDER', 'WELD', 1, NULL, 'active', NOW(3), NOW(3)),
('des-help', 'comp-cmk-01', NULL, 'HELPER', 'HELP', 1, NULL, 'active', NOW(3), NOW(3));

-- --------------------------------------------------------
-- 6. WORKING SITES DATA
-- --------------------------------------------------------
INSERT INTO `working_sites` (`id`, `companyId`, `name`, `code`, `type`, `address`, `status`, `createdAt`, `updatedAt`) VALUES
('ws-office', 'comp-cmk-01', 'Office', 'OFFICE', 'office', NULL, 'active', NOW(3), NOW(3)),
('ws-plant', 'comp-cmk-01', 'Plant', 'PLANT', 'plant', NULL, 'active', NOW(3), NOW(3));

-- --------------------------------------------------------
-- 7. USERS DATA (1 Master Super Admin + 109 Personnel Accounts)
-- --------------------------------------------------------
INSERT INTO `users` (`id`, `companyId`, `roleId`, `name`, `email`, `password`, `phone`, `avatar`, `status`, `lastLoginAt`, `createdAt`, `updatedAt`) VALUES
('usr-admin-master', 'comp-cmk-01', 1, 'Ghanshyambhai Chovatiya', 'admin@cmkindia.com', '$2a$10$Z/KdrGCxkqhrvtamEG7CdOHN7uAT.PvP9bSRX2RLZkC0SeAwd/40u', '+91 98765 43210', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80', 'active', NOW(3), NOW(3), NOW(3)),
('usr-cmk-2', 'comp-cmk-01', 3, 'Malaviya Nitinkumar Vishnubhai', 'nitinmalaviya3303@gmail.com', '$2a$10$K8Whp8IVFCo9los8y2HmWu03ZGyRG/1u7QFXm4VTgqSX9Qh9Nt4K.', '8758290396', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-3', 'comp-cmk-01', 4, 'Chovatiya Vipulbhai Gordhanbhai', 'emp3@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '909922718', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-4', 'comp-cmk-01', 3, 'Pipalava Achyut Jivrajbhai', 'ajpiplava@gmail.com', '$2a$10$K8Whp8IVFCo9los8y2HmWu03ZGyRG/1u7QFXm4VTgqSX9Qh9Nt4K.', '7600252663', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-8', 'comp-cmk-01', 3, 'Deshani Nikunj Ashokbhai', 'nikunjdesani24@gmail.com', '$2a$10$K8Whp8IVFCo9los8y2HmWu03ZGyRG/1u7QFXm4VTgqSX9Qh9Nt4K.', '8849340002', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-9', 'comp-cmk-01', 4, 'Mahesh Dhirubhai Shiyal', 'shiyalmahesh1992@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '8466480280', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-12', 'comp-cmk-01', 4, 'Ronak Rajeshbhai Chavda', 'chavadaronak51446@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9328556598', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-14', 'comp-cmk-01', 3, 'Babariya Vipul Babubhai', 'vipool.babariya@gmail.com', '$2a$10$K8Whp8IVFCo9los8y2HmWu03ZGyRG/1u7QFXm4VTgqSX9Qh9Nt4K.', '9737093751', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-15', 'comp-cmk-01', 4, 'Khuman Bhargav mansukhbhai', 'bhargavkhuman97@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '7990461509', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-16', 'comp-cmk-01', 3, 'Jayeshkumar Premajibhai Chaudhari', 'jpchaudhari2014@gmail.com', '$2a$10$K8Whp8IVFCo9los8y2HmWu03ZGyRG/1u7QFXm4VTgqSX9Qh9Nt4K.', '9687632901', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-17', 'comp-cmk-01', 4, 'Kadvani Sureshbhai Khodabhai', 'emp17@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9624224181', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-18', 'comp-cmk-01', 4, 'Kadvani Sureshbhai AKA harshad', 'emp18@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9978412083', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-19', 'comp-cmk-01', 4, 'Surani Pankajbhai Baghjibhai', 'emp19@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9106187140', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-21', 'comp-cmk-01', 4, 'Jentibhai Ukabhai Dafda', 'emp21@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '8200887738', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-22', 'comp-cmk-01', 4, 'Chavda Dhanjibhai Manjibhai', 'emp22@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '8141870015', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-31', 'comp-cmk-01', 4, 'Tulshi Mahto', 'emp31@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '6355901141', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-33', 'comp-cmk-01', 4, 'Sarvaiya Lakhabhai manjibhai', 'emp33@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9537549296', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-35', 'comp-cmk-01', 4, 'Sarvaiya Rameshbhai Tapubhai', 'emp35@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9904717242', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-37', 'comp-cmk-01', 4, 'Sarvaiya Jyotshnaben Manjibhai', 'emp37@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9537549296', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-38', 'comp-cmk-01', 4, 'Surani Chetnaben Pankajbhai', 'emp38@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9106187140', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-40', 'comp-cmk-01', 4, 'Ratadiya Bhanuben Shaileshbhai', 'emp40@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '7862915519', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-41', 'comp-cmk-01', 4, 'Sagathiya rekhaben chhaganbhai', 'emp41@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9913207187', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-46', 'comp-cmk-01', 4, 'Bharadiya Anuben Keshubhai', 'emp46@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9974295025', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-47', 'comp-cmk-01', 4, 'Bharadiya Pujaben Dineshbhai', 'emp47@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '6354384428', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-49', 'comp-cmk-01', 4, 'Trivedi Minaben Kalpeshbhai', 'emp49@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9913594338', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-57', 'comp-cmk-01', 4, 'Zarda Jitendrabhai Lakhmanbhai', 'emp57@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9510941169', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-70', 'comp-cmk-01', 4, 'Surani Santosh laljibhai', 'emp70@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '6354391355', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-71', 'comp-cmk-01', 3, 'Rathod Aavesh Sazidbhai', 'aveshrathod575@gmail.com', '$2a$10$K8Whp8IVFCo9los8y2HmWu03ZGyRG/1u7QFXm4VTgqSX9Qh9Nt4K.', '8160688878', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-74', 'comp-cmk-01', 4, 'Bharadiya Keshubhai Nanjibhai', 'emp74@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9974295025', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-75', 'comp-cmk-01', 4, 'Bharadiya Dinesh Nanji bhai', 'emp75@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '6354384428', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-76', 'comp-cmk-01', 4, 'Surani Ritaben Vipul bhai', 'emp76@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '6354492616', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-86', 'comp-cmk-01', 3, 'Haresh Viradiya', 'hareshviradiya4@gmail.com', '$2a$10$K8Whp8IVFCo9los8y2HmWu03ZGyRG/1u7QFXm4VTgqSX9Qh9Nt4K.', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-94', 'comp-cmk-01', 4, 'Jadav Vipul', 'emp94@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9265324393', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-100', 'comp-cmk-01', 4, 'Rathod Bhanuben Maljibhai', 'emp100@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '8160580291', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-111', 'comp-cmk-01', 1, 'Ghanshyambhai Chovatiya', 'emp111@cmkindia.com', '$2a$10$Z/KdrGCxkqhrvtamEG7CdOHN7uAT.PvP9bSRX2RLZkC0SeAwd/40u', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-112', 'comp-cmk-01', 3, 'Chetanbhai Kothiya', 'emp112@cmkindia.com', '$2a$10$K8Whp8IVFCo9los8y2HmWu03ZGyRG/1u7QFXm4VTgqSX9Qh9Nt4K.', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-117', 'comp-cmk-01', 4, 'Makwana Shobhana ben Jayesh bhai', 'emp117@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9327364236', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-120', 'comp-cmk-01', 4, 'Jadav Mahesh Jentilal', 'emp120@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-134', 'comp-cmk-01', 4, 'Surani Chhaganbhai Damjibhai', 'emp134@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9099436635', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-136', 'comp-cmk-01', 4, 'Kathiriya Bhavin Mansukhbhai', 'bhavinkathiriya6@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '6353034278', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-138', 'comp-cmk-01', 4, 'Bareya Jayantibhai Chanabhai', 'emp138@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '8990987862', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-145', 'comp-cmk-01', 4, 'Nikunj Gamara', 'emp145@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1001', 'comp-cmk-01', 3, 'Maru Rahul Nanjibhai', 'rahulmaru193@gmail.com', '$2a$10$K8Whp8IVFCo9los8y2HmWu03ZGyRG/1u7QFXm4VTgqSX9Qh9Nt4K.', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1002', 'comp-cmk-01', 3, 'Daxini Charmi Bharatbhai', 'charmidaxini239@gmail.com', '$2a$10$K8Whp8IVFCo9los8y2HmWu03ZGyRG/1u7QFXm4VTgqSX9Qh9Nt4K.', '7016444842', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1003', 'comp-cmk-01', 4, 'Malani Hezal Hiteshbhai', 'hezalmalani1812@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '7621070907', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1004', 'comp-cmk-01', 4, 'Bhakti Prafulbhai Tank', 'bhaktitank1@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '7202033767', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1016', 'comp-cmk-01', 4, 'Gajera Manali Pravinbhai', 'manali.gajera25@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '8849425999', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1024', 'comp-cmk-01', 4, 'Gadhetharia Urvishaben Ramnikbhai', 'urvipatel44443@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '7405213703', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1044', 'comp-cmk-01', 4, 'Jekhaliya Milan Dineshbhai', 'milanthakor63838@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '8160234273', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1045', 'comp-cmk-01', 2, 'Riddhi Yogesh Puranik', 'career@cmkindia.com', '$2a$10$vwCXGVZF3cNoNAioegjmoOWhRbl6iAsLKVAp1RUp6uWBZ8Dd7QEXu', '7016204847', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1046', 'comp-cmk-01', 4, 'Kalasariya Tejas Dulabhai', 'kalsariyatejas6982@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '6353988803', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1101', 'comp-cmk-01', 2, 'Sonalben Rahulbhai Maru', 'emp1101@cmkindia.com', '$2a$10$vwCXGVZF3cNoNAioegjmoOWhRbl6iAsLKVAp1RUp6uWBZ8Dd7QEXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1401', 'comp-cmk-01', 4, 'Hariom', 'emp1401@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1402', 'comp-cmk-01', 4, 'Raghubir Chaudhary', 'emp1402@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1403', 'comp-cmk-01', 4, 'Jignaben Dudhraijya', 'emp1403@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1404', 'comp-cmk-01', 4, 'Sahil Dudhraijya', 'emp1404@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1405', 'comp-cmk-01', 4, 'Lallan', 'emp1405@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1412', 'comp-cmk-01', 4, 'Anand Kumar', 'anandyadav02122@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9889290736', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1414', 'comp-cmk-01', 4, 'Yashrajsinh Zala', 'ynzala1029@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9601091029', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1416', 'comp-cmk-01', 4, 'Sanjay Surani', 'emp1416@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1417', 'comp-cmk-01', 4, 'Vijay Makwana', 'emp1417@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1418', 'comp-cmk-01', 4, 'Mahabir Chaudhari', 'emp1418@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1419', 'comp-cmk-01', 4, 'Bablu Kumar', 'emp1419@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1420', 'comp-cmk-01', 4, 'Meet Gohel', 'gohelmeet475@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '7990669395', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1423', 'comp-cmk-01', 4, 'Jay Dhamecha', 'jaydhamechaj@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9925613455', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1424', 'comp-cmk-01', 4, 'Saurabh Keshari', 'saurabhcacz@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '7488016798', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1425', 'comp-cmk-01', 4, 'Lalmohar Bin', 'emp1425@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1426', 'comp-cmk-01', 4, 'Banti Kumar', 'emp1426@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1427', 'comp-cmk-01', 4, 'Jatin Dharajiya', 'emp1427@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1428', 'comp-cmk-01', 4, 'Prakash Solanki', 'emp1428@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1429', 'comp-cmk-01', 4, 'Sureshbhai Sarvaiya', 'emp1429@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1430', 'comp-cmk-01', 4, 'Tara Rathod', 'emp1430@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1431', 'comp-cmk-01', 4, 'Laxmiben Rathod', 'emp1431@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1432', 'comp-cmk-01', 4, 'Kyamuddin Ansari', 'emp1432@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1433', 'comp-cmk-01', 4, 'Brajesh Chioudhary', 'emp1433@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1514', 'comp-cmk-01', 4, 'vikas surani', 'emp1514@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1515', 'comp-cmk-01', 4, 'munna kumar', 'emp1515@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-1517', 'comp-cmk-01', 4, 'Ramanand', 'emp1517@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-2001', 'comp-cmk-01', 4, 'Aasutosh Barve', 'barveaashu@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9926929891', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-2002', 'comp-cmk-01', 4, 'Niraj Yadav', 'ny21734@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '7804085840', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-2004', 'comp-cmk-01', 4, 'Adesara Hiteshbhai Dineshbhai', 'hiteshadeshra435@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9624740147', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-2007', 'comp-cmk-01', 4, 'Chaudhary Amit Teluram', 'amitchaudhary232636@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '8160232636', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-2009', 'comp-cmk-01', 4, 'Dipendra Singh Jadon', 'dipen.sinjadon@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9887844470', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-2010', 'comp-cmk-01', 4, 'Maheta Yash Bharatbhai', 'eacmkindia123@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '7990288218', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-2012', 'comp-cmk-01', 4, 'Hitesh Suresh Bandale', 'bendalehitesh88@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '9136173289', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-2013', 'comp-cmk-01', 4, 'Atendra SIngh Jadon', 'atendrajadon554@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '7828699215', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-2015', 'comp-cmk-01', 4, 'G shrinath', 'sribalaji3136@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '6363319453', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-2026', 'comp-cmk-01', 4, 'Shankit Kumar', 'emp2026@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-10003', 'comp-cmk-01', 3, 'Dheeraj Kashyap', 'dhreerajcmkindia@gmail.com', '$2a$10$K8Whp8IVFCo9los8y2HmWu03ZGyRG/1u7QFXm4VTgqSX9Qh9Nt4K.', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-10004', 'comp-cmk-01', 3, 'Aakash Sabhavath', 'aakash.sabhavath@cmkindia.com', '$2a$10$K8Whp8IVFCo9los8y2HmWu03ZGyRG/1u7QFXm4VTgqSX9Qh9Nt4K.', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-10006', 'comp-cmk-01', 4, 'Kiran H', 'kiranrocky41@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-10007', 'comp-cmk-01', 4, 'Surbhi Gondaliya', 'surbhigondaliya2410@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '7486094673', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-10008', 'comp-cmk-01', 4, 'Raj Meravda', 'emp10008@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-10009', 'comp-cmk-01', 4, 'Nilesh Vadhvana', 'vadhvananilesh78@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-10010', 'comp-cmk-01', 4, 'Bijal Chauhan', 'bijalchohan310@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-10011', 'comp-cmk-01', 4, 'Meet Vank', 'meetvank50@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '7600855929', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-10013', 'comp-cmk-01', 4, 'Vasu Parsaniya', 'vasuparsaniya22@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-10014', 'comp-cmk-01', 4, 'Bhautik Gondaliya', 'gondaliyabhautik069@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-10016', 'comp-cmk-01', 4, 'Jainish Khandhar', 'jainishkhandhar01@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '6351409406', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-10017', 'comp-cmk-01', 4, 'Dharam Maheta', 'mehtadharam4@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '8485968471', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-10018', 'comp-cmk-01', 4, 'Devesh Shingala', 'deveshsingala123@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '8000550244', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-10020', 'comp-cmk-01', 4, 'Shankar Gaikwad', 'yash3848@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-10021', 'comp-cmk-01', 4, 'Mansi Makadiya', 'mansimakadiya88@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-10022', 'comp-cmk-01', 3, 'Yogesh Sangani', 'emp10022@cmkindia.com', '$2a$10$K8Whp8IVFCo9los8y2HmWu03ZGyRG/1u7QFXm4VTgqSX9Qh9Nt4K.', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-10023', 'comp-cmk-01', 4, 'Janki Joshi', 'meshiyajanki7@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-10024', 'comp-cmk-01', 4, 'Varun Dave', 'varunhdave@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-10025', 'comp-cmk-01', 4, 'Karan Kateliya', 'karankateliya53@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-10026', 'comp-cmk-01', 2, 'Jagadish Bhaliya', 'itsmeakshay07@gmail.com', '$2a$10$vwCXGVZF3cNoNAioegjmoOWhRbl6iAsLKVAp1RUp6uWBZ8Dd7QEXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-10027', 'comp-cmk-01', 4, 'Sawan Kamdar', 'savsan00@gmail.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3)),
('usr-cmk-10028', 'comp-cmk-01', 4, 'Pritam Sharma', 'emp10028@cmkindia.com', '$2a$10$7t.hThGNrBA/zK2BXQiU/ujMPfjPtjWCgLUTUty5TTiwyfhev6oXu', '+91 98765 43210', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', 'active', NULL, NOW(3), NOW(3));

-- --------------------------------------------------------
-- 8. EMPLOYEES DATA (1 Master Administrator + 109 Personnel Records)
-- --------------------------------------------------------
INSERT INTO `employees` (`id`, `companyId`, `userId`, `employeeCode`, `departmentId`, `department`, `designationId`, `designation`, `branchId`, `branch`, `workingSite`, `workingSiteId`, `reportingManagerId`, `reportingManagerName`, `joiningDate`, `phone`, `shift`, `status`, `createdAt`, `updatedAt`) VALUES
('emp-admin-master', 'comp-cmk-01', 'usr-admin-master', 'DIR-111', 'dept-mgmt', 'MANAGEMENT', 'des-dir', 'Director & Super Administrator', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Board of Directors', '2019-01-01 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-2', 'comp-cmk-01', 'usr-cmk-2', '2', 'dept-prod', 'PRODUCTION', 'des-om', 'OPERATION HEAD', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2014-06-08 00:00:00.000', '8758290396', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-3', 'comp-cmk-01', 'usr-cmk-3', '3', 'dept-prod', 'PRODUCTION', 'des-sup', 'SUPERVISOR', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2018-03-18 00:00:00.000', '909922718', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-4', 'comp-cmk-01', 'usr-cmk-4', '4', 'dept-prod', 'PRODUCTION', 'des-mgr', 'MANAGER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2022-01-21 00:00:00.000', '7600252663', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-8', 'comp-cmk-01', 'usr-cmk-8', '8', 'dept-purch', 'PURCHASE', 'des-mgr', 'MANAGER', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Deshani Nikunj Ashokbhai', '2021-11-30 00:00:00.000', '8849340002', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-9', 'comp-cmk-01', 'usr-cmk-9', '9', 'dept-disp', 'DISPATCH', 'des-ex', 'EXECUTIVE', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Rathod Aavesh Sazidbhai', '2022-01-03 00:00:00.000', '8466480280', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-12', 'comp-cmk-01', 'usr-cmk-12', '12', 'dept-acc', 'ACCOUNT', 'des-se', 'SR EXECUTIVE', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Raviraj Mandaliya', '2022-11-22 00:00:00.000', '9328556598', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-14', 'comp-cmk-01', 'usr-cmk-14', '14', 'dept-store', 'STORE', 'des-mgr', 'MANAGER', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Babariya Vipul Babubhai', '2024-04-30 00:00:00.000', '9737093751', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-15', 'comp-cmk-01', 'usr-cmk-15', '15', 'dept-store', 'STORE', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Babariya Vipul Babubhai', '2024-05-20 00:00:00.000', '7990461509', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-16', 'comp-cmk-01', 'usr-cmk-16', '16', 'dept-qcqa', 'QC_QA', 'des-mgr', 'MANAGER', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Jayeshkumar Premajibhai Chaudhari', '2023-01-15 00:00:00.000', '9687632901', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-17', 'comp-cmk-01', 'usr-cmk-17', '17', 'dept-prod', 'PRODUCTION', 'des-tech', 'TECHNICIAN', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2018-03-17 00:00:00.000', '9624224181', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-18', 'comp-cmk-01', 'usr-cmk-18', '18', 'dept-prod', 'PRODUCTION', 'des-tech', 'TECHNICIAN', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2018-03-17 00:00:00.000', '9978412083', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-19', 'comp-cmk-01', 'usr-cmk-19', '19', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2021-01-24 00:00:00.000', '9106187140', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-21', 'comp-cmk-01', 'usr-cmk-21', '21', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2022-05-18 00:00:00.000', '8200887738', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-22', 'comp-cmk-01', 'usr-cmk-22', '22', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2023-10-12 00:00:00.000', '8141870015', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-31', 'comp-cmk-01', 'usr-cmk-31', '31', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2024-02-03 00:00:00.000', '6355901141', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-33', 'comp-cmk-01', 'usr-cmk-33', '33', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2024-08-09 00:00:00.000', '9537549296', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-35', 'comp-cmk-01', 'usr-cmk-35', '35', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2024-09-11 00:00:00.000', '9904717242', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-37', 'comp-cmk-01', 'usr-cmk-37', '37', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2020-09-30 00:00:00.000', '9537549296', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-38', 'comp-cmk-01', 'usr-cmk-38', '38', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2020-08-09 00:00:00.000', '9106187140', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-40', 'comp-cmk-01', 'usr-cmk-40', '40', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2023-02-22 00:00:00.000', '7862915519', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-41', 'comp-cmk-01', 'usr-cmk-41', '41', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2023-04-20 00:00:00.000', '9913207187', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-46', 'comp-cmk-01', 'usr-cmk-46', '46', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2024-04-21 00:00:00.000', '9974295025', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-47', 'comp-cmk-01', 'usr-cmk-47', '47', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2024-04-21 00:00:00.000', '6354384428', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-49', 'comp-cmk-01', 'usr-cmk-49', '49', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2024-07-12 00:00:00.000', '9913594338', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-57', 'comp-cmk-01', 'usr-cmk-57', '57', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2024-09-20 00:00:00.000', '9510941169', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-70', 'comp-cmk-01', 'usr-cmk-70', '70', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2024-11-20 00:00:00.000', '6354391355', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-71', 'comp-cmk-01', 'usr-cmk-71', '71', 'dept-disp', 'DISPATCH', 'des-mgr', 'MANAGER', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Rathod Aavesh Sazidbhai', '2024-11-30 00:00:00.000', '8160688878', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-74', 'comp-cmk-01', 'usr-cmk-74', '74', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2025-01-08 00:00:00.000', '9974295025', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-75', 'comp-cmk-01', 'usr-cmk-75', '75', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2025-01-08 00:00:00.000', '6354384428', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-76', 'comp-cmk-01', 'usr-cmk-76', '76', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2025-01-09 00:00:00.000', '6354492616', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-86', 'comp-cmk-01', 'usr-cmk-86', '86', 'dept-npd', 'NPD', 'des-mgr', 'MANAGER', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Haresh Viradiya', '2025-03-31 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-94', 'comp-cmk-01', 'usr-cmk-94', '94', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2025-05-08 00:00:00.000', '9265324393', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-100', 'comp-cmk-01', 'usr-cmk-100', '100', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2025-06-02 00:00:00.000', '8160580291', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-111', 'comp-cmk-01', 'usr-cmk-111', '111', 'dept-mgmt', 'MANAGEMENT', 'des-dir', 'DIRECTOR', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Ghanshyambhai Chovatiya', '2018-12-31 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-112', 'comp-cmk-01', 'usr-cmk-112', '112', 'dept-mgmt', 'MANAGEMENT', 'des-dir', 'DIRECTOR', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Ghanshyambhai Chovatiya', '2018-12-31 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-117', 'comp-cmk-01', 'usr-cmk-117', '117', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2025-07-31 00:00:00.000', '9327364236', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-120', 'comp-cmk-01', 'usr-cmk-120', '120', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2025-08-28 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-134', 'comp-cmk-01', 'usr-cmk-134', '134', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2025-11-09 00:00:00.000', '9099436635', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-136', 'comp-cmk-01', 'usr-cmk-136', '136', 'dept-qcqa', 'QC_QA', 'des-ex', 'EXECUTIVE', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Jayeshkumar Premajibhai Chaudhari', '2025-11-16 00:00:00.000', '6353034278', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-138', 'comp-cmk-01', 'usr-cmk-138', '138', 'dept-prod', 'PRODUCTION', 'des-tech', 'TECHNICIAN', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2025-12-17 00:00:00.000', '8990987862', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-145', 'comp-cmk-01', 'usr-cmk-145', '145', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-05-31 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1001', 'comp-cmk-01', 'usr-cmk-1001', '1001', 'dept-mgmt', 'MANAGEMENT', 'des-ceo', 'CEO', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Ghanshyambhai Chovatiya', '2019-08-27 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1002', 'comp-cmk-01', 'usr-cmk-1002', '1002', 'dept-sales', 'SALES_MARKETING', 'des-mgr', 'MANAGER', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2019-11-17 00:00:00.000', '7016444842', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1003', 'comp-cmk-01', 'usr-cmk-1003', '1003', 'dept-sales', 'SALES_MARKETING', 'des-bdm', 'BDM', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2021-05-31 00:00:00.000', '7621070907', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1004', 'comp-cmk-01', 'usr-cmk-1004', '1004', 'dept-sales', 'SALES_MARKETING', 'des-bde', 'BDE', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2022-05-19 00:00:00.000', '7202033767', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1016', 'comp-cmk-01', 'usr-cmk-1016', '1016', 'dept-sales', 'SALES_MARKETING', 'des-gde', 'GRAPHIC DESIGN EXECUTIVE', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2023-07-03 00:00:00.000', '8849425999', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1024', 'comp-cmk-01', 'usr-cmk-1024', '1024', 'dept-mgmt', 'MANAGEMENT', 'des-ea', 'EA', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Ghanshyambhai Chovatiya', '2023-12-13 00:00:00.000', '7405213703', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1044', 'comp-cmk-01', 'usr-cmk-1044', '1044', 'dept-sales', 'SALES_MARKETING', 'des-bde', 'BDE', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2025-01-03 00:00:00.000', '8160234273', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1045', 'comp-cmk-01', 'usr-cmk-1045', '1045', 'dept-hr', 'HR _ADMIN', 'des-ex', 'EXECUTIVE', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Riddhi Yogesh Puranik', '2025-02-16 00:00:00.000', '7016204847', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1046', 'comp-cmk-01', 'usr-cmk-1046', '1046', 'dept-sales', 'SALES_MARKETING', 'des-sc', 'SALES COORDINAOR', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2025-01-31 00:00:00.000', '6353988803', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1101', 'comp-cmk-01', 'usr-cmk-1101', '1101', 'dept-hr', 'HR _ADMIN', 'des-se', 'SR EXECUTIVE', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Riddhi Yogesh Puranik', '2025-06-30 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1401', 'comp-cmk-01', 'usr-cmk-1401', '1401', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-01-31 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1402', 'comp-cmk-01', 'usr-cmk-1402', '1402', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-01-31 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1403', 'comp-cmk-01', 'usr-cmk-1403', '1403', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-01-31 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1404', 'comp-cmk-01', 'usr-cmk-1404', '1404', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-01-31 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1405', 'comp-cmk-01', 'usr-cmk-1405', '1405', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-01-31 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1412', 'comp-cmk-01', 'usr-cmk-1412', '1412', 'dept-disp', 'DISPATCH', 'des-ex', 'EXECUTIVE', 'branch-pun', 'Pune', 'Office', 'ws-office', NULL, 'Rathod Aavesh Sazidbhai', '2026-02-19 00:00:00.000', '9889290736', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1414', 'comp-cmk-01', 'usr-cmk-1414', '1414', 'dept-acc', 'ACCOUNT', 'des-ex', 'EXECUTIVE', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Raviraj Mandaliya', '2026-02-22 00:00:00.000', '9601091029', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1416', 'comp-cmk-01', 'usr-cmk-1416', '1416', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-02-19 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1417', 'comp-cmk-01', 'usr-cmk-1417', '1417', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-06-30 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1418', 'comp-cmk-01', 'usr-cmk-1418', '1418', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-06-30 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1419', 'comp-cmk-01', 'usr-cmk-1419', '1419', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-06-30 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1420', 'comp-cmk-01', 'usr-cmk-1420', '1420', 'dept-sales', 'SALES_MARKETING', 'des-sc', 'SALES COORDINAOR', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2026-03-08 00:00:00.000', '7990669395', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1423', 'comp-cmk-01', 'usr-cmk-1423', '1423', 'dept-sales', 'SALES_MARKETING', 'des-ee', 'Executive Export', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2026-03-20 00:00:00.000', '9925613455', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1424', 'comp-cmk-01', 'usr-cmk-1424', '1424', 'dept-sales', 'SALES_MARKETING', 'des-bde', 'BDE', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2026-03-31 00:00:00.000', '7488016798', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1425', 'comp-cmk-01', 'usr-cmk-1425', '1425', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-06-30 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1426', 'comp-cmk-01', 'usr-cmk-1426', '1426', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-06-30 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1427', 'comp-cmk-01', 'usr-cmk-1427', '1427', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-06-30 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1428', 'comp-cmk-01', 'usr-cmk-1428', '1428', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-07-29 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1429', 'comp-cmk-01', 'usr-cmk-1429', '1429', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-06-30 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1430', 'comp-cmk-01', 'usr-cmk-1430', '1430', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-07-31 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1431', 'comp-cmk-01', 'usr-cmk-1431', '1431', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-07-31 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1432', 'comp-cmk-01', 'usr-cmk-1432', '1432', 'dept-prod', 'PRODUCTION', 'des-weld', 'WELDER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-07-31 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1433', 'comp-cmk-01', 'usr-cmk-1433', '1433', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-08-19 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1514', 'comp-cmk-01', 'usr-cmk-1514', '1514', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-03-31 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1515', 'comp-cmk-01', 'usr-cmk-1515', '1515', 'dept-prod', 'PRODUCTION', 'des-weld', 'WELDER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-04-30 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-1517', 'comp-cmk-01', 'usr-cmk-1517', '1517', 'dept-prod', 'PRODUCTION', 'des-help', 'HELPER', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-04-30 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-2001', 'comp-cmk-01', 'usr-cmk-2001', '2001', 'dept-sales', 'SALES_MARKETING', 'des-bdm', 'BDM', 'branch-ind', 'Indore', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2023-09-20 00:00:00.000', '9926929891', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-2002', 'comp-cmk-01', 'usr-cmk-2002', '2002', 'dept-disp', 'DISPATCH', 'des-oe', 'OFFICE EXECUTIVE', 'branch-ind', 'Indore', 'Office', 'ws-office', NULL, 'Rathod Aavesh Sazidbhai', '2024-05-06 00:00:00.000', '7804085840', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-2004', 'comp-cmk-01', 'usr-cmk-2004', '2004', 'dept-purch', 'PURCHASE', 'des-ex', 'EXECUTIVE', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Deshani Nikunj Ashokbhai', '2024-06-03 00:00:00.000', '9624740147', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-2007', 'comp-cmk-01', 'usr-cmk-2007', '2007', 'dept-sales', 'SALES_MARKETING', 'des-sbde', 'Senior BDE', 'branch-far', 'Faridabad', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2024-10-06 00:00:00.000', '8160232636', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-2009', 'comp-cmk-01', 'usr-cmk-2009', '2009', 'dept-sales', 'SALES_MARKETING', 'des-bdm', 'BDM', 'branch-jai', 'Jaipur', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2025-01-29 00:00:00.000', '9887844470', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-2010', 'comp-cmk-01', 'usr-cmk-2010', '2010', 'dept-sales', 'SALES_MARKETING', 'des-bdm', 'BDM', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2025-02-24 00:00:00.000', '7990288218', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-2012', 'comp-cmk-01', 'usr-cmk-2012', '2012', 'dept-sales', 'SALES_MARKETING', 'des-bdm', 'BDM', 'branch-pun', 'Pune', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2025-08-20 00:00:00.000', '9136173289', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-2013', 'comp-cmk-01', 'usr-cmk-2013', '2013', 'dept-disp', 'DISPATCH', 'des-ex', 'EXECUTIVE', 'branch-jai', 'Jaipur', 'Office', 'ws-office', NULL, 'Rathod Aavesh Sazidbhai', '2025-09-23 00:00:00.000', '7828699215', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-2015', 'comp-cmk-01', 'usr-cmk-2015', '2015', 'dept-sales', 'SALES_MARKETING', 'des-bdm', 'BDM', 'branch-blr', 'Bangaluru', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2025-10-27 00:00:00.000', '6363319453', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-2026', 'comp-cmk-01', 'usr-cmk-2026', '2026', 'dept-disp', 'DISPATCH', 'des-ex', 'EXECUTIVE', 'branch-far', 'Faridabad', 'Office', 'ws-office', NULL, 'Rathod Aavesh Sazidbhai', '2026-02-16 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-10003', 'comp-cmk-01', 'usr-cmk-10003', '10003', 'dept-sales', 'SALES_MARKETING', 'des-am', 'Assistant Manager', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2026-04-15 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-10004', 'comp-cmk-01', 'usr-cmk-10004', '10004', 'dept-sales', 'SALES_MARKETING', 'des-am', 'Assistant Manager', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2026-04-15 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-10006', 'comp-cmk-01', 'usr-cmk-10006', '10006', 'dept-disp', 'DISPATCH', 'des-ex', 'EXECUTIVE', 'branch-blr', 'Bangaluru', 'Office', 'ws-office', NULL, 'Rathod Aavesh Sazidbhai', '2026-04-16 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-10007', 'comp-cmk-01', 'usr-cmk-10007', '10007', 'dept-sales', 'SALES_MARKETING', 'des-bdm', 'BDM', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2026-05-03 00:00:00.000', '7486094673', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-10008', 'comp-cmk-01', 'usr-cmk-10008', '10008', 'dept-disp', 'DISPATCH', 'des-ex', 'EXECUTIVE', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Rathod Aavesh Sazidbhai', '2026-04-30 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-10009', 'comp-cmk-01', 'usr-cmk-10009', '10009', 'dept-disp', 'DISPATCH', 'des-ex', 'EXECUTIVE', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Rathod Aavesh Sazidbhai', '2026-05-21 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-10010', 'comp-cmk-01', 'usr-cmk-10010', '10010', 'dept-qcqa', 'QC_QA', 'des-tech', 'TECHNICIAN', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Jayeshkumar Premajibhai Chaudhari', '2026-05-31 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-10011', 'comp-cmk-01', 'usr-cmk-10011', '10011', 'dept-sales', 'SALES_MARKETING', 'des-bde', 'BDE', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2026-06-03 00:00:00.000', '7600855929', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-10013', 'comp-cmk-01', 'usr-cmk-10013', '10013', 'dept-sales', 'SALES_MARKETING', 'des-ee', 'Executive Export', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2026-06-05 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-10014', 'comp-cmk-01', 'usr-cmk-10014', '10014', 'dept-prod', 'PRODUCTION', 'des-sup', 'SUPERVISOR', 'branch-ho', 'Head Office', 'Plant', 'ws-plant', NULL, 'Malaviya Nitinkumar Vishnubhai', '2026-06-10 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-10016', 'comp-cmk-01', 'usr-cmk-10016', '10016', 'dept-it', 'IT', 'des-ex', 'EXECUTIVE', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'IT Systems Admin', '2026-06-30 00:00:00.000', '6351409406', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-10017', 'comp-cmk-01', 'usr-cmk-10017', '10017', 'dept-acc', 'ACCOUNT', 'des-ex', 'EXECUTIVE', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Raviraj Mandaliya', '2026-06-30 00:00:00.000', '8485968471', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-10018', 'comp-cmk-01', 'usr-cmk-10018', '10018', 'dept-mgmt', 'MANAGEMENT', 'des-ea', 'EA', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Ghanshyambhai Chovatiya', '2026-07-07 00:00:00.000', '8000550244', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-10020', 'comp-cmk-01', 'usr-cmk-10020', '10020', 'dept-sales', 'SALES_MARKETING', 'des-bde', 'BDE', 'branch-pun', 'Pune', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2026-07-20 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-10021', 'comp-cmk-01', 'usr-cmk-10021', '10021', 'dept-sales', 'SALES_MARKETING', 'des-bde', 'BDE', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2026-07-22 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-10022', 'comp-cmk-01', 'usr-cmk-10022', '10022', 'dept-mgmt', 'MANAGEMENT', 'des-pm', 'Project Manager', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Ghanshyambhai Chovatiya', '2026-07-31 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-10023', 'comp-cmk-01', 'usr-cmk-10023', '10023', 'dept-sales', 'SALES_MARKETING', 'des-bde', 'BDE', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2026-08-09 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-10024', 'comp-cmk-01', 'usr-cmk-10024', '10024', 'dept-sales', 'SALES_MARKETING', 'des-bdm', 'BDM', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2026-08-09 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-10025', 'comp-cmk-01', 'usr-cmk-10025', '10025', 'dept-sales', 'SALES_MARKETING', 'des-ee', 'Executive Export', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2026-08-09 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-10026', 'comp-cmk-01', 'usr-cmk-10026', '10026', 'dept-hr', 'HR _ADMIN', 'des-ex', 'EXECUTIVE', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Riddhi Yogesh Puranik', '2026-08-16 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-10027', 'comp-cmk-01', 'usr-cmk-10027', '10027', 'dept-mgmt', 'MANAGEMENT', 'des-ea', 'EA', 'branch-ho', 'Head Office', 'Office', 'ws-office', NULL, 'Ghanshyambhai Chovatiya', '2026-09-06 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3)),
('emp-cmk-10028', 'comp-cmk-01', 'usr-cmk-10028', '10028', 'dept-sales', 'SALES_MARKETING', 'des-bde', 'BDE', 'branch-ind', 'Indore', 'Office', 'ws-office', NULL, 'Daxini Charmi Bharatbhai', '2026-09-06 00:00:00.000', '+91 98765 43210', 'General Shift (09:30 AM - 06:30 PM)', 'active', NOW(3), NOW(3));

-- --------------------------------------------------------
-- 9. SALARY STRUCTURES DATA (109 Verified Active Compensation Breakups)
-- --------------------------------------------------------
INSERT INTO `salary_structures` (`id`, `companyId`, `employeeId`, `ctc`, `grossSalary`, `basicSalary`, `hra`, `conveyance`, `specialAllowance`, `pfApplicable`, `pfType`, `pfValue`, `esicApplicable`, `ptApplicable`, `tdsMonthly`, `diwaliBonusApplicable`, `diwaliBonusType`, `diwaliBonusValue`, `diwaliBonusMonthlyDeduction`, `bankName`, `accountNumber`, `ifscCode`, `createdAt`, `updatedAt`) VALUES
('sal-cmk-2', 'comp-cmk-01', 'emp-cmk-2', 1078200, 88050, 50000, 25499, 0, 12551, 1, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-3', 'comp-cmk-01', 'emp-cmk-3', 719208, 58134, 35000, 23134, 0, 0, 1, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-4', 'comp-cmk-01', 'emp-cmk-4', 468204, 37217, 22000, 15217, 0, 0, 1, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, 'BANK OF BARODA', '93940100015848', 'BARB0DBJAMK', NOW(3), NOW(3)),
('sal-cmk-8', 'comp-cmk-01', 'emp-cmk-8', 515016, 42918, 25000, 17918, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, 'Indusind Bank', '158849340002', 'INDB0001930', NOW(3), NOW(3)),
('sal-cmk-9', 'comp-cmk-01', 'emp-cmk-9', 384000, 32000, 17000, 15000, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, 'CENTRAL BANK OF INDIA', '3650749967', 'CBIN0282273', NOW(3), NOW(3)),
('sal-cmk-12', 'comp-cmk-01', 'emp-cmk-12', 438000, 36500, 22000, 14500, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, 'Indusind Bank', '100242383296', 'INDB0001387', NOW(3), NOW(3)),
('sal-cmk-14', 'comp-cmk-01', 'emp-cmk-14', 534000, 44500, 25000, 19500, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, 'HDFC BANK', '50100528211150', 'HDFC0000378', NOW(3), NOW(3)),
('sal-cmk-15', 'comp-cmk-01', 'emp-cmk-15', 179400, 14950, 14950, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-16', 'comp-cmk-01', 'emp-cmk-16', 430200, 34050, 22000, 12050, 0, 0, 1, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, 'STATE BANK OF INDIA', '20483905476', 'SBIN0013464', NOW(3), NOW(3)),
('sal-cmk-17', 'comp-cmk-01', 'emp-cmk-17', 268260, 20615, 14500, 6115, 0, 0, 1, 'amount', 1740, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-18', 'comp-cmk-01', 'emp-cmk-18', 232500, 17867, 12567, 5300, 0, 0, 1, 'amount', 1508, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-19', 'comp-cmk-01', 'emp-cmk-19', 218400, 18200, 18200, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-21', 'comp-cmk-01', 'emp-cmk-21', 187200, 15600, 15600, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-22', 'comp-cmk-01', 'emp-cmk-22', 218400, 18200, 18200, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-31', 'comp-cmk-01', 'emp-cmk-31', 171600, 14300, 14300, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-33', 'comp-cmk-01', 'emp-cmk-33', 171600, 14300, 14300, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-35', 'comp-cmk-01', 'emp-cmk-35', 177840, 14820, 14820, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-37', 'comp-cmk-01', 'emp-cmk-37', 146640, 12220, 12220, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-38', 'comp-cmk-01', 'emp-cmk-38', 171600, 14300, 14300, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-40', 'comp-cmk-01', 'emp-cmk-40', 124800, 10400, 10400, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-41', 'comp-cmk-01', 'emp-cmk-41', 152880, 12740, 12740, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-46', 'comp-cmk-01', 'emp-cmk-46', 121680, 10140, 10140, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-47', 'comp-cmk-01', 'emp-cmk-47', 121680, 10140, 10140, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-49', 'comp-cmk-01', 'emp-cmk-49', 121680, 10140, 10140, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-57', 'comp-cmk-01', 'emp-cmk-57', 187200, 15600, 15600, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-70', 'comp-cmk-01', 'emp-cmk-70', 171600, 14300, 14300, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-71', 'comp-cmk-01', 'emp-cmk-71', 314004, 26167, 16000, 10167, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, 'BANK OF BARODA', '03600100046073', 'BARB0RAJKOT', NOW(3), NOW(3)),
('sal-cmk-74', 'comp-cmk-01', 'emp-cmk-74', 187200, 15600, 15600, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-75', 'comp-cmk-01', 'emp-cmk-75', 187200, 15600, 15600, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-76', 'comp-cmk-01', 'emp-cmk-76', 149760, 12480, 12480, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-86', 'comp-cmk-01', 'emp-cmk-86', 840000, 70000, 45000, 25000, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-94', 'comp-cmk-01', 'emp-cmk-94', 187200, 15600, 15600, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-100', 'comp-cmk-01', 'emp-cmk-100', 109200, 9100, 9100, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-111', 'comp-cmk-01', 'emp-cmk-111', 5398200, 448050, 225000, 150000, 0, 73050, 1, 'amount', 1800, 0, 1, 45000, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-112', 'comp-cmk-01', 'emp-cmk-112', 5398200, 448050, 225000, 150000, 0, 73050, 1, 'amount', 1800, 0, 1, 45000, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-117', 'comp-cmk-01', 'emp-cmk-117', 109200, 9100, 9100, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-120', 'comp-cmk-01', 'emp-cmk-120', 187200, 15600, 15600, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-134', 'comp-cmk-01', 'emp-cmk-134', 165360, 13780, 13780, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-136', 'comp-cmk-01', 'emp-cmk-136', 200400, 16700, 13700, 3000, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-138', 'comp-cmk-01', 'emp-cmk-138', 202464, 15342, 12754, 2588, 0, 0, 1, 'amount', 1530, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-145', 'comp-cmk-01', 'emp-cmk-145', 171600, 14300, 14300, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1001', 'comp-cmk-01', 'emp-cmk-1001', 1086216, 88718, 52000, 22168, 0, 14550, 1, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, 'ICICI BANK', '261401503448', 'ICIC0002614', NOW(3), NOW(3)),
('sal-cmk-1002', 'comp-cmk-01', 'emp-cmk-1002', 718200, 58050, 38000, 20050, 0, 0, 1, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, 'Rajkot Nagarik Sahakari Bank', '019003100007340', 'RNSB0000001', NOW(3), NOW(3)),
('sal-cmk-1003', 'comp-cmk-01', 'emp-cmk-1003', 598200, 48050, 28000, 20050, 0, 0, 1, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, 'HDFC BANK', '50100336526705', 'HDFC0001253', NOW(3), NOW(3)),
('sal-cmk-1004', 'comp-cmk-01', 'emp-cmk-1004', 373008, 31084, 17000, 14084, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1016', 'comp-cmk-01', 'emp-cmk-1016', 265008, 22084, 17000, 5084, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, 'BANK OF BARODA', '38760100016553', 'BARB0RINRAJ', NOW(3), NOW(3)),
('sal-cmk-1024', 'comp-cmk-01', 'emp-cmk-1024', 382200, 30050, 18000, 12050, 0, 0, 1, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, 'HDFC BANK', '50100359773421', 'HDFC0002149', NOW(3), NOW(3)),
('sal-cmk-1044', 'comp-cmk-01', 'emp-cmk-1044', 328260, 25615, 14500, 11115, 0, 0, 1, 'amount', 1740, 0, 1, 0, 1, 'percentage', 8.33, 0, 'Axis Bank', '924010017547097', 'UTIB0000087', NOW(3), NOW(3)),
('sal-cmk-1045', 'comp-cmk-01', 'emp-cmk-1045', 334200, 26050, 17000, 9050, 0, 0, 1, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, 'STATE BANK OF INDIA', '20514371337', 'SBIN0000573', NOW(3), NOW(3)),
('sal-cmk-1046', 'comp-cmk-01', 'emp-cmk-1046', 262560, 20440, 12000, 8440, 0, 0, 1, 'amount', 1440, 0, 1, 0, 1, 'percentage', 8.33, 0, 'Axis Bank', '922010021995325', 'UTIB0004022', NOW(3), NOW(3)),
('sal-cmk-1101', 'comp-cmk-01', 'emp-cmk-1101', 720000, 60000, 36000, 24000, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1401', 'comp-cmk-01', 'emp-cmk-1401', 171600, 14300, 14300, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1402', 'comp-cmk-01', 'emp-cmk-1402', 171600, 14300, 14300, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1403', 'comp-cmk-01', 'emp-cmk-1403', 156000, 13000, 13000, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1404', 'comp-cmk-01', 'emp-cmk-1404', 187200, 15600, 15600, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1405', 'comp-cmk-01', 'emp-cmk-1405', 171600, 14300, 14300, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1412', 'comp-cmk-01', 'emp-cmk-1412', 300000, 25000, 15000, 10000, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1414', 'comp-cmk-01', 'emp-cmk-1414', 216000, 18000, 15000, 3000, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1416', 'comp-cmk-01', 'emp-cmk-1416', 156000, 13000, 13000, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1417', 'comp-cmk-01', 'emp-cmk-1417', 174720, 14560, 14560, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1418', 'comp-cmk-01', 'emp-cmk-1418', 171600, 14300, 14300, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1419', 'comp-cmk-01', 'emp-cmk-1419', 171600, 14300, 14300, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1420', 'comp-cmk-01', 'emp-cmk-1420', 276000, 23000, 16000, 7000, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1423', 'comp-cmk-01', 'emp-cmk-1423', 218400, 17000, 10000, 7000, 0, 0, 1, 'amount', 1200, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1424', 'comp-cmk-01', 'emp-cmk-1424', 346200, 27050, 17400, 9650, 0, 0, 1, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, 'INDIAN BANK', '6646526934', 'IDIB000B743', NOW(3), NOW(3)),
('sal-cmk-1425', 'comp-cmk-01', 'emp-cmk-1425', 171600, 14300, 14300, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1426', 'comp-cmk-01', 'emp-cmk-1426', 171600, 14300, 14300, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1427', 'comp-cmk-01', 'emp-cmk-1427', 156000, 13000, 13000, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1428', 'comp-cmk-01', 'emp-cmk-1428', 149760, 12480, 12480, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1429', 'comp-cmk-01', 'emp-cmk-1429', 149760, 12480, 12480, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1430', 'comp-cmk-01', 'emp-cmk-1430', 93600, 7800, 7800, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1431', 'comp-cmk-01', 'emp-cmk-1431', 93600, 7800, 7800, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1432', 'comp-cmk-01', 'emp-cmk-1432', 258960, 21580, 21580, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1433', 'comp-cmk-01', 'emp-cmk-1433', 156000, 13000, 13000, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1514', 'comp-cmk-01', 'emp-cmk-1514', 156000, 13000, 13000, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1515', 'comp-cmk-01', 'emp-cmk-1515', 258960, 21580, 21580, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-1517', 'comp-cmk-01', 'emp-cmk-1517', 159120, 13260, 13260, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-2001', 'comp-cmk-01', 'emp-cmk-2001', 478212, 38051, 24000, 14051, 0, 0, 1, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, 'STATE BANK OF INDIA', '63048437221', 'SBIN0030466', NOW(3), NOW(3)),
('sal-cmk-2002', 'comp-cmk-01', 'emp-cmk-2002', 218400, 18200, 15000, 3200, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, 'PUNJAB NATIONAL BANK', '0623100100008151', 'PUNB0062310', NOW(3), NOW(3)),
('sal-cmk-2004', 'comp-cmk-01', 'emp-cmk-2004', 258000, 21500, 16000, 5500, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, 'STATE BANK OF INDIA', '40780116257', 'SBIN0018354', NOW(3), NOW(3)),
('sal-cmk-2007', 'comp-cmk-01', 'emp-cmk-2007', 319008, 26584, 17000, 9584, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, 'STATE BANK OF INDIA', '20158698437', 'SBIN0001851', NOW(3), NOW(3)),
('sal-cmk-2009', 'comp-cmk-01', 'emp-cmk-2009', 562200, 45050, 27000, 18050, 0, 0, 1, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, 'ICICI BANK', '001201609209', 'ICIC0000012', NOW(3), NOW(3)),
('sal-cmk-2010', 'comp-cmk-01', 'emp-cmk-2010', 504000, 42000, 25000, 17000, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, 'BANK OF INDIA', '310410100014618', 'BKID0003104', NOW(3), NOW(3)),
('sal-cmk-2012', 'comp-cmk-01', 'emp-cmk-2012', 582000, 48500, 29000, 19500, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-2013', 'comp-cmk-01', 'emp-cmk-2013', 288000, 24000, 15500, 8500, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-2015', 'comp-cmk-01', 'emp-cmk-2015', 586200, 47050, 27000, 20050, 0, 0, 1, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-2026', 'comp-cmk-01', 'emp-cmk-2026', 216000, 18000, 15000, 3000, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-10003', 'comp-cmk-01', 'emp-cmk-10003', 1219380, 99815, 50000, 20000, 0, 29815, 1, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-10004', 'comp-cmk-01', 'emp-cmk-10004', 1219380, 99815, 50000, 20000, 0, 29815, 1, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-10006', 'comp-cmk-01', 'emp-cmk-10006', 322440, 25310, 13000, 12310, 0, 0, 1, 'amount', 1560, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-10007', 'comp-cmk-01', 'emp-cmk-10007', 372000, 31000, 18600, 12400, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-10008', 'comp-cmk-01', 'emp-cmk-10008', 192804, 14867, 10000, 4867, 0, 0, 1, 'amount', 1200, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-10009', 'comp-cmk-01', 'emp-cmk-10009', 224808, 18734, 15200, 3534, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-10010', 'comp-cmk-01', 'emp-cmk-10010', 192804, 14867, 10000, 4867, 0, 0, 1, 'amount', 1200, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-10011', 'comp-cmk-01', 'emp-cmk-10011', 300000, 25000, 15500, 9500, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-10013', 'comp-cmk-01', 'emp-cmk-10013', 214500, 16375, 12500, 3875, 0, 0, 1, 'amount', 1500, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-10014', 'comp-cmk-01', 'emp-cmk-10014', 285000, 23750, 15000, 8750, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-10016', 'comp-cmk-01', 'emp-cmk-10016', 330000, 27500, 17000, 10500, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-10017', 'comp-cmk-01', 'emp-cmk-10017', 238680, 18570, 11000, 7570, 0, 0, 1, 'amount', 1320, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-10018', 'comp-cmk-01', 'emp-cmk-10018', 284892, 22121, 13500, 8621, 0, 0, 1, 'amount', 1620, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-10020', 'comp-cmk-01', 'emp-cmk-10020', 360000, 30000, 18000, 12000, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-10021', 'comp-cmk-01', 'emp-cmk-10021', 264000, 22000, 15500, 6500, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-10022', 'comp-cmk-01', 'emp-cmk-10022', 600000, 50000, 30000, 20000, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-10023', 'comp-cmk-01', 'emp-cmk-10023', 226560, 17440, 12000, 5440, 0, 0, 1, 'amount', 1440, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-10024', 'comp-cmk-01', 'emp-cmk-10024', 454212, 36051, 24000, 12051, 0, 0, 1, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-10025', 'comp-cmk-01', 'emp-cmk-10025', 300000, 25000, 16000, 9000, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-10026', 'comp-cmk-01', 'emp-cmk-10026', 346200, 27050, 16000, 11050, 0, 0, 1, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-10027', 'comp-cmk-01', 'emp-cmk-10027', 302400, 25200, 16000, 9200, 0, 0, 0, 'amount', 1800, 0, 1, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3)),
('sal-cmk-10028', 'comp-cmk-01', 'emp-cmk-10028', 0, 0, 0, 0, 0, 0, 0, 'amount', 1800, 0, 0, 0, 1, 'percentage', 8.33, 0, '', '', '', NOW(3), NOW(3));

-- --------------------------------------------------------
-- 10. LEAVE BALANCES DATA (109 Genuine PL Balances from Register)
-- --------------------------------------------------------
INSERT INTO `leave_balances` (`id`, `companyId`, `employeeId`, `type`, `name`, `allocated`, `used`, `pending`, `remaining`, `monthlyAccrual`, `year`, `createdAt`, `updatedAt`) VALUES
('leave-cmk-2', 'comp-cmk-01', 'emp-cmk-2', 'PL', 'Privilege Leave (Earned Leave)', 9, 6.5, 0, 2.5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-3', 'comp-cmk-01', 'emp-cmk-3', 'PL', 'Privilege Leave (Earned Leave)', 9, 3, 0, 6, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-4', 'comp-cmk-01', 'emp-cmk-4', 'PL', 'Privilege Leave (Earned Leave)', 9, 7, 0, 2, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-8', 'comp-cmk-01', 'emp-cmk-8', 'PL', 'Privilege Leave (Earned Leave)', 9, 8, 0, 1, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-9', 'comp-cmk-01', 'emp-cmk-9', 'PL', 'Privilege Leave (Earned Leave)', 9, 7, 0, 2, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-12', 'comp-cmk-01', 'emp-cmk-12', 'PL', 'Privilege Leave (Earned Leave)', 9, 7, 0, 2, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-14', 'comp-cmk-01', 'emp-cmk-14', 'PL', 'Privilege Leave (Earned Leave)', 9, 5.5, 0, 3.5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-15', 'comp-cmk-01', 'emp-cmk-15', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-16', 'comp-cmk-01', 'emp-cmk-16', 'PL', 'Privilege Leave (Earned Leave)', 9, 9, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-17', 'comp-cmk-01', 'emp-cmk-17', 'PL', 'Privilege Leave (Earned Leave)', 9, 0, 0, 9, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-18', 'comp-cmk-01', 'emp-cmk-18', 'PL', 'Privilege Leave (Earned Leave)', 9, 0, 0, 9, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-19', 'comp-cmk-01', 'emp-cmk-19', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-21', 'comp-cmk-01', 'emp-cmk-21', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-22', 'comp-cmk-01', 'emp-cmk-22', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-31', 'comp-cmk-01', 'emp-cmk-31', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-33', 'comp-cmk-01', 'emp-cmk-33', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-35', 'comp-cmk-01', 'emp-cmk-35', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-37', 'comp-cmk-01', 'emp-cmk-37', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-38', 'comp-cmk-01', 'emp-cmk-38', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-40', 'comp-cmk-01', 'emp-cmk-40', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-41', 'comp-cmk-01', 'emp-cmk-41', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-46', 'comp-cmk-01', 'emp-cmk-46', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-47', 'comp-cmk-01', 'emp-cmk-47', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-49', 'comp-cmk-01', 'emp-cmk-49', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-57', 'comp-cmk-01', 'emp-cmk-57', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-70', 'comp-cmk-01', 'emp-cmk-70', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-71', 'comp-cmk-01', 'emp-cmk-71', 'PL', 'Privilege Leave (Earned Leave)', 9, 5.5, 0, 3.5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-74', 'comp-cmk-01', 'emp-cmk-74', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-75', 'comp-cmk-01', 'emp-cmk-75', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-76', 'comp-cmk-01', 'emp-cmk-76', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-86', 'comp-cmk-01', 'emp-cmk-86', 'PL', 'Privilege Leave (Earned Leave)', 9, 8, 0, 1, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-94', 'comp-cmk-01', 'emp-cmk-94', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-100', 'comp-cmk-01', 'emp-cmk-100', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-111', 'comp-cmk-01', 'emp-cmk-111', 'PL', 'Privilege Leave (Earned Leave)', 9, 0, 0, 9, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-112', 'comp-cmk-01', 'emp-cmk-112', 'PL', 'Privilege Leave (Earned Leave)', 9, 0, 0, 9, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-117', 'comp-cmk-01', 'emp-cmk-117', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-120', 'comp-cmk-01', 'emp-cmk-120', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-134', 'comp-cmk-01', 'emp-cmk-134', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-136', 'comp-cmk-01', 'emp-cmk-136', 'PL', 'Privilege Leave (Earned Leave)', 9, 7.5, 0, 1.5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-138', 'comp-cmk-01', 'emp-cmk-138', 'PL', 'Privilege Leave (Earned Leave)', 7.5, 0, 0, 7.5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-145', 'comp-cmk-01', 'emp-cmk-145', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1001', 'comp-cmk-01', 'emp-cmk-1001', 'PL', 'Privilege Leave (Earned Leave)', 9, 0, 0, 9, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1002', 'comp-cmk-01', 'emp-cmk-1002', 'PL', 'Privilege Leave (Earned Leave)', 9, 6, 0, 3, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1003', 'comp-cmk-01', 'emp-cmk-1003', 'PL', 'Privilege Leave (Earned Leave)', 9, 8.5, 0, 0.5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1004', 'comp-cmk-01', 'emp-cmk-1004', 'PL', 'Privilege Leave (Earned Leave)', 9, 6.5, 0, 2.5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1016', 'comp-cmk-01', 'emp-cmk-1016', 'PL', 'Privilege Leave (Earned Leave)', 9, 9, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1024', 'comp-cmk-01', 'emp-cmk-1024', 'PL', 'Privilege Leave (Earned Leave)', 9, 7.5, 0, 1.5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1044', 'comp-cmk-01', 'emp-cmk-1044', 'PL', 'Privilege Leave (Earned Leave)', 9, 6.5, 0, 2.5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1045', 'comp-cmk-01', 'emp-cmk-1045', 'PL', 'Privilege Leave (Earned Leave)', 9, 4, 0, 5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1046', 'comp-cmk-01', 'emp-cmk-1046', 'PL', 'Privilege Leave (Earned Leave)', 9, 8.5, 0, 0.5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1101', 'comp-cmk-01', 'emp-cmk-1101', 'PL', 'Privilege Leave (Earned Leave)', 9, 0, 0, 9, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1401', 'comp-cmk-01', 'emp-cmk-1401', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1402', 'comp-cmk-01', 'emp-cmk-1402', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1403', 'comp-cmk-01', 'emp-cmk-1403', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1404', 'comp-cmk-01', 'emp-cmk-1404', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1405', 'comp-cmk-01', 'emp-cmk-1405', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1412', 'comp-cmk-01', 'emp-cmk-1412', 'PL', 'Privilege Leave (Earned Leave)', 7.5, 4.5, 0, 3, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1414', 'comp-cmk-01', 'emp-cmk-1414', 'PL', 'Privilege Leave (Earned Leave)', 7.5, 6, 0, 1.5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1416', 'comp-cmk-01', 'emp-cmk-1416', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1417', 'comp-cmk-01', 'emp-cmk-1417', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1418', 'comp-cmk-01', 'emp-cmk-1418', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1419', 'comp-cmk-01', 'emp-cmk-1419', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1420', 'comp-cmk-01', 'emp-cmk-1420', 'PL', 'Privilege Leave (Earned Leave)', 6, 4, 0, 2, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1423', 'comp-cmk-01', 'emp-cmk-1423', 'PL', 'Privilege Leave (Earned Leave)', 6, 5.5, 0, 0.5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1424', 'comp-cmk-01', 'emp-cmk-1424', 'PL', 'Privilege Leave (Earned Leave)', 4.5, 1, 0, 3.5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1425', 'comp-cmk-01', 'emp-cmk-1425', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1426', 'comp-cmk-01', 'emp-cmk-1426', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1427', 'comp-cmk-01', 'emp-cmk-1427', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1428', 'comp-cmk-01', 'emp-cmk-1428', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1429', 'comp-cmk-01', 'emp-cmk-1429', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1430', 'comp-cmk-01', 'emp-cmk-1430', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1431', 'comp-cmk-01', 'emp-cmk-1431', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1432', 'comp-cmk-01', 'emp-cmk-1432', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1433', 'comp-cmk-01', 'emp-cmk-1433', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1514', 'comp-cmk-01', 'emp-cmk-1514', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1515', 'comp-cmk-01', 'emp-cmk-1515', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-1517', 'comp-cmk-01', 'emp-cmk-1517', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-2001', 'comp-cmk-01', 'emp-cmk-2001', 'PL', 'Privilege Leave (Earned Leave)', 9, 8, 0, 1, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-2002', 'comp-cmk-01', 'emp-cmk-2002', 'PL', 'Privilege Leave (Earned Leave)', 9, 4, 0, 5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-2004', 'comp-cmk-01', 'emp-cmk-2004', 'PL', 'Privilege Leave (Earned Leave)', 9, 0, 0, 9, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-2007', 'comp-cmk-01', 'emp-cmk-2007', 'PL', 'Privilege Leave (Earned Leave)', 9, 9, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-2009', 'comp-cmk-01', 'emp-cmk-2009', 'PL', 'Privilege Leave (Earned Leave)', 9, 4, 0, 5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-2010', 'comp-cmk-01', 'emp-cmk-2010', 'PL', 'Privilege Leave (Earned Leave)', 9, 5.5, 0, 3.5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-2012', 'comp-cmk-01', 'emp-cmk-2012', 'PL', 'Privilege Leave (Earned Leave)', 9, 7, 0, 2, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-2013', 'comp-cmk-01', 'emp-cmk-2013', 'PL', 'Privilege Leave (Earned Leave)', 9, 3, 0, 6, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-2015', 'comp-cmk-01', 'emp-cmk-2015', 'PL', 'Privilege Leave (Earned Leave)', 9, 4.5, 0, 4.5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-2026', 'comp-cmk-01', 'emp-cmk-2026', 'PL', 'Privilege Leave (Earned Leave)', 7.5, 7, 0, 0.5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-10003', 'comp-cmk-01', 'emp-cmk-10003', 'PL', 'Privilege Leave (Earned Leave)', 4.5, 4, 0, 0.5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-10004', 'comp-cmk-01', 'emp-cmk-10004', 'PL', 'Privilege Leave (Earned Leave)', 4.5, 3.5, 0, 1, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-10006', 'comp-cmk-01', 'emp-cmk-10006', 'PL', 'Privilege Leave (Earned Leave)', 4.5, 1, 0, 3.5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-10007', 'comp-cmk-01', 'emp-cmk-10007', 'PL', 'Privilege Leave (Earned Leave)', 3, 2, 0, 1, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-10008', 'comp-cmk-01', 'emp-cmk-10008', 'PL', 'Privilege Leave (Earned Leave)', 3, 1, 0, 2, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-10009', 'comp-cmk-01', 'emp-cmk-10009', 'PL', 'Privilege Leave (Earned Leave)', 3, 1, 0, 2, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-10010', 'comp-cmk-01', 'emp-cmk-10010', 'PL', 'Privilege Leave (Earned Leave)', 1.5, 1, 0, 0.5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-10011', 'comp-cmk-01', 'emp-cmk-10011', 'PL', 'Privilege Leave (Earned Leave)', 1.5, 0.5, 0, 1, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-10013', 'comp-cmk-01', 'emp-cmk-10013', 'PL', 'Privilege Leave (Earned Leave)', 1.5, 1.5, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-10014', 'comp-cmk-01', 'emp-cmk-10014', 'PL', 'Privilege Leave (Earned Leave)', 1.5, 0, 0, 1.5, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-10016', 'comp-cmk-01', 'emp-cmk-10016', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-10017', 'comp-cmk-01', 'emp-cmk-10017', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-10018', 'comp-cmk-01', 'emp-cmk-10018', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-10020', 'comp-cmk-01', 'emp-cmk-10020', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-10021', 'comp-cmk-01', 'emp-cmk-10021', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-10022', 'comp-cmk-01', 'emp-cmk-10022', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-10023', 'comp-cmk-01', 'emp-cmk-10023', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-10024', 'comp-cmk-01', 'emp-cmk-10024', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-10025', 'comp-cmk-01', 'emp-cmk-10025', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-10026', 'comp-cmk-01', 'emp-cmk-10026', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-10027', 'comp-cmk-01', 'emp-cmk-10027', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3)),
('leave-cmk-10028', 'comp-cmk-01', 'emp-cmk-10028', 'PL', 'Privilege Leave (Earned Leave)', 0, 0, 0, 0, 1.5, 2026, NOW(3), NOW(3));

-- --------------------------------------------------------
-- 11. BASELINE ATTENDANCE DATA (Operational Live Roster)
-- --------------------------------------------------------
INSERT INTO `attendances` (`id`, `companyId`, `employeeId`, `date`, `punchIn`, `punchOut`, `workingHours`, `status`, `location`, `geofenceValid`, `regularizationStatus`, `regularizationReason`, `createdAt`, `updatedAt`) VALUES
('att-cmk-2-20260923', 'comp-cmk-01', 'emp-cmk-2', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-3-20260923', 'comp-cmk-01', 'emp-cmk-3', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-4-20260923', 'comp-cmk-01', 'emp-cmk-4', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-8-20260923', 'comp-cmk-01', 'emp-cmk-8', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-9-20260923', 'comp-cmk-01', 'emp-cmk-9', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-12-20260923', 'comp-cmk-01', 'emp-cmk-12', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-14-20260923', 'comp-cmk-01', 'emp-cmk-14', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-15-20260923', 'comp-cmk-01', 'emp-cmk-15', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-16-20260923', 'comp-cmk-01', 'emp-cmk-16', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-17-20260923', 'comp-cmk-01', 'emp-cmk-17', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-18-20260923', 'comp-cmk-01', 'emp-cmk-18', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-19-20260923', 'comp-cmk-01', 'emp-cmk-19', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-21-20260923', 'comp-cmk-01', 'emp-cmk-21', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-22-20260923', 'comp-cmk-01', 'emp-cmk-22', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-31-20260923', 'comp-cmk-01', 'emp-cmk-31', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-33-20260923', 'comp-cmk-01', 'emp-cmk-33', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-35-20260923', 'comp-cmk-01', 'emp-cmk-35', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-37-20260923', 'comp-cmk-01', 'emp-cmk-37', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-38-20260923', 'comp-cmk-01', 'emp-cmk-38', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-40-20260923', 'comp-cmk-01', 'emp-cmk-40', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-41-20260923', 'comp-cmk-01', 'emp-cmk-41', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-46-20260923', 'comp-cmk-01', 'emp-cmk-46', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-47-20260923', 'comp-cmk-01', 'emp-cmk-47', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-49-20260923', 'comp-cmk-01', 'emp-cmk-49', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-57-20260923', 'comp-cmk-01', 'emp-cmk-57', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-70-20260923', 'comp-cmk-01', 'emp-cmk-70', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-71-20260923', 'comp-cmk-01', 'emp-cmk-71', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-74-20260923', 'comp-cmk-01', 'emp-cmk-74', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-75-20260923', 'comp-cmk-01', 'emp-cmk-75', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-76-20260923', 'comp-cmk-01', 'emp-cmk-76', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-86-20260923', 'comp-cmk-01', 'emp-cmk-86', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-94-20260923', 'comp-cmk-01', 'emp-cmk-94', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-100-20260923', 'comp-cmk-01', 'emp-cmk-100', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-111-20260923', 'comp-cmk-01', 'emp-cmk-111', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-112-20260923', 'comp-cmk-01', 'emp-cmk-112', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-117-20260923', 'comp-cmk-01', 'emp-cmk-117', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-120-20260923', 'comp-cmk-01', 'emp-cmk-120', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-134-20260923', 'comp-cmk-01', 'emp-cmk-134', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-136-20260923', 'comp-cmk-01', 'emp-cmk-136', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-138-20260923', 'comp-cmk-01', 'emp-cmk-138', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-145-20260923', 'comp-cmk-01', 'emp-cmk-145', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1001-20260923', 'comp-cmk-01', 'emp-cmk-1001', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1002-20260923', 'comp-cmk-01', 'emp-cmk-1002', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1003-20260923', 'comp-cmk-01', 'emp-cmk-1003', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1004-20260923', 'comp-cmk-01', 'emp-cmk-1004', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1016-20260923', 'comp-cmk-01', 'emp-cmk-1016', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1024-20260923', 'comp-cmk-01', 'emp-cmk-1024', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1044-20260923', 'comp-cmk-01', 'emp-cmk-1044', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1045-20260923', 'comp-cmk-01', 'emp-cmk-1045', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1046-20260923', 'comp-cmk-01', 'emp-cmk-1046', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1101-20260923', 'comp-cmk-01', 'emp-cmk-1101', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1401-20260923', 'comp-cmk-01', 'emp-cmk-1401', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1402-20260923', 'comp-cmk-01', 'emp-cmk-1402', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1403-20260923', 'comp-cmk-01', 'emp-cmk-1403', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1404-20260923', 'comp-cmk-01', 'emp-cmk-1404', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1405-20260923', 'comp-cmk-01', 'emp-cmk-1405', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1412-20260923', 'comp-cmk-01', 'emp-cmk-1412', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Pune Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1414-20260923', 'comp-cmk-01', 'emp-cmk-1414', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1416-20260923', 'comp-cmk-01', 'emp-cmk-1416', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1417-20260923', 'comp-cmk-01', 'emp-cmk-1417', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1418-20260923', 'comp-cmk-01', 'emp-cmk-1418', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1419-20260923', 'comp-cmk-01', 'emp-cmk-1419', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1420-20260923', 'comp-cmk-01', 'emp-cmk-1420', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1423-20260923', 'comp-cmk-01', 'emp-cmk-1423', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1424-20260923', 'comp-cmk-01', 'emp-cmk-1424', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1425-20260923', 'comp-cmk-01', 'emp-cmk-1425', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1426-20260923', 'comp-cmk-01', 'emp-cmk-1426', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1427-20260923', 'comp-cmk-01', 'emp-cmk-1427', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1428-20260923', 'comp-cmk-01', 'emp-cmk-1428', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1429-20260923', 'comp-cmk-01', 'emp-cmk-1429', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1430-20260923', 'comp-cmk-01', 'emp-cmk-1430', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1431-20260923', 'comp-cmk-01', 'emp-cmk-1431', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1432-20260923', 'comp-cmk-01', 'emp-cmk-1432', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1433-20260923', 'comp-cmk-01', 'emp-cmk-1433', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1514-20260923', 'comp-cmk-01', 'emp-cmk-1514', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1515-20260923', 'comp-cmk-01', 'emp-cmk-1515', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-1517-20260923', 'comp-cmk-01', 'emp-cmk-1517', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-2001-20260923', 'comp-cmk-01', 'emp-cmk-2001', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Indore Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-2002-20260923', 'comp-cmk-01', 'emp-cmk-2002', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Indore Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-2004-20260923', 'comp-cmk-01', 'emp-cmk-2004', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-2007-20260923', 'comp-cmk-01', 'emp-cmk-2007', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Faridabad Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-2009-20260923', 'comp-cmk-01', 'emp-cmk-2009', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Jaipur Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-2010-20260923', 'comp-cmk-01', 'emp-cmk-2010', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-2012-20260923', 'comp-cmk-01', 'emp-cmk-2012', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Pune Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-2013-20260923', 'comp-cmk-01', 'emp-cmk-2013', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Jaipur Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-2015-20260923', 'comp-cmk-01', 'emp-cmk-2015', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Bangaluru Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-2026-20260923', 'comp-cmk-01', 'emp-cmk-2026', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Faridabad Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-10003-20260923', 'comp-cmk-01', 'emp-cmk-10003', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-10004-20260923', 'comp-cmk-01', 'emp-cmk-10004', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-10006-20260923', 'comp-cmk-01', 'emp-cmk-10006', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Bangaluru Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-10007-20260923', 'comp-cmk-01', 'emp-cmk-10007', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-10008-20260923', 'comp-cmk-01', 'emp-cmk-10008', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-10009-20260923', 'comp-cmk-01', 'emp-cmk-10009', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-10010-20260923', 'comp-cmk-01', 'emp-cmk-10010', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-10011-20260923', 'comp-cmk-01', 'emp-cmk-10011', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-10013-20260923', 'comp-cmk-01', 'emp-cmk-10013', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-10014-20260923', 'comp-cmk-01', 'emp-cmk-10014', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-10016-20260923', 'comp-cmk-01', 'emp-cmk-10016', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-10017-20260923', 'comp-cmk-01', 'emp-cmk-10017', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-10018-20260923', 'comp-cmk-01', 'emp-cmk-10018', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-10020-20260923', 'comp-cmk-01', 'emp-cmk-10020', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Pune Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-10021-20260923', 'comp-cmk-01', 'emp-cmk-10021', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-10022-20260923', 'comp-cmk-01', 'emp-cmk-10022', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-10023-20260923', 'comp-cmk-01', 'emp-cmk-10023', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-10024-20260923', 'comp-cmk-01', 'emp-cmk-10024', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-10025-20260923', 'comp-cmk-01', 'emp-cmk-10025', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-10026-20260923', 'comp-cmk-01', 'emp-cmk-10026', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-10027-20260923', 'comp-cmk-01', 'emp-cmk-10027', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Head Office Office', 1, 'none', NULL, NOW(3), NOW(3)),
('att-cmk-10028-20260923', 'comp-cmk-01', 'emp-cmk-10028', '2026-09-23', '09:28 AM', '06:32 PM', '09h 04m', 'present', 'Indore Office', 1, 'none', NULL, NOW(3), NOW(3));

-- --------------------------------------------------------
-- Table structure for shifts
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `shifts` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `code` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `inTime` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `outTime` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `cutoffTime` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `workingHours` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '9.0 hrs',
  `status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'active',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `shifts_companyId_code_key` (`companyId`,`code`),
  KEY `shifts_companyId_idx` (`companyId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------
-- Dumping data for table shifts
-- --------------------------------------------------------
INSERT INTO `shifts` (`id`, `companyId`, `code`, `name`, `inTime`, `outTime`, `cutoffTime`, `workingHours`, `status`, `createdAt`, `updatedAt`) VALUES
('shift-cmk-a', 'comp-cmk-01', 'A', 'Shift A (08:30 AM - 07:00 PM)', '08:30 AM', '07:00 PM', '07:30 AM', '10.5 hrs', 'active', NOW(3), NOW(3)),
('shift-cmk-b', 'comp-cmk-01', 'B', 'Shift B (10:00 AM - 07:30 PM)', '10:00 AM', '07:30 PM', '09:00 AM', '9.5 hrs', 'active', NOW(3), NOW(3)),
('shift-cmk-c', 'comp-cmk-01', 'C', 'Shift C (10:00 AM - 07:00 PM)', '10:00 AM', '07:00 PM', '09:00 AM', '9.0 hrs', 'active', NOW(3), NOW(3)),
('shift-cmk-d', 'comp-cmk-01', 'D', 'Shift D (08:30 AM - 06:00 PM)', '08:30 AM', '06:00 PM', '07:30 AM', '9.5 hrs', 'active', NOW(3), NOW(3)),
('shift-cmk-f', 'comp-cmk-01', 'F', 'Shift F (09:00 AM - 06:00 PM)', '09:00 AM', '06:00 PM', '06:00 AM', '9.0 hrs', 'active', NOW(3), NOW(3)),
('shift-cmk-o', 'comp-cmk-01', 'O', 'Shift O (09:00 AM - 06:30 PM)', '09:00 AM', '06:30 PM', '07:00 AM', '9.5 hrs', 'active', NOW(3), NOW(3)),
('shift-cmk-sp', 'comp-cmk-01', 'SP', 'Shift SP (08:30 AM - 05:30 PM)', '08:30 AM', '05:30 PM', '07:30 AM', '9.0 hrs', 'active', NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `name`=VALUES(`name`), `inTime`=VALUES(`inTime`), `outTime`=VALUES(`outTime`), `cutoffTime`=VALUES(`cutoffTime`), `workingHours`=VALUES(`workingHours`);

-- --------------------------------------------------------
-- Table structure for documents (Compliance, KYC & Proofs)
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS `documents` (
  `id` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `companyId` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employeeId` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `category` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `subCategory` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `filePath` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `fileSize` int NOT NULL,
  `mimeType` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `verificationStatus` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pending',
  `verifiedAt` datetime(3) DEFAULT NULL,
  `verifiedBy` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `uploadedBy` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `documents_companyId_idx` (`companyId`),
  KEY `documents_employeeId_idx` (`employeeId`),
  KEY `documents_category_idx` (`category`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
-- [END OF PRODUCTION DUMP]
