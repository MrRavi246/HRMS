import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { BonusController } from '../controllers/bonus.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';
const router = Router();
const memoryUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024, // 10 MB max
    },
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const validExtensions = ['.xlsx', '.xls', '.csv'];
        if (validExtensions.includes(ext) || file.mimetype.includes('sheet') || file.mimetype.includes('excel') || file.mimetype.includes('csv')) {
            cb(null, true);
        }
        else {
            cb(new Error('Invalid format. Please upload an Excel (.xlsx, .xls) or CSV file.'));
        }
    },
});
router.use(authenticate);
// Download bonus template formatted as 26 BONUS.xlsx
router.get('/template', authorize(['super_admin', 'hr_manager']), BonusController.downloadTemplate);
// Bonus list for register
router.get('/list', authorize(['super_admin', 'hr_manager']), BonusController.getBonusList);
// Upload & scan bonus file for diff changes preview
router.post('/scan', authorize(['super_admin', 'hr_manager']), memoryUpload.single('file'), BonusController.scanBonus);
// Confirm & apply bonus changes
router.post('/apply', authorize(['super_admin', 'hr_manager']), BonusController.applyBonus);
export default router;
