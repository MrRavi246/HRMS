import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

router.use(authenticate);
router.use(authorize(['super_admin', 'hr_manager']));

// Enterprise Audit Logs & Telemetry
router.get('/stats', AdminController.getAuditStats);
router.get('/export', AdminController.exportAuditLogs);
router.get('/:id', AdminController.getAuditLogDetail);
router.get('/', AdminController.getAuditLogs);

export default router;
