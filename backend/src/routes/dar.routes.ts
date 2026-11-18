import { Router, Request, Response, NextFunction } from 'express';
import { DARController } from '../controllers/dar.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { getDarScope } from '../utils/darScope.js';
import { sendForbidden, sendUnauthorized } from '../utils/response.js';

const router = Router();

// Middleware: allow super_admin, hr_manager, department_manager, or any reporting manager who has direct reports
const authorizeManagerOrAdmin = async (req: Request, res: Response, next: NextFunction) => {
  if (!req.user) {
    return sendUnauthorized(res, 'Authentication required');
  }
  try {
    const scope = await getDarScope(req.user);
    if (!scope.isManager && !scope.isAdminOrHr) {
      return sendForbidden(res, 'Access denied. Manager or HR permissions required.');
    }
    next();
  } catch (err: any) {
    return res.status(500).json({ success: false, message: 'Failed to verify manager authorization.' });
  }
};

// Guard all DAR routes with authentication
router.use(authenticate);

// Submit or update DAR (Any authenticated employee can submit their own DAR)
router.post('/submit', DARController.submit);

// Get submitted DARs (Filtered by date, employee, department - scoped by caller's role)
router.get('/', DARController.getAll);

// Get caller's own DAR history
router.get('/mine', DARController.getMine);

// Get pending DARs for any date (HR, Super Admin & Reporting / Department Manager tracking)
router.get('/pending', authorizeManagerOrAdmin, DARController.getPending);

// Get DAR submission KPI summary
router.get('/summary', DARController.getSummary);

// Get DAR compliance trends over a date range
router.get('/trends', authorizeManagerOrAdmin, DARController.getTrends);

// Get single DAR by ID (authorized if within caller's scope)
router.get('/:id', DARController.getById);

// Review & acknowledge DAR (HR, Admin, and Reporting / Department Manager for team members)
router.post('/:id/review', authorizeManagerOrAdmin, DARController.review);

// Reject DAR and send back for revision (HR, Admin, and Reporting / Department Manager for team members)
router.post('/:id/reject', authorizeManagerOrAdmin, DARController.reject);

// Send reminder to employee with pending DAR
router.post('/remind', authorizeManagerOrAdmin, DARController.remind);

export default router;
