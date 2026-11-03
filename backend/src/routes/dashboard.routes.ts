import { Router } from 'express';
import { DashboardController } from '../controllers/dashboard.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

router.use(authenticate);

// Company-wide overview (Super Admin, HR Manager, Admin)
router.get('/overview', authorize(['super_admin', 'hr_manager', 'admin']), DashboardController.getOverview);
router.get('/overview/stats', authorize(['super_admin', 'hr_manager', 'admin']), DashboardController.getOverviewStats);
router.get('/overview/charts', authorize(['super_admin', 'hr_manager', 'admin']), DashboardController.getOverviewCharts);
router.get('/overview/departments', authorize(['super_admin', 'hr_manager', 'admin']), DashboardController.getOverviewDepartments);
router.get('/overview/activity', authorize(['super_admin', 'hr_manager', 'admin']), DashboardController.getOverviewActivity);

// Department / team scoped overview (Department Manager; admins may pass ?department=)
router.get('/manager', authorize(['super_admin', 'hr_manager', 'admin', 'department_manager']), DashboardController.getManagerOverview);

// Self overview (any authenticated user)
router.get('/me', DashboardController.getMyOverview);

export default router;
