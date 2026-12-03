import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { PayrollController } from '../controllers/payroll.controller.js';
import { DailyWagePayrollController } from '../controllers/dailyWagePayroll.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';
const wageFileUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        if (['.xlsx', '.xls', '.csv'].includes(ext) ||
            file.mimetype.includes('sheet') ||
            file.mimetype.includes('excel') ||
            file.mimetype.includes('csv')) {
            cb(null, true);
        }
        else {
            cb(new Error('Invalid format. Upload .xlsx, .xls, or .csv.'));
        }
    },
});
const router = Router();
router.use(authenticate);
// Payslip queries (ownership guarded in controller)
router.get('/payslips', PayrollController.getPayslips);
router.get('/payslips/:id', PayrollController.getPayslipById);
// Salary calculation & execution (HR & Admin only)
router.post('/generate', authorize(['super_admin', 'hr_manager']), PayrollController.generate);
router.post('/regenerate/preview', authorize(['super_admin', 'hr_manager']), PayrollController.previewRegeneration);
router.post('/regenerate/apply', authorize(['super_admin', 'hr_manager']), PayrollController.applyRegeneration);
router.post('/disburse', authorize(['super_admin', 'hr_manager']), PayrollController.disburse);
// Analytics & Reports (HR & Admin only)
router.get('/summary', authorize(['super_admin', 'hr_manager']), PayrollController.getSummary);
router.get('/diwali-bonus', authorize(['super_admin', 'hr_manager']), PayrollController.getDiwaliBonusSummary);
// Salary Structure Management & Monthly CTC
router.post('/structure/preview', PayrollController.previewStructure);
router.post('/structure/monthly-override', authorize(['super_admin', 'hr_manager']), PayrollController.setMonthlyOverride);
router.post('/structures/recalculate', authorize(['super_admin', 'hr_manager']), PayrollController.recalculateStructures);
router.get('/structure/:employeeId', PayrollController.getSalaryStructure);
router.put('/structure/:employeeId', authorize(['super_admin', 'hr_manager']), PayrollController.updateSalaryStructure);
router.patch('/structure/:employeeId', authorize(['super_admin', 'hr_manager']), PayrollController.updateSalaryStructure);
// Daily-Wage Workers Policy, Sync, Live Preview, Options & Bulk Upload (HR & Admin only)
router.get('/workers/policy', authorize(['super_admin', 'hr_manager']), DailyWagePayrollController.getPolicy);
router.put('/workers/policy', authorize(['super_admin', 'hr_manager']), DailyWagePayrollController.updatePolicy);
router.post('/workers/sync-pay-type', authorize(['super_admin', 'hr_manager']), DailyWagePayrollController.syncPayType);
router.post('/daily-wage/preview', authorize(['super_admin', 'hr_manager']), DailyWagePayrollController.preview);
router.put('/daily-wage/rate', authorize(['super_admin', 'hr_manager']), DailyWagePayrollController.setRate);
router.post('/daily-wage/rate/bulk', authorize(['super_admin', 'hr_manager']), DailyWagePayrollController.bulkSetRate);
router.post('/daily-wage/copy-previous', authorize(['super_admin', 'hr_manager']), DailyWagePayrollController.copyPreviousWages);
router.put('/daily-wage/options', authorize(['super_admin', 'hr_manager']), DailyWagePayrollController.updateOptions);
router.post('/daily-wage/options/bulk', authorize(['super_admin', 'hr_manager']), DailyWagePayrollController.bulkUpdateOptions);
router.get('/daily-wage/bulk-upload/template', authorize(['super_admin', 'hr_manager']), DailyWagePayrollController.downloadBulkWageTemplate);
router.post('/daily-wage/bulk-upload/scan', authorize(['super_admin', 'hr_manager']), wageFileUpload.single('file'), DailyWagePayrollController.scanBulkWageUpload);
router.post('/daily-wage/bulk-upload/apply', authorize(['super_admin', 'hr_manager']), DailyWagePayrollController.applyBulkWageUpload);
// Spine Payroll Reconciliation (Preview -> Approve & Apply)
router.get('/reconcile/overrides', authorize(['super_admin', 'hr_manager']), PayrollController.getReconciliationOverrides);
router.get('/eligibility-summary', authorize(['super_admin', 'hr_manager']), PayrollController.getEligibilitySummary);
router.post('/reconcile/preview', authorize(['super_admin', 'hr_manager']), wageFileUpload.fields([
    { name: 'staffFile', maxCount: 1 },
    { name: 'workerFile', maxCount: 1 },
]), PayrollController.previewSpineReconciliation);
router.post('/reconcile/apply', authorize(['super_admin', 'hr_manager']), PayrollController.applySpineReconciliation);
export default router;
