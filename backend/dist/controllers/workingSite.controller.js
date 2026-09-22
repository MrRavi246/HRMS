import { WorkingSiteService } from '../services/workingSite.service.js';
import { createWorkingSiteSchema } from '../validators/compensation.validator.js';
export class WorkingSiteController {
    static async getWorkingSites(req, res) {
        try {
            const companyId = req.user.companyId;
            const sites = await WorkingSiteService.getWorkingSites(companyId);
            res.status(200).json({
                success: true,
                message: 'Working sites retrieved successfully',
                data: sites,
            });
        }
        catch (error) {
            res.status(500).json({
                success: false,
                message: error.message || 'Failed to retrieve working sites',
                error: 'WORKING_SITES_FETCH_ERROR',
            });
        }
    }
    static async createWorkingSite(req, res) {
        try {
            const companyId = req.user.companyId;
            const validated = createWorkingSiteSchema.parse(req.body);
            const site = await WorkingSiteService.createWorkingSite(companyId, validated);
            res.status(201).json({
                success: true,
                message: `Working site '${site.name}' created successfully`,
                data: site,
            });
        }
        catch (error) {
            res.status(400).json({
                success: false,
                message: error.message || 'Failed to create working site',
                error: 'WORKING_SITE_CREATE_ERROR',
            });
        }
    }
}
