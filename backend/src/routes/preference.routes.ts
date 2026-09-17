import { Router } from 'express';
import { PreferenceController } from '../controllers/preference.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/', PreferenceController.getPreferences);
router.put('/', PreferenceController.updatePreferences);

export default router;
