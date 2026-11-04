import { Router } from 'express';
import { DARController } from '../controllers/dar.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

// Guard all DAR routes with authentication
router.use(authenticate);

// Submit or update DAR (Any authenticated employee can submit their own DAR)
router.post('/submit', DARController.submit);

// Get submitted DARs (Filtered by date, employee, department - scoped by caller's role)
router.get('/', DARController.getAll);

// Get caller's own DAR history
router.get('/mine', DARController.getMine);

// Get pending DARs for any date (HR, Super Admin & Department Manager tracking)
router.get('/pending', authorize(['super_admin', 'hr_manager', 'department_manager']), DARController.getPending);

// Get DAR submission KPI summary
router.get('/summary', DARController.getSummary);

// Get DAR compliance trends over a date range
router.get('/trends', authorize(['super_admin', 'hr_manager', 'department_manager']), DARController.getTrends);

// Get single DAR by ID (authorized if within caller's scope)
router.get('/:id', DARController.getById);

// Review & acknowledge DAR (HR, Admin, and Department Manager for team members)
router.post('/:id/review', authorize(['super_admin', 'hr_manager', 'department_manager']), DARController.review);

// Reject DAR and send back for revision (HR, Admin, and Department Manager for team members)
router.post('/:id/reject', authorize(['super_admin', 'hr_manager', 'department_manager']), DARController.reject);

// Send reminder to employee with pending DAR
router.post('/remind', authorize(['super_admin', 'hr_manager', 'department_manager']), DARController.remind);

export default router;
