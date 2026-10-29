import { Router } from 'express';
import { TaskController } from '../controllers/task.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { uploadMiddleware } from '../middleware/upload.middleware.js';
import { requireTaskCreationPermission } from '../middleware/taskRbac.middleware.js';

const router = Router();

// All task routes require authentication
router.use(authenticate);

// Task CRUD and status routes
router.get('/', TaskController.index);
router.post('/', requireTaskCreationPermission, TaskController.create);
router.get('/:id', TaskController.show);
router.put('/:id', TaskController.update);
router.patch('/:id', TaskController.update);
router.delete('/:id', TaskController.delete);
router.patch('/:id/status', TaskController.updateStatus);

// Comments and attachments
router.post('/:id/comments', TaskController.addComment);
router.post('/:id/attachments', uploadMiddleware.array('files', 5), TaskController.uploadAttachments);

// Legacy routes for backward compatibility
router.patch('/:id/toggle', TaskController.toggle);
router.patch('/:id/review', TaskController.updateReview);
router.patch('/subtasks/:subtaskId/toggle', TaskController.toggleSubtask);
router.patch('/:taskId/subtasks/:subtaskId/toggle', TaskController.toggleSubtask);

export default router;
