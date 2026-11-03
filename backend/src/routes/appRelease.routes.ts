import { Router } from 'express';
import { AppVersionController } from '../controllers/appVersion.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

// Public version check
router.get('/version', AppVersionController.getPublicVersion);

// Admin-only update
router.put('/version', authenticate, authorize(['super_admin']), AppVersionController.updateAdminVersion);

export default router;
