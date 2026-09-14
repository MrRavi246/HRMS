import { Router } from 'express';
import { AttendanceController } from '../controllers/attendance.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/', AttendanceController.index);
router.post('/punch', AttendanceController.punch);
router.post('/regularize', AttendanceController.regularize);
router.patch('/regularize/:id', AttendanceController.updateRegularization);
router.get('/today', AttendanceController.getToday);
router.get('/stats', AttendanceController.getStats);

export default router;
