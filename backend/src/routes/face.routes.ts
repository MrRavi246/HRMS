import { Router } from 'express';
import multer from 'multer';
import { FaceController } from '../controllers/face.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

// Memory storage for fast in-memory image processing without writing temp files to disk
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit for high-res face photos
  },
});

/**
 * Public/Kiosk endpoints (authenticated via device token or kiosk secret)
 */

// Kiosk Attendance Punch: Matches face & auto-clocks IN/OUT in real time
router.post('/match-punch', upload.single('face'), FaceController.matchAndPunch);

// Face Match only (used in Admin Enrollment to verify face uniqueness/existing user)
router.post('/match', upload.single('face'), FaceController.match);

// Kiosk Device Registration: Issues 365-day device token using Admin PIN
router.post('/kiosk/register', FaceController.registerKiosk);

/**
 * Admin Enrollment endpoints (authenticated with JWT or Kiosk Device Token)
 */
// Enroll face for an existing employee
router.post('/enroll', upload.single('face'), FaceController.enroll);

// Fast Provisioning: Create a new employee and link their face immediately
router.post('/employee/create-and-enroll', upload.single('face'), FaceController.createEmployeeAndEnroll);

// Remove face enrollment for an employee
router.delete('/enroll/:employeeId', FaceController.unenroll);

// List all enrolled employees with face biometric status
router.get('/enrolled', FaceController.getEnrolled);

// List company employees for kiosk directory selection & face linking
router.get('/employees', FaceController.listEmployees);

export default router;

