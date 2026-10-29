import { Router } from 'express';
import { EmployeeMasterController } from '../controllers/employeeMaster.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

router.use(authenticate);

// HR Tracker: list all employees with pending items, completion %, filters
router.get('/pending-tracker', authorize(['super_admin', 'hr_manager', 'department_manager']), EmployeeMasterController.getPendingTracker);

// Verification and reminder endpoints for HR
router.post('/:id/verify', authorize(['super_admin', 'hr_manager']), EmployeeMasterController.verify);
router.post('/:id/remind', authorize(['super_admin', 'hr_manager']), EmployeeMasterController.remind);

// Single master dossier operations
router.get('/:id', EmployeeMasterController.show);
router.put('/:id', EmployeeMasterController.update);
router.patch('/:id', EmployeeMasterController.update);

export default router;
