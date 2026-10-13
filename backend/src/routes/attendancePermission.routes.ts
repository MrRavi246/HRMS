import { Router } from 'express';
import { AttendancePermissionController } from '../controllers/attendancePermission.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

router.use(authenticate);

// Employee balance & pending hours for early going (2 allowed) and late coming (3 allowed)
router.get('/my-balance', AttendancePermissionController.getMyBalance);

// Apply for Early Going or Late Coming
router.post('/apply', AttendancePermissionController.apply);

// List permissions (filtered by role / permissions)
router.get('/', AttendancePermissionController.list);

// Approve or reject permission request (HR / Manager / Super Admin)
router.patch(
  '/:id/status',
  authorize(['super_admin', 'hr_manager', 'department_manager']),
  AttendancePermissionController.updateStatus
);

// Cancel / delete pending request
router.delete('/:id', AttendancePermissionController.delete);

export default router;
