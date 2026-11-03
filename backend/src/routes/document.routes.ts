import { Router } from 'express';
import { DocumentController } from '../controllers/document.controller.js';
import { EmployeeDocumentController } from '../controllers/employeeDocument.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';
import { uploadMiddleware } from '../middleware/upload.middleware.js';

const router = Router();

router.use(authenticate);

// List, download, and view documents
router.get('/types', EmployeeDocumentController.listTypes);
router.get('/', DocumentController.index);
router.get('/:id/download', DocumentController.download);
router.get('/:id/view', DocumentController.view);

// Upload document (file multipart with 10MB limit)
router.post('/upload', uploadMiddleware.single('file'), DocumentController.upload);

// Verify and delete documents (HR & Admin only)
router.patch('/:id/verify', authorize(['super_admin', 'hr_manager']), DocumentController.verify);
router.delete('/:id', authorize(['super_admin', 'hr_manager']), DocumentController.destroy);

// Dynamic Document Template Generation (HR & Admin only)
router.post('/generate-letter', authorize(['super_admin', 'hr_manager']), DocumentController.generateLetter);

export default router;
