import { Router } from 'express';
import { NotificationController } from '../controllers/notification.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

// Mobile device token registration
router.post('/register-token', NotificationController.registerToken);

export default router;
