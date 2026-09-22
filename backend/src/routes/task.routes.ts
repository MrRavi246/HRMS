import { Router } from 'express';
import { TaskController } from '../controllers/task.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/', TaskController.index);
router.post('/', TaskController.create);
router.patch('/:id/toggle', TaskController.toggle);
router.patch('/:id/review', TaskController.updateReview);
router.patch('/subtasks/:subtaskId/toggle', TaskController.toggleSubtask);
router.patch('/:taskId/subtasks/:subtaskId/toggle', TaskController.toggleSubtask);

export default router;
