import { Router } from 'express';
import { DocumentController } from '../controllers/document.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';
import { uploadMiddleware } from '../middleware/upload.middleware.js';

const router = Router();

router.use(authenticate);

// List and download documents
router.get('/', DocumentController.index);
router.get('/:id/download', DocumentController.download);

// Upload document (file multipart with 10MB limit)
router.post('/upload', uploadMiddleware.single('file'), DocumentController.upload);

// Dynamic Document Template Generation (HR & Admin only)
router.post('/generate-letter', authorize(['super_admin', 'hr_manager']), DocumentController.generateLetter);

export default router;
