import { Router } from 'express';
import { AssetController } from '../controllers/asset.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/', AssetController.getAssets);
router.post('/', authorize(['super_admin', 'hr_manager']), AssetController.create);
router.post('/:id/assign', authorize(['super_admin', 'hr_manager']), AssetController.assign);
router.patch('/:id/status', authorize(['super_admin', 'hr_manager']), AssetController.updateStatus);
router.delete('/:id', authorize(['super_admin', 'hr_manager']), AssetController.delete);

export default router;
