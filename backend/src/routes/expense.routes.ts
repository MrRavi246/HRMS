import { Router } from 'express';
import { ExpenseController } from '../controllers/expense.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/', ExpenseController.getClaims);
router.post('/claim', ExpenseController.submit);
router.patch('/:id/status', ExpenseController.updateStatus);

export default router;
