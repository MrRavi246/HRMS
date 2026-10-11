-- ====================================================================================
-- CMK HRMS: Face Kiosk Scanning & Accuracy Patch
-- Target Database: u287223531_cmk (Hostinger phpMyAdmin / MySQL)
--
-- FIXES:
--  1. Fixes "Face Not Enrolled" false rejection on Kiosk App:
--     Lowers confidence threshold from 0.75 -> 0.65 for all face enrollments
--     to match calibrated SFace ONNX genuine biometric distribution (0.65 - 0.95).
--  2. Cleans up stale dummy seed face enrollments (stock Unsplash avatar photos)
--     so employees who never had real camera photos can be properly enrolled
--     via Kiosk Admin Panel (PIN: 1234) or Web HRMS.
-- ====================================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- 1. Calibrate match threshold to 0.65 for all genuine enrolled faces
-- (SFace cosine similarity for genuine matches is 0.65-0.95; impostors <= 0.1766)
UPDATE `face_enrollments` 
SET `confidenceThreshold` = 0.65 
WHERE `confidenceThreshold` > 0.65;

-- 2. Remove dummy seed enrollments with stock Unsplash avatars
-- (These profiles contain stock photos of a model, NOT real employee faces,
-- which caused the kiosk to report "Face Not Enrolled" when the real employee scanned)
DELETE FROM `face_enrollments` 
WHERE `facePhotoUrl` IS NULL 
   OR `facePhotoUrl` LIKE '%unsplash.com%';

SET FOREIGN_KEY_CHECKS = 1;

SELECT 
  COUNT(*) AS total_genuine_enrolled,
  MIN(`confidenceThreshold`) AS min_threshold,
  MAX(`confidenceThreshold`) AS max_threshold
FROM `face_enrollments`;
