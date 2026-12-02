import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { AttendanceController } from '../controllers/attendance.controller.js';
import { BulkAttendanceController } from '../controllers/bulkAttendance.controller.js';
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
// Biometric Hardware Webhook / Direct Ingestion (Accepts hardware relay push)
router.post('/biometric-webhook', AttendanceController.biometricWebhook);
router.use(authenticate);
// Bulk Attendance Management (Upload, Preview, Conflict Resolution, Apply, Report)
router.get('/bulk-upload/template', authorize(['super_admin', 'admin', 'hr_manager']), BulkAttendanceController.downloadTemplate);
router.post('/bulk-upload/scan', authorize(['super_admin', 'admin', 'hr_manager']), memoryUpload.single('file'), BulkAttendanceController.scanBulkAttendance);
router.post('/bulk-upload/apply', authorize(['super_admin', 'admin', 'hr_manager']), BulkAttendanceController.applyBulkAttendance);
router.get('/bulk-upload/report/:token', authorize(['super_admin', 'admin', 'hr_manager']), BulkAttendanceController.downloadReport);
router.get('/', AttendanceController.index);
router.get('/monthly-summary', AttendanceController.getMonthlySummary);
router.post('/punch', AttendanceController.punch);
router.post('/regularize', AttendanceController.regularize);
router.patch('/regularize/:id', authorize(['super_admin', 'hr_manager', 'department_manager']), AttendanceController.updateRegularization);
router.get('/today', AttendanceController.getToday);
router.get('/my-stats', AttendanceController.getMyStats);
router.get('/stats', authorize(['super_admin', 'hr_manager', 'department_manager']), AttendanceController.getStats);
// Super Admin & HR Attendance Direct Modification (Remarks Mandatory)
router.post('/modify', authorize(['super_admin', 'hr_manager']), AttendanceController.modifyAttendance);
router.put('/modify', authorize(['super_admin', 'hr_manager']), AttendanceController.modifyAttendance);
router.patch('/modify', authorize(['super_admin', 'hr_manager']), AttendanceController.modifyAttendance);
router.post('/modify-batch', authorize(['super_admin', 'hr_manager']), AttendanceController.modifyAttendanceBatch);
// Super Admin & HR Biometric Device Log Synchronization
router.post('/biometric-sync', authorize(['super_admin', 'hr_manager']), AttendanceController.biometricSync);
router.post('/auto-close-day', authorize(['super_admin', 'hr_manager']), AttendanceController.autoCloseDay);
// HR & Department Manager: missed punch-out list for resolution
router.get('/missed-punch-outs', authorize(['super_admin', 'hr_manager', 'department_manager']), AttendanceController.getMissedPunchOuts);
export default router;
