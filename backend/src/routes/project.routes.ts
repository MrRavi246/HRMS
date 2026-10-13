import { Router } from 'express';
import { ProjectController } from '../controllers/project.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';
import { requireTaskCreationPermission } from '../middleware/taskRbac.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/', ProjectController.index);
router.post('/', requireTaskCreationPermission, ProjectController.create);
router.get('/:id', ProjectController.show);
router.put('/:id', authorize(['super_admin', 'hr_manager', 'department_manager']), ProjectController.update);
router.delete('/:id', authorize(['super_admin', 'hr_manager', 'department_manager']), ProjectController.delete);

// Member management
router.post('/:id/members', authorize(['super_admin', 'hr_manager', 'department_manager']), ProjectController.addMembers);
router.delete('/:id/members/:employeeId', authorize(['super_admin', 'hr_manager', 'department_manager']), ProjectController.removeMember);

export default router;
