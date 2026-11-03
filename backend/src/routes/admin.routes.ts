import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller.js';
import { AppVersionController } from '../controllers/appVersion.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { createUserSchema } from '../validators/admin.validator.js';

const router = Router();

const cacheMaster = (_req: any, res: any, next: any) => {
  res.setHeader('Cache-Control', 'private, max-age=60, stale-while-revalidate=120');
  next();
};

router.use(authenticate);

// Roles Directory & Permissions
router.get('/roles', cacheMaster, AdminController.getRoles);

// Super Admin & HR Manager User Directory & Permissions Management
router.get('/users', authorize(['super_admin', 'hr_manager']), AdminController.getUsers);
router.put('/users/:id/role', authorize(['super_admin', 'hr_manager']), AdminController.updateUserRoleAndPermissions);
router.patch('/users/:id/role', authorize(['super_admin', 'hr_manager']), AdminController.updateUserRoleAndPermissions);

// User Provisioning (Super Admin & HR Manager)
router.post('/users', authorize(['super_admin', 'hr_manager']), validate(createUserSchema), AdminController.createUser);
router.post('/users/bulk', authorize(['super_admin', 'hr_manager']), AdminController.createBulkUsers);

// Access Status Toggle (Super Admin & HR Manager)
router.post('/users/:id/toggle-status', authorize(['super_admin', 'hr_manager']), AdminController.toggleUserStatus);

// Organization Structure: Departments, Branches, Designations & Hierarchy
router.get('/departments', cacheMaster, AdminController.getDepartments);
router.post('/departments', authorize(['super_admin', 'hr_manager']), AdminController.createDepartment);
router.get('/branches', cacheMaster, AdminController.getBranches);
router.post('/branches', authorize(['super_admin', 'hr_manager']), AdminController.createBranch);
router.put('/branches/:id', authorize(['super_admin', 'hr_manager']), AdminController.updateBranch);
router.patch('/branches/:id', authorize(['super_admin', 'hr_manager']), AdminController.updateBranch);
router.delete('/branches/:id', authorize(['super_admin', 'hr_manager']), AdminController.deleteBranch);
router.get('/branches/:id/employees', authorize(['super_admin', 'hr_manager']), AdminController.getBranchEmployees);
router.get('/designations', cacheMaster, AdminController.getDesignations);
router.post('/designations', authorize(['super_admin', 'hr_manager']), AdminController.createDesignation);
router.get('/org-hierarchy', AdminController.getOrgHierarchy);

// Audit Logs & Enterprise Activity Trail (Super Admin & HR Manager)
router.get('/audit-logs/stats', authorize(['super_admin', 'hr_manager']), AdminController.getAuditStats);
router.get('/audit-logs', authorize(['super_admin', 'hr_manager']), AdminController.getAuditLogs);

// System Settings & Configuration
router.get('/settings', authorize(['super_admin', 'hr_manager']), AdminController.getSettings);
router.post('/settings', authorize(['super_admin']), AdminController.updateSettings);

// Mobile App Version Management
router.get('/app-version', authorize(['super_admin', 'hr_manager']), AppVersionController.getAdminVersions);
router.put('/app-version', authorize(['super_admin']), AppVersionController.updateAdminVersion);
router.post('/app-version', authorize(['super_admin']), AppVersionController.updateAdminVersion);

export default router;
