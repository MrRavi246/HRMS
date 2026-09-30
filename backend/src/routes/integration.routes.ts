import { Router } from 'express';
import { IntegrationController } from '../controllers/integration.controller.js';
import { authenticateIntegration } from '../middleware/integrationAuth.middleware.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/rbac.middleware.js';

const router = Router();

// =========================================================================
// 1. LOCAL SYNC AGENT MACHINE-TO-MACHINE ROUTES (Secured with X-Integration-Key)
// =========================================================================

// Heartbeat probe (e.g. every 60s)
router.post('/heartbeat', authenticateIntegration, IntegrationController.heartbeat);

// Attendance incremental batch sync
router.post('/attendance/sync', authenticateIntegration, IntegrationController.attendanceSync);

// =========================================================================
// 2. HRMS ADMIN INTEGRATION MANAGEMENT (Secured with HRMS JWT Session)
// =========================================================================

router.use(authenticate);
router.use(authorize(['super_admin', 'hr_manager']));

// Devices management
router.get('/devices', IntegrationController.listDevices);
router.post('/devices', IntegrationController.registerDevice);
router.get('/devices/:id', IntegrationController.getDevice);
router.patch('/devices/:id', IntegrationController.updateDevice);
router.delete('/devices/:id', IntegrationController.deleteDevice);
router.post('/devices/:id/regenerate-key', IntegrationController.regenerateKey);
router.post('/devices/:id/sync-request', IntegrationController.requestSync);

// Sync audit logs & unmapped errors
router.get('/sync-logs', IntegrationController.getSyncLogs);
router.get('/sync-errors', IntegrationController.getSyncErrors);
router.post('/sync-errors/:id/resolve', IntegrationController.resolveSyncError);

export default router;
