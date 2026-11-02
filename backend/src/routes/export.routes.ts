import { Router } from 'express';
import { ExportController } from '../controllers/export.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

// Protect all export endpoints - HR and Super Admins only
router.use(authenticate, authorize(['super_admin', 'hr_manager']));

router.get('/employees', ExportController.exportEmployees);
router.get('/payroll/register', ExportController.exportPayrollRegister);
router.get('/payroll-register-csv', ExportController.exportPayrollRegister);
router.get('/payroll/neft', ExportController.exportNeftBatch);
router.get('/neft-batch', ExportController.exportNeftBatch);
router.get('/attendance', ExportController.exportAttendance);
router.get('/ctc-structure', ExportController.exportCtcStructure);
router.post('/ctc-structure', ExportController.exportCtcStructure);

export default router;
