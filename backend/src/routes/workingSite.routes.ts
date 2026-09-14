import { Router } from 'express';
import { WorkingSiteController } from '../controllers/workingSite.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/', WorkingSiteController.getWorkingSites);
router.post('/', authorize(['super_admin', 'hr_manager']), WorkingSiteController.createWorkingSite);

export default router;
