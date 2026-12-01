import { Router } from 'express';
import { LoanController } from '../controllers/loan.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/', LoanController.getLoans);
router.get('/summary', authorize(['super_admin', 'hr_manager']), LoanController.getSummary);
router.get('/:id/installments', LoanController.getInstallments);
router.get('/:id', LoanController.getLoanById);
router.post('/apply', authorize(['super_admin', 'hr_manager']), LoanController.apply);
router.patch('/:id/emi', authorize(['super_admin', 'hr_manager']), LoanController.updateEmi);
router.patch('/:id/status', authorize(['super_admin', 'hr_manager']), LoanController.updateStatus);
router.post('/:id/repay', authorize(['super_admin', 'hr_manager']), LoanController.manualRepayment);
router.delete('/:id', authorize(['super_admin', 'hr_manager']), LoanController.deleteLoan);

export default router;
