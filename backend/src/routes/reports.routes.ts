import { Router } from 'express';
import { ReportsController } from '../controllers/reports.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

router.use(authenticate);

// Reports catalog & data generation (Super Admin, HR Manager, Department Manager)
router.get(
  '/catalog',
  authorize(['super_admin', 'admin', 'hr_manager', 'department_manager']),
  ReportsController.getCatalog
);

router.get(
  '/data/:reportKey',
  authorize(['super_admin', 'admin', 'hr_manager', 'department_manager']),
  ReportsController.getReportData
);

router.get(
  '/export/:reportKey',
  authorize(['super_admin', 'admin', 'hr_manager', 'department_manager']),
  ReportsController.exportReport
);

export default router;
