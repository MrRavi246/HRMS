import { AssetService } from '../services/asset.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
export class AssetController {
    static async getAssets(req, res) {
        try {
            const companyId = req.user.companyId;
            const employeeId = req.user.role === 'employee' ? req.user.employee?.id : req.query.employeeId;
            const category = req.query.category;
            const status = req.query.status;
            const assets = await AssetService.getAssets(companyId, { employeeId, category, status });
            return sendSuccess(res, assets, 'Assets retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to fetch company assets', 500, error.message);
        }
    }
    static async create(req, res) {
        try {
            const companyId = req.user.companyId;
            const asset = await AssetService.createAsset(companyId, req.body);
            return sendSuccess(res, asset, 'Asset registered successfully in inventory', 201);
        }
        catch (error) {
            return sendError(res, 'Failed to create asset', 500, error.message);
        }
    }
    static async assign(req, res) {
        try {
            const companyId = req.user.companyId;
            const assetId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { employeeId } = req.body;
            const updated = await AssetService.assignAsset(companyId, assetId, employeeId);
            return sendSuccess(res, updated, 'Asset allocation updated successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to assign asset', 500, error.message);
        }
    }
    static async updateStatus(req, res) {
        try {
            const companyId = req.user.companyId;
            const assetId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const { status } = req.body;
            const updated = await AssetService.updateStatus(companyId, assetId, status);
            return sendSuccess(res, updated, 'Asset status updated');
        }
        catch (error) {
            return sendError(res, 'Failed to update asset status', 500, error.message);
        }
    }
    static async delete(req, res) {
        try {
            const companyId = req.user.companyId;
            const assetId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            await AssetService.deleteAsset(companyId, assetId);
            return sendSuccess(res, null, 'Asset deleted from register');
        }
        catch (error) {
            return sendError(res, 'Failed to delete asset', 500, error.message);
        }
    }
}
