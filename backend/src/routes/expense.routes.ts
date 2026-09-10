import { Router } from 'express';
import { ExpenseController } from '../controllers/expense.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { claimExpenseSchema } from '../validators/expense.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', ExpenseController.getClaims);
router.post('/claim', validate(claimExpenseSchema), ExpenseController.submit);

export default router;
