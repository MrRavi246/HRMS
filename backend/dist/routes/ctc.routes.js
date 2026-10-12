import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { CtcController } from '../controllers/ctc.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';
const router = Router();
// In-memory Multer for instant parsing of spreadsheets up to 5MB
const memoryUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB max
    },
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const validExtensions = ['.xlsx', '.xls', '.csv'];
        const validMimes = [
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'application/vnd.ms-excel',
            'text/csv',
            'application/csv',
            'application/octet-stream',
        ];
        if (validExtensions.includes(ext) || validMimes.includes(file.mimetype)) {
            cb(null, true);
        }
        else {
            cb(new Error('Invalid file format. Please upload an Excel (.xlsx, .xls) or CSV (.csv) file.'));
        }
    },
});
router.use(authenticate);
// Endpoint 3: Download template (HR & Admin)
router.get('/bulk-upload/template', authorize(['super_admin', 'admin', 'hr_manager']), CtcController.downloadTemplate);
// Endpoint 1: Upload & Scan (HR & Admin)
router.post('/bulk-upload/scan', authorize(['super_admin', 'admin', 'hr_manager']), memoryUpload.single('file'), CtcController.scanBulkCtc);
// Endpoint 2: Confirm & Apply (HR & Admin)
router.post('/bulk-upload/apply', authorize(['super_admin', 'admin', 'hr_manager']), CtcController.applyBulkCtc);
export default router;
