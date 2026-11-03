import { Router } from 'express';
import { AppVersionController } from '../controllers/appVersion.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

/**
 * GET /api/v1/app/version
 * Public endpoint to verify app version and minimum supported release.
 * Accessible prior to user authentication.
 */
router.get('/version', AppVersionController.getPublicVersion);

/**
 * Admin management routes (accessible at /api/v1/app/admin/version)
 */
router.get('/admin/version', authenticate, authorize(['super_admin', 'hr_manager']), AppVersionController.getAdminVersions);
router.put('/admin/version', authenticate, authorize(['super_admin']), AppVersionController.updateAdminVersion);
router.post('/admin/version', authenticate, authorize(['super_admin']), AppVersionController.updateAdminVersion);

export default router;

