import { Router } from 'express';
import { AttendanceController } from '../controllers/attendance.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { punchAttendanceSchema, regularizeAttendanceSchema } from '../validators/attendance.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', AttendanceController.index);
router.post('/punch', validate(punchAttendanceSchema), AttendanceController.punch);
router.post('/regularize', validate(regularizeAttendanceSchema), AttendanceController.regularize);

export default router;
