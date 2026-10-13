import { Router } from 'express';
import { ProjectController } from '../controllers/project.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireTaskCreationPermission } from '../middleware/taskRbac.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/', ProjectController.index);
router.post('/', requireTaskCreationPermission, ProjectController.create);
router.get('/:id', ProjectController.show);
router.put('/:id', ProjectController.update);
router.delete('/:id', ProjectController.delete);

// Member management
router.post('/:id/members', ProjectController.addMembers);
router.delete('/:id/members/:employeeId', ProjectController.removeMember);

export default router;
