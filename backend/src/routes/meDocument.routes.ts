import { Router } from 'express';
import { EmployeeDocumentController } from '../controllers/employeeDocument.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { employeeDocumentUpload } from '../middleware/employeeDocumentUpload.middleware.js';

const router = Router();

router.use(authenticate);

// Shortcut routes for logged in employee documents (/me/documents)
router.get('/', EmployeeDocumentController.index);
router.post('/', employeeDocumentUpload.single('file'), EmployeeDocumentController.upload);
router.put('/:docId', employeeDocumentUpload.single('file'), EmployeeDocumentController.replace);
router.delete('/:docId', EmployeeDocumentController.destroy);
router.get('/:docId/download', EmployeeDocumentController.download);

export default router;

