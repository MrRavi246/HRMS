import { Router } from 'express';
import { LoanController } from '../controllers/loan.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/', LoanController.getLoans);
router.post('/apply', LoanController.apply);
router.patch('/:id/status', LoanController.updateStatus);
router.get('/summary', LoanController.getSummary);

export default router;
