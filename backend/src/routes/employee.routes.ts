import { Router } from 'express';
import { EmployeeController } from '../controllers/employee.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/', EmployeeController.index);
router.get('/:id', EmployeeController.show);
router.put('/:id', EmployeeController.update);
router.put('/:id/compensation', authorize(['super_admin', 'hr_manager']), EmployeeController.updateCompensation);
router.put('/:id/workplace', authorize(['super_admin', 'hr_manager']), EmployeeController.updateWorkingSite);
router.delete('/:id', authorize(['super_admin', 'hr_manager']), EmployeeController.delete);

export default router;
