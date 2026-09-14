import { Router } from 'express';
import { AssetController } from '../controllers/asset.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/', AssetController.getAssets);
router.post('/', AssetController.create);
router.post('/:id/assign', AssetController.assign);
router.patch('/:id/status', AssetController.updateStatus);
router.delete('/:id', AssetController.delete);

export default router;
