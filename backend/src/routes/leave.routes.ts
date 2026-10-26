import { Router } from 'express';
import multer from 'multer';
import { LeaveController } from '../controllers/leave.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { applyLeaveSchema, updateLeaveStatusSchema, validateLeaveSchema } from '../validators/leave.validator.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
});

router.use(authenticate);

// Leave balance and requests
router.get('/balances', LeaveController.getBalances);
router.get('/requests', LeaveController.getRequests);

// Dry-run live validation
router.post('/validate', validate(validateLeaveSchema), LeaveController.validate);

// Leave application
router.post('/apply', validate(applyLeaveSchema), LeaveController.apply);

// Leave status approval / rejection / cancellation
router.patch(
  '/requests/:id/status',
  validate(updateLeaveStatusSchema),
  LeaveController.updateStatus
);

// Bulk leave balance upload (Super Admin & HR Manager only)
router.get(
  '/bulk-upload/template',
  authorize(['super_admin', 'hr_manager']),
  LeaveController.downloadTemplate
);

router.post(
  '/bulk-upload/scan',
  authorize(['super_admin', 'hr_manager']),
  upload.single('file'),
  LeaveController.scanBulkUpload
);

router.post(
  '/bulk-upload/apply',
  authorize(['super_admin', 'hr_manager']),
  LeaveController.applyBulkUpload
);

// Single employee manual adjustment
router.post(
  '/adjust',
  authorize(['super_admin', 'hr_manager']),
  LeaveController.adjustSingle
);

// Adjustment history
router.get(
  '/adjustments',
  authorize(['super_admin', 'hr_manager']),
  LeaveController.getAdjustments
);

export default router;
