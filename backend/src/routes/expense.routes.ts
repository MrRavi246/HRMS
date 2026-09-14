import { Router } from 'express';
import { ExpenseController } from '../controllers/expense.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/', ExpenseController.getClaims);
router.post('/claim', ExpenseController.submit);
router.patch('/:id/status', authorize(['super_admin', 'hr_manager', 'department_manager']), ExpenseController.updateStatus);

export default router;
