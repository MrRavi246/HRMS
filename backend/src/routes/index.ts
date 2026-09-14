import { Router } from 'express';
import authRoutes from './auth.routes.js';
import employeeRoutes from './employee.routes.js';
import adminRoutes from './admin.routes.js';
import attendanceRoutes from './attendance.routes.js';
import leaveRoutes from './leave.routes.js';
import payrollRoutes from './payroll.routes.js';
import loanRoutes from './loan.routes.js';
import expenseRoutes from './expense.routes.js';
import assetRoutes from './asset.routes.js';
import taskRoutes from './task.routes.js';
import recruitmentRoutes from './recruitment.routes.js';

const router = Router();

// Health Check
router.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'CMK HRMS Enterprise REST API (Node.js + Express + Prisma)',
  });
});

// Mounted Endpoints
router.use('/auth', authRoutes);
router.use('/employees', employeeRoutes);
router.use('/admin', adminRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/leaves', leaveRoutes);
router.use('/payroll', payrollRoutes);
router.use('/loans', loanRoutes);
router.use('/expenses', expenseRoutes);
router.use('/assets', assetRoutes);
router.use('/tasks', taskRoutes);
router.use('/recruitment', recruitmentRoutes);

export default router;
