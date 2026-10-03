import { Router } from 'express';
import { AttendanceController } from '../controllers/attendance.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

// Biometric Hardware Webhook / Direct Ingestion (Accepts hardware relay push)
router.post('/biometric-webhook', AttendanceController.biometricWebhook);

router.use(authenticate);

router.get('/', AttendanceController.index);
router.get('/monthly-summary', AttendanceController.getMonthlySummary);
router.post('/punch', AttendanceController.punch);
router.post('/regularize', AttendanceController.regularize);
router.patch('/regularize/:id', authorize(['super_admin', 'hr_manager', 'department_manager']), AttendanceController.updateRegularization);
router.get('/today', AttendanceController.getToday);
router.get('/my-stats', AttendanceController.getMyStats);
router.get('/stats', authorize(['super_admin', 'hr_manager', 'department_manager']), AttendanceController.getStats);
router.get('/yearly-trends', AttendanceController.getYearlyTrends);

// Super Admin & HR Biometric Device Log Synchronization
router.post('/biometric-sync', authorize(['super_admin', 'hr_manager']), AttendanceController.biometricSync);
router.post('/auto-close-day', authorize(['super_admin', 'hr_manager']), AttendanceController.autoCloseDay);

export default router;
