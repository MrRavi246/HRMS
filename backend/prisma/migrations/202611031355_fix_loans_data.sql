-- ==============================================================================
-- Migration: 202611031355_fix_loans_data.sql
-- Purpose:   Align company loans portfolio with verified 3 running loans ledger
-- Tables:    loans, _backup_loans_20261103
-- How to run:
--   UP:   mysql -u root cmk_hrms < backend/prisma/migrations/202611031355_fix_loans_data.sql
--   DOWN: Execute the DOWN section at the bottom of this file
-- ==============================================================================

-- ==============================================================================
-- UP MIGRATION
-- ==============================================================================

-- 1. Create backup table and snapshot existing loans before any modification
CREATE TABLE IF NOT EXISTS `_backup_loans_20261103` AS 
SELECT * FROM `loans`;

-- 2. Clean existing seed/stale loan rows for company comp-cmk-01 safely
DELETE FROM `loans` WHERE `companyId` = 'comp-cmk-01';

-- 3. Insert the 3 verified active running loans
-- Loan 1: Personal Loan - Principal ₹15,000, Recovered ₹12,000, Balance ₹3,000, EMI ₹2,500
INSERT INTO `loans` (
  `id`,
  `companyId`,
  `employeeId`,
  `loanType`,
  `amount`,
  `monthlyEmi`,
  `tenureMonths`,
  `paidMonths`,
  `totalPaid`,
  `balanceAmount`,
  `status`,
  `disbursedDate`,
  `reason`,
  `createdAt`,
  `updatedAt`
) VALUES (
  'loan-cmk-run-001',
  'comp-cmk-01',
  'emp-cmk-100',
  'personal',
  15000,
  2500,
  6,
  4,
  12000,
  3000,
  'active',
  '2026-06-01 00:00:00',
  'Personal & Household Assistance',
  NOW(),
  NOW()
);

-- Loan 2: Festival Advance - Principal ₹10,000, Recovered ₹8,000, Balance ₹2,000, EMI ₹2,000
INSERT INTO `loans` (
  `id`,
  `companyId`,
  `employeeId`,
  `loanType`,
  `amount`,
  `monthlyEmi`,
  `tenureMonths`,
  `paidMonths`,
  `totalPaid`,
  `balanceAmount`,
  `status`,
  `disbursedDate`,
  `reason`,
  `createdAt`,
  `updatedAt`
) VALUES (
  'loan-cmk-run-002',
  'comp-cmk-01',
  'emp-cmk-10003',
  'festival_advance',
  10000,
  2000,
  5,
  4,
  8000,
  2000,
  'active',
  '2026-06-15 00:00:00',
  'Diwali Festival Advance',
  NOW(),
  NOW()
);

-- Loan 3: Emergency Advance - Principal ₹8,000, Recovered ₹5,000, Balance ₹3,000, EMI ₹1,500
INSERT INTO `loans` (
  `id`,
  `companyId`,
  `employeeId`,
  `loanType`,
  `amount`,
  `monthlyEmi`,
  `tenureMonths`,
  `paidMonths`,
  `totalPaid`,
  `balanceAmount`,
  `status`,
  `disbursedDate`,
  `reason`,
  `createdAt`,
  `updatedAt`
) VALUES (
  'loan-cmk-run-003',
  'comp-cmk-01',
  'emp-cmk-10004',
  'emergency',
  8000,
  1500,
  6,
  3,
  5000,
  3000,
  'active',
  '2026-07-01 00:00:00',
  'Medical & Emergency Assistance',
  NOW(),
  NOW()
);

-- ==============================================================================
-- DOWN MIGRATION (ROLLBACK)
-- ==============================================================================
/*
DELETE FROM `loans` WHERE `id` IN ('loan-cmk-run-001', 'loan-cmk-run-002', 'loan-cmk-run-003');
INSERT INTO `loans` SELECT * FROM `_backup_loans_20261103` 
ON DUPLICATE KEY UPDATE 
  `amount` = VALUES(`amount`),
  `monthlyEmi` = VALUES(`monthlyEmi`),
  `totalPaid` = VALUES(`totalPaid`),
  `balanceAmount` = VALUES(`balanceAmount`),
  `status` = VALUES(`status`);
DROP TABLE IF EXISTS `_backup_loans_20261103`;
*/

