import { Router } from 'express';
import { HolidayController } from '../controllers/holiday.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get holidays (Employees automatically receive branch-scoped calendar; HR/Admin can inspect any branch)
router.get('/', HolidayController.getHolidays);

// Management routes restricted to Super Admin & HR Operations Manager
router.post('/', authorize(['super_admin', 'hr_manager']), HolidayController.createHoliday);
router.post('/bulk', authorize(['super_admin', 'hr_manager']), HolidayController.bulkImport);
router.delete('/:id', authorize(['super_admin', 'hr_manager']), HolidayController.deleteHoliday);

export default router;
