import { Router } from 'express';
import { HolidayController } from '../controllers/holiday.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';
import multer from 'multer';
import path from 'path';
const memoryUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024, // 10 MB max
    },
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const validExtensions = ['.xlsx', '.xls', '.csv'];
        if (validExtensions.includes(ext) ||
            file.mimetype.includes('sheet') ||
            file.mimetype.includes('excel') ||
            file.mimetype.includes('csv')) {
            cb(null, true);
        }
        else {
            cb(new Error('Invalid format. Please upload an Excel (.xlsx, .xls) or CSV file.'));
        }
    },
});
const router = Router();
// All routes require authentication
router.use(authenticate);
// Get holidays (Employees automatically receive branch-scoped calendar; HR/Admin can inspect any branch)
router.get('/', HolidayController.getHolidays);
// Management routes restricted to Super Admin & HR Operations Manager
router.post('/', authorize(['super_admin', 'hr_manager']), HolidayController.createHoliday);
router.post('/bulk', authorize(['super_admin', 'hr_manager']), HolidayController.bulkImport);
// Bulk upload with preview diff
router.get('/bulk-upload/template', authorize(['super_admin', 'hr_manager']), HolidayController.downloadTemplate);
router.post('/bulk-upload/scan', authorize(['super_admin', 'hr_manager']), memoryUpload.single('file'), HolidayController.scanBulk);
router.post('/bulk-upload/apply', authorize(['super_admin', 'hr_manager']), HolidayController.applyBulk);
router.delete('/:id', authorize(['super_admin', 'hr_manager']), HolidayController.deleteHoliday);
export default router;
