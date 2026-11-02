import { Router } from 'express';
import { PayrollController } from '../controllers/payroll.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

router.use(authenticate);

// Payslip queries (ownership guarded in controller)
router.get('/payslips', PayrollController.getPayslips);
router.get('/payslips/:id', PayrollController.getPayslipById);

// Salary calculation & execution (HR & Admin only)
router.post('/generate', authorize(['super_admin', 'hr_manager']), PayrollController.generate);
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

export default router;
