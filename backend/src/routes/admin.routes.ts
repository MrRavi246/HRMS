import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { createUserSchema } from '../validators/admin.validator.js';

const router = Router();

router.use(authenticate);

// Super Admin & HR Manager User Directory
router.get('/users', authorize(['super_admin', 'hr_manager']), AdminController.getUsers);

// Super Admin User Provisioning
router.post('/users', authorize(['super_admin']), validate(createUserSchema), AdminController.createUser);
router.post('/users/bulk', authorize(['super_admin']), AdminController.createBulkUsers);

// Super Admin Access Status Toggle
router.post('/users/:id/toggle-status', authorize(['super_admin']), AdminController.toggleUserStatus);

// Organization Structure: Departments, Branches, Designations & Hierarchy
router.get('/departments', AdminController.getDepartments);
router.post('/departments', authorize(['super_admin', 'hr_manager']), AdminController.createDepartment);
router.get('/branches', AdminController.getBranches);
router.post('/branches', authorize(['super_admin', 'hr_manager']), AdminController.createBranch);
router.get('/designations', AdminController.getDesignations);
router.post('/designations', authorize(['super_admin', 'hr_manager']), AdminController.createDesignation);
router.get('/org-hierarchy', AdminController.getOrgHierarchy);

// Super Admin Audit Logs
router.get('/audit-logs', authorize(['super_admin']), AdminController.getAuditLogs);

// System Settings & Configuration
router.get('/settings', authorize(['super_admin', 'hr_manager']), AdminController.getSettings);
router.post('/settings', authorize(['super_admin']), AdminController.updateSettings);

export default router;
