import { Router } from 'express';
import { AttendanceController } from '../controllers/attendance.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/', AttendanceController.index);
router.post('/punch', AttendanceController.punch);
router.post('/regularize', AttendanceController.regularize);
router.patch('/regularize/:id', authorize(['super_admin', 'hr_manager', 'department_manager']), AttendanceController.updateRegularization);
router.get('/today', AttendanceController.getToday);
router.get('/stats', authorize(['super_admin', 'hr_manager', 'department_manager']), AttendanceController.getStats);

export default router;
