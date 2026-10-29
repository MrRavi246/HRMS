import { Router } from 'express';
import { EmployeeController } from '../controllers/employee.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

import { EmployeeMasterController } from '../controllers/employeeMaster.controller.js';

const router = Router();

// Public employee photo endpoint — placed before authenticate so standard <img> tags can load & cache photos
router.get('/:id/photo', EmployeeController.getPhoto);

router.use(authenticate);

router.get('/', EmployeeController.index);
router.get('/probation', authorize(['super_admin', 'hr_manager', 'department_manager']), EmployeeController.getProbation);
router.get('/:id', EmployeeController.show);
router.put('/:id', EmployeeController.update);
router.patch('/:id', EmployeeController.update);
router.get('/:id/master', EmployeeMasterController.show);
router.put('/:id/master', EmployeeMasterController.update);
router.patch('/:id/master', EmployeeMasterController.update);
router.get('/:id/id-card', EmployeeController.getIdCard);
router.put('/:id/compensation', authorize(['super_admin', 'hr_manager']), EmployeeController.updateCompensation);
router.patch('/:id/compensation', authorize(['super_admin', 'hr_manager']), EmployeeController.updateCompensation);
router.put('/:id/workplace', authorize(['super_admin', 'hr_manager']), EmployeeController.updateWorkingSite);
router.patch('/:id/workplace', authorize(['super_admin', 'hr_manager']), EmployeeController.updateWorkingSite);
router.post('/:id/confirm', authorize(['super_admin', 'hr_manager']), EmployeeController.confirm);
router.post('/:id/extend-probation', authorize(['super_admin', 'hr_manager']), EmployeeController.extendProbation);
router.post('/:id/reset-password', authorize(['super_admin', 'hr_manager']), EmployeeController.resetPassword);
router.post('/:id/exit', authorize(['super_admin', 'hr_manager']), EmployeeController.exitEmployee);
router.delete('/:id', authorize(['super_admin', 'hr_manager']), EmployeeController.delete);

export default router;

