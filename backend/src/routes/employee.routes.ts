import { Router } from 'express';
import { EmployeeController } from '../controllers/employee.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

import { EmployeeMasterController } from '../controllers/employeeMaster.controller.js';
import { EmployeeDocumentController } from '../controllers/employeeDocument.controller.js';
import { employeeDocumentUpload } from '../middleware/employeeDocumentUpload.middleware.js';

const router = Router();

// Public employee photo endpoint — placed before authenticate so standard <img> tags can load & cache photos
router.get('/:id/photo', EmployeeController.getPhoto);

router.use(authenticate);

router.get('/', EmployeeController.index);
router.get('/eligible-managers', EmployeeController.getEligibleManagers);
router.get('/probation', authorize(['super_admin', 'hr_manager', 'department_manager']), EmployeeController.getProbation);
router.post('/bulk-mobile-punch', authorize(['super_admin', 'hr_manager']), EmployeeController.bulkUpdateMobilePunch);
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

// Employee Documents Management
router.get('/:id/documents', EmployeeDocumentController.index);
router.post('/:id/documents', employeeDocumentUpload.single('file'), EmployeeDocumentController.upload);
router.put('/:id/documents/:docId', employeeDocumentUpload.single('file'), EmployeeDocumentController.replace);
router.delete('/:id/documents/:docId', EmployeeDocumentController.destroy);
router.get('/:id/documents/:docId/download', EmployeeDocumentController.download);
router.patch('/:id/documents/:docId/verify', EmployeeDocumentController.verify);

export default router;

