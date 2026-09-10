import { Router } from 'express';
import { TaskController } from '../controllers/task.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { createTaskSchema } from '../validators/expense.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', TaskController.index);
router.post('/', validate(createTaskSchema), TaskController.create);
router.patch('/:id/toggle', TaskController.toggle);

export default router;
