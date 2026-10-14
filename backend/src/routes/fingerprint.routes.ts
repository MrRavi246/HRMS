import { Router } from 'express';
import { FingerprintController } from '../controllers/fingerprint.controller.js';
import { authenticateFaceClient, authorizeFaceRoles } from '../middleware/faceAuth.middleware.js';
import { faceMatchLimiter, faceEnrollLimiter } from '../middleware/rateLimiter.js';

const router = Router();
const ALLOWED_BIOMETRIC_ROLES = ['kiosk_device', 'super_admin', 'admin', 'hr_manager', 'hr_executive'];

/**
 * Fingerprint Attendance Match & Punch (1:N)
 */
router.post(
  '/match-punch',
  faceMatchLimiter,
  authenticateFaceClient,
  authorizeFaceRoles(...ALLOWED_BIOMETRIC_ROLES),
  FingerprintController.matchAndPunch
);

/**
 * Fingerprint Match Check (1:N or 1:1 validation)
 */
router.post(
  '/match',
  faceMatchLimiter,
  authenticateFaceClient,
  authorizeFaceRoles(...ALLOWED_BIOMETRIC_ROLES),
  FingerprintController.match
);

/**
 * Enroll Fingerprint (Stores encrypted ISO template with consent)
 */
router.post(
  '/enroll',
  faceEnrollLimiter,
  authenticateFaceClient,
  authorizeFaceRoles(...ALLOWED_BIOMETRIC_ROLES),
  FingerprintController.enroll
);

/**
 * Delete / Revoke Fingerprint Enrollment
 */
router.delete(
  '/enroll/:employeeId',
  authenticateFaceClient,
  authorizeFaceRoles(...ALLOWED_BIOMETRIC_ROLES),
  FingerprintController.unenroll
);

/**
 * List Enrolled Employees
 */
router.get(
  '/enrolled',
  authenticateFaceClient,
  authorizeFaceRoles(...ALLOWED_BIOMETRIC_ROLES),
  FingerprintController.getEnrolled
);

/**
 * Fingerprint Enrollment Summary Metrics
 */
router.get(
  '/summary',
  authenticateFaceClient,
  authorizeFaceRoles(...ALLOWED_BIOMETRIC_ROLES),
  FingerprintController.getSummary
);

export default router;
