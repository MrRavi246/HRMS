import { Router } from 'express';
import { ShiftController } from '../controllers/shift.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

const cacheMaster = (_req: any, res: any, next: any) => {
  res.setHeader('Cache-Control', 'private, max-age=60, stale-while-revalidate=120');
  next();
};

router.use(authenticate);

router.get('/', cacheMaster, ShiftController.getShifts);
router.post('/', authorize(['super_admin', 'hr_manager']), ShiftController.createShift);
router.put('/:id', authorize(['super_admin', 'hr_manager']), ShiftController.updateShift);
router.patch('/:id', authorize(['super_admin', 'hr_manager']), ShiftController.updateShift);
router.delete('/:id', authorize(['super_admin', 'hr_manager']), ShiftController.deleteShift);

export default router;
