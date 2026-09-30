import { IntegrationService } from '../services/integration.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
export class IntegrationController {
    // =========================================================================
    // LOCAL SYNC AGENT ENDPOINTS (Authenticated via X-Integration-Key)
    // =========================================================================
    /**
     * POST /api/v1/integrations/heartbeat
     * Periodic health probe from local sync agent
     */
    static async heartbeat(req, res) {
        try {
            const device = req.integrationDevice;
            const result = await IntegrationService.handleHeartbeat(device, req.body || {});
            return sendSuccess(res, result, 'Heartbeat acknowledged');
        }
        catch (error) {
            return sendError(res, 'Heartbeat processing failed', 500, error.message);
        }
    }
    /**
     * POST /api/v1/integrations/attendance/sync
     * Incremental batch ingestion of biometric punch records
     */
    static async attendanceSync(req, res) {
        try {
            const device = req.integrationDevice;
            const body = req.body || {};
            if (!body.records || !Array.isArray(body.records)) {
                return sendError(res, 'Invalid sync payload: records must be an array', 400);
            }
            const result = await IntegrationService.processSyncBatch({
                id: device.id,
                companyId: device.companyId,
                deviceId: device.deviceId,
                deviceName: device.deviceName,
            }, body);
            // Return both top-level fields for local agent ease and data object for web consumers
            return res.status(200).json({
                success: true,
                message: `Processed ${result.received} records (${result.inserted} new, ${result.duplicates} duplicates, ${result.rejected} rejected)`,
                data: result,
                requestId: result.requestId,
                received: result.received,
                inserted: result.inserted,
                duplicates: result.duplicates,
                rejected: result.rejected,
                nextSyncCursor: result.nextSyncCursor,
            });
        }
        catch (error) {
            return sendError(res, 'Attendance sync batch processing failed', 500, error.message);
        }
    }
    // =========================================================================
    // HRMS ADMIN ENDPOINTS (Authenticated via HRMS JWT session)
    // =========================================================================
    /**
     * GET /api/v1/integrations/devices
     * List all registered biometric integration devices for the company
     */
    static async listDevices(req, res) {
        try {
            const companyId = req.user.companyId;
            const devices = await IntegrationService.listDevices(companyId);
            return sendSuccess(res, devices, 'Integration devices retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch integration devices', 500, error.message);
        }
    }
    /**
     * GET /api/v1/integrations/devices/:id
     * Get single device details with recent logs and active errors
     */
    static async getDevice(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = String(req.params.id);
            const device = await IntegrationService.getDevice(companyId, id);
            return sendSuccess(res, device, 'Device details retrieved');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch device details', 500, error.message);
        }
    }
    /**
     * POST /api/v1/integrations/devices
     * Register a new office PC / biometric sync device
     */
    static async registerDevice(req, res) {
        try {
            const companyId = req.user.companyId;
            const { deviceId, deviceName } = req.body;
            if (!deviceId || !deviceId.trim()) {
                return sendError(res, 'Device ID is required (e.g. "OFFICE-PC-01")', 400);
            }
            if (!deviceName || !deviceName.trim()) {
                return sendError(res, 'Device Name is required (e.g. "Main Office Attendance PC")', 400);
            }
            const registered = await IntegrationService.registerDevice(companyId, deviceId, deviceName);
            return sendSuccess(res, registered, 'Integration device registered successfully', 201);
        }
        catch (error) {
            return sendError(res, 'Failed to register device', 500, error.message);
        }
    }
    /**
     * POST /api/v1/integrations/devices/:id/regenerate-key
     * Rotate and regenerate integration token
     */
    static async regenerateKey(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = String(req.params.id);
            const result = await IntegrationService.regenerateKey(companyId, id);
            return sendSuccess(res, result, 'Integration key regenerated');
        }
        catch (error) {
            return sendError(res, 'Failed to regenerate key', 500, error.message);
        }
    }
    /**
     * PATCH /api/v1/integrations/devices/:id
     * Update device name or status (active / inactive / revoked)
     */
    static async updateDevice(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = String(req.params.id);
            const updated = await IntegrationService.updateDevice(companyId, id, req.body);
            return sendSuccess(res, updated, 'Device updated successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to update device', 500, error.message);
        }
    }
    /**
     * DELETE /api/v1/integrations/devices/:id
     * Delete integration device registration
     */
    static async deleteDevice(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = String(req.params.id);
            await IntegrationService.deleteDevice(companyId, id);
            return sendSuccess(res, null, 'Integration device removed successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to remove device', 500, error.message);
        }
    }
    /**
     * POST /api/v1/integrations/devices/:id/sync-request
     * Admin triggered on-demand sync request
     */
    static async requestSync(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = String(req.params.id);
            const updated = await IntegrationService.requestSync(companyId, id);
            return sendSuccess(res, { deviceId: updated.deviceId, syncRequested: true, syncRequestedAt: updated.syncRequestedAt }, `Sync requested for ${updated.deviceName}. The agent will trigger sync on its next heartbeat.`);
        }
        catch (error) {
            return sendError(res, 'Failed to request sync', 500, error.message);
        }
    }
    /**
     * GET /api/v1/integrations/sync-logs
     * Server-side audit sync logs
     */
    static async getSyncLogs(req, res) {
        try {
            const companyId = req.user.companyId;
            const deviceId = req.query.deviceId;
            const status = req.query.status;
            const take = req.query.take ? Number(req.query.take) : 50;
            const skip = req.query.skip ? Number(req.query.skip) : 0;
            const result = await IntegrationService.getSyncLogs(companyId, {
                deviceId,
                status,
                take,
                skip,
            });
            return sendSuccess(res, result, 'Sync logs retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch sync logs', 500, error.message);
        }
    }
    /**
     * GET /api/v1/integrations/sync-errors
     * Unmapped employee codes & failed records
     */
    static async getSyncErrors(req, res) {
        try {
            const companyId = req.user.companyId;
            const deviceId = req.query.deviceId;
            const resolved = req.query.resolved !== undefined ? req.query.resolved === 'true' : undefined;
            const take = req.query.take ? Number(req.query.take) : 50;
            const skip = req.query.skip ? Number(req.query.skip) : 0;
            const result = await IntegrationService.getSyncErrors(companyId, {
                deviceId,
                resolved,
                take,
                skip,
            });
            return sendSuccess(res, result, 'Sync errors retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch sync errors', 500, error.message);
        }
    }
    /**
     * POST /api/v1/integrations/sync-errors/:id/resolve
     * Mark sync error as resolved
     */
    static async resolveSyncError(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = String(req.params.id);
            const notes = req.body?.notes;
            const resolved = await IntegrationService.resolveSyncError(companyId, id, notes);
            return sendSuccess(res, resolved, 'Sync error marked as resolved');
        }
        catch (error) {
            return sendError(res, 'Failed to resolve sync error', 500, error.message);
        }
    }
}
