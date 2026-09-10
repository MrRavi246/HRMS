import { Router } from 'express';
import { PayrollController } from '../controllers/payroll.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/payslips', PayrollController.getPayslips);

export default router;
