import { Router } from 'express';
import { EmployeeDocumentController } from '../controllers/employeeDocument.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/', EmployeeDocumentController.listTypes);
router.post('/', EmployeeDocumentController.createType);
router.put('/:id', EmployeeDocumentController.updateType);

export default router;

