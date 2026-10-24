import { Router } from 'express';
import { AppReleaseController } from '../controllers/appRelease.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

// Public version check
router.get('/version', AppReleaseController.checkVersion);

// Admin-only update
router.put('/version', authenticate, authorize(['super_admin']), AppReleaseController.updateVersion);

export default router;
