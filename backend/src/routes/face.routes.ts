import { Router } from 'express';
import multer from 'multer';
import { FaceController } from '../controllers/face.controller.js';
import { authenticateFaceClient, authorizeFaceRoles } from '../middleware/faceAuth.middleware.js';
import { faceMatchLimiter, faceEnrollLimiter, kioskRegisterLimiter } from '../middleware/rateLimiter.js';

const router = Router();

// Memory storage for fast in-memory image processing without writing temp files to disk
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit for high-res face photos
  },
});

const ALLOWED_FACE_ROLES = ['kiosk_device', 'super_admin', 'admin', 'hr_manager', 'hr_executive'];

/**
 * Kiosk Device Registration
 * Authenticated via Admin PIN + Explicit Company Identifier (Rate-limited to prevent brute-force)
 */
router.post(
  '/kiosk/register',
  kioskRegisterLimiter,
  FaceController.registerKiosk
);

/**
 * Attendance Punch Endpoints
 * Authenticated via Kiosk Device Token or Authorized HR/Admin JWT
 */

// Kiosk Attendance Punch: Matches face & auto-clocks IN/OUT in real time
router.post(
  '/match-punch',
  faceMatchLimiter,
  authenticateFaceClient,
  authorizeFaceRoles(...ALLOWED_FACE_ROLES),
  upload.single('face'),
  FaceController.matchAndPunch
);

// Face Match only (used in Admin Enrollment to verify face uniqueness/existing user)
router.post(
  '/match',
  faceMatchLimiter,
  authenticateFaceClient,
  authorizeFaceRoles(...ALLOWED_FACE_ROLES),
  upload.single('face'),
  FaceController.match
);

// Validate single face sample without enrolling (used during guided capture steps)
router.post(
  '/validate-sample',
  faceMatchLimiter,
  authenticateFaceClient,
  authorizeFaceRoles(...ALLOWED_FACE_ROLES),
  upload.single('face'),
  FaceController.validateSample
);

/**
 * Face Enrollment & Management Endpoints
 * Authenticated via Kiosk Device Token (in admin mode) or Authorized HR/Admin JWT
 */

// Enroll face for an existing employee
router.post(
  '/enroll',
  faceEnrollLimiter,
  authenticateFaceClient,
  authorizeFaceRoles(...ALLOWED_FACE_ROLES),
  upload.fields([
    { name: 'face', maxCount: 1 },
    { name: 'front', maxCount: 1 },
    { name: 'left', maxCount: 1 },
    { name: 'right', maxCount: 1 },
    { name: 'variation', maxCount: 1 },
    { name: 'additionalImages', maxCount: 4 },
  ]),
  FaceController.enroll
);

// Fast Provisioning: Create a new employee and link their face immediately
router.post(
  '/employee/create-and-enroll',
  faceEnrollLimiter,
  authenticateFaceClient,
  authorizeFaceRoles(...ALLOWED_FACE_ROLES),
  upload.fields([
    { name: 'face', maxCount: 1 },
    { name: 'front', maxCount: 1 },
    { name: 'left', maxCount: 1 },
    { name: 'right', maxCount: 1 },
    { name: 'variation', maxCount: 1 },
    { name: 'additionalImages', maxCount: 4 },
  ]),
  FaceController.createEmployeeAndEnroll
);

// Remove face enrollment for an employee
router.delete(
  '/enroll/:employeeId',
  authenticateFaceClient,
  authorizeFaceRoles(...ALLOWED_FACE_ROLES),
  FaceController.unenroll
);

// List all enrolled employees with face biometric status (without exposing raw descriptors)
router.get(
  '/enrolled',
  authenticateFaceClient,
  authorizeFaceRoles(...ALLOWED_FACE_ROLES),
  FaceController.getEnrolled
);

// List company employees for kiosk directory selection & face linking
router.get(
  '/employees',
  authenticateFaceClient,
  authorizeFaceRoles(...ALLOWED_FACE_ROLES),
  FaceController.listEmployees
);

// Get face kiosk enrollment summary & metrics for HR / Admin dashboards
router.get(
  '/summary',
  authenticateFaceClient,
  authorizeFaceRoles(...ALLOWED_FACE_ROLES),
  FaceController.getSummary
);

// Fallback identification: Code + PIN punch when face recognition is unavailable
router.post(
  '/fallback-punch',
  faceMatchLimiter,
  authenticateFaceClient,
  authorizeFaceRoles(...ALLOWED_FACE_ROLES),
  FaceController.fallbackPunch
);

// Audit biometric database for duplicate or high-risk embeddings
router.get(
  '/audit-biometrics',
  authenticateFaceClient,
  authorizeFaceRoles(...ALLOWED_FACE_ROLES),
  FaceController.auditBiometrics
);

// Safely clean up duplicate/synthetic enrollments (keeps employee records intact)
router.post(
  '/cleanup-duplicate-enrollments',
  authenticateFaceClient,
  authorizeFaceRoles(...ALLOWED_FACE_ROLES),
  FaceController.cleanupDuplicateEnrollments
);

// Punch review: list punches with low confidence or ambiguous margins
router.get(
  '/punch-review',
  authenticateFaceClient,
  authorizeFaceRoles(...ALLOWED_FACE_ROLES),
  FaceController.getPunchReview
);

// Reassign false punch to correct employee or delete
router.post(
  '/reassign-punch',
  authenticateFaceClient,
  authorizeFaceRoles(...ALLOWED_FACE_ROLES),
  FaceController.reassignPunch
);

export default router;
