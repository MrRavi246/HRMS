import { Router } from 'express';
import { PayrollController } from '../controllers/payroll.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

// Payslip queries
router.get('/payslips', PayrollController.getPayslips);
router.get('/payslips/:id', PayrollController.getPayslipById);

// Salary calculation & execution
router.post('/generate', PayrollController.generate);
router.post('/disburse', PayrollController.disburse);

// Analytics & Reports
router.get('/summary', PayrollController.getSummary);
router.get('/diwali-bonus', PayrollController.getDiwaliBonusSummary);

// Salary Structure Management
router.get('/structure/:employeeId', PayrollController.getSalaryStructure);
router.put('/structure/:employeeId', PayrollController.updateSalaryStructure);

export default router;
