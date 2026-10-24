import { Router } from 'express';
import { LetterController } from '../controllers/letter.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

// All routes require authentication
router.use(authenticate);

// 1. Prefill letter details (HR only)
router.get('/prefill', authorize(['super_admin', 'hr_manager']), LetterController.prefillLetter);

// 2. Generate PDF letter (HR only)
router.post('/generate', authorize(['super_admin', 'hr_manager']), LetterController.generateLetter);

// 3. Letter generation history
router.get('/', authorize(['super_admin', 'hr_manager']), LetterController.getLetterHistory);

// 4. Secure letter download: HR, or the employee for their own Appointment / Confirmation letters
router.get('/:id/download', LetterController.downloadLetter);

export default router;
