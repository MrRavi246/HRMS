-- ===================================================================================
-- PRODUCTION SAFE CLEANUP SCRIPT: REMOVE SAMPLE ATTENDANCE RECORDS ONLY
-- Target Database: cmk_hrms (Hostinger MySQL / Production Cloud)
--
-- PURPOSE:
-- 1. Purges synthetic/mock attendance records generated during development.
-- 2. Preserves genuine Biometric Machine and Mobile GPS punches.
-- 3. STRICTLY PRESERVES all 110 Employee profiles, Users, and CTC Salary Structures.
-- ===================================================================================

-- STEP 1: PRE-CHECK RECORD COUNTS (Run this first to verify data integrity)
SELECT '--- PRE-CLEANUP VALIDATION ---' AS Status;
SELECT 'Total Employees' AS Entity, COUNT(*) AS Count FROM `employees`
UNION ALL
SELECT 'Total Salary Structures (CTC)', COUNT(*) FROM `salary_structures`
UNION ALL
SELECT 'Total Users', COUNT(*) FROM `users`
UNION ALL
SELECT 'Total Attendances Before Cleanup', COUNT(*) FROM `attendances`;

-- STEP 2: PURGE SYNTHETIC/SAMPLE ATTENDANCE RECORDS ONLY
-- (Note: Preserves real mobile punches and biometric sync agent records)
-- If you want to remove ALL legacy sample attendance while preserving future punches:
DELETE FROM `attendances`
WHERE (
    `regularizationReason` IS NULL 
    OR `regularizationReason` NOT LIKE '%"source":"biometric"%'
)
AND (
    `regularizationReason` IS NULL 
    OR `regularizationReason` NOT LIKE '%"source":"mobile"%'
)
AND `location` NOT LIKE '%Biometric%'
AND `location` NOT LIKE '%Mobile%'
AND `location` NOT LIKE '%GPS%';

-- OPTIONAL: If you want to completely clean the attendances table to a pristine 0
-- so that ONLY fresh punches from the Sync Agent and Mobile App are stored:
-- TRUNCATE TABLE `attendances`;
-- (Safe to run: will NOT touch employees or salary_structures)

-- STEP 3: POST-CHECK RECORD COUNTS (Verify employees and CTC are intact)
SELECT '--- POST-CLEANUP CONFIRMATION ---' AS Status;
SELECT 'Total Employees (Must be preserved)' AS Entity, COUNT(*) AS Count FROM `employees`
UNION ALL
SELECT 'Total Salary Structures CTC (Must be preserved)', COUNT(*) FROM `salary_structures`
UNION ALL
SELECT 'Total Users (Must be preserved)', COUNT(*) FROM `users`
UNION ALL
SELECT 'Total Real Attendances Remaining', COUNT(*) FROM `attendances`;
