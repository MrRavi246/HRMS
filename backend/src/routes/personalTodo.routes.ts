import { Router } from 'express';
import { PersonalTodoController } from '../controllers/personalTodo.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

// All personal to-do endpoints require valid authentication
router.use(authenticate);

router.get('/', PersonalTodoController.index);
router.post('/', PersonalTodoController.create);
router.post('/clear-completed', PersonalTodoController.clearCompleted);
router.post('/reorder', PersonalTodoController.reorder);
router.patch('/:id/toggle', PersonalTodoController.toggle);
router.patch('/:id', PersonalTodoController.update);
router.delete('/:id', PersonalTodoController.delete);

export default router;
