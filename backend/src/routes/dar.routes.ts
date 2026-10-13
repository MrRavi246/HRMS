import { Router } from 'express';
import { DARController } from '../controllers/dar.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

// Guard all DAR routes with authentication
router.use(authenticate);

// Submit or update DAR (Any authenticated employee can submit their DAR)
router.post('/submit', DARController.submit);

// Get submitted DARs (Filtered by date, employee, department)
router.get('/', DARController.getAll);

// Get pending DARs for any date (HR & Super Admin tracking)
router.get('/pending', authorize(['super_admin', 'hr_manager', 'department_manager']), DARController.getPending);

// Get DAR submission KPI summary
router.get('/summary', DARController.getSummary);

// Get DAR compliance trends over a date range
router.get('/trends', authorize(['super_admin', 'hr_manager', 'department_manager']), DARController.getTrends);

// Review & acknowledge DAR (HR & Admin)
router.post('/:id/review', authorize(['super_admin', 'hr_manager', 'department_manager']), DARController.review);

// Reject DAR and send back for revision (HR & Admin)
router.post('/:id/reject', authorize(['super_admin', 'hr_manager', 'department_manager']), DARController.reject);

// Send reminder to employee with pending DAR
router.post('/remind', authorize(['super_admin', 'hr_manager', 'department_manager']), DARController.remind);

export default router;
