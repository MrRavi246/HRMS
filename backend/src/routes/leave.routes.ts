import { Router } from 'express';
import { LeaveController } from '../controllers/leave.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { applyLeaveSchema, updateLeaveStatusSchema } from '../validators/leave.validator.js';

const router = Router();

router.use(authenticate);

router.get('/balances', LeaveController.getBalances);
router.get('/requests', LeaveController.getRequests);
router.post('/apply', validate(applyLeaveSchema), LeaveController.apply);
router.patch(
  '/requests/:id/status',
  authorize(['super_admin', 'hr_manager', 'department_manager']),
  validate(updateLeaveStatusSchema),
  LeaveController.updateStatus
);

export default router;
