import { BulkBonusUploadService } from '../services/bulkBonusUpload.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
export class BonusController {
    /**
     * Endpoint: POST /payroll/bonus/scan
     * Upload and scan Excel file for bonus preview & changes reconciliation
     */
    static async scanBonus(req, res) {
        try {
            const companyId = req.user?.companyId;
            if (!companyId) {
                return sendError(res, 'Company authentication required', 401);
            }
            if (!req.file) {
                return sendError(res, 'No Excel spreadsheet was uploaded. Please attach a .xlsx or .xls file.', 400);
            }
            const year = req.body.year ? parseInt(req.body.year, 10) : 2026;
            const result = await BulkBonusUploadService.scan(companyId, req.file.buffer, req.file.originalname, year, req.user?.id);
            return sendSuccess(res, result, `Successfully scanned ${result.summary.rowsInFile} bonus rows against active employee roster.`);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to scan bonus spreadsheet', 400, error.message);
        }
    }
    /**
     * Endpoint: POST /payroll/bonus/apply
     * Confirm and commit scanned bonus changes
     */
    static async applyBonus(req, res) {
        try {
            const companyId = req.user?.companyId;
            if (!companyId) {
                return sendError(res, 'Company authentication required', 401);
            }
            const { token, mode } = req.body;
            if (!token) {
                return sendError(res, 'Missing upload session token. Please re-scan file.', 400);
            }
            const result = await BulkBonusUploadService.apply(companyId, token, mode || 'add', req.user?.id);
            return sendSuccess(res, result, result.mode === 'replace'
                ? `Successfully replaced bonus data: Only the ${result.appliedCount} employees in the uploaded file have bonus counted for ${result.year} (Total: ₹${result.totalAmount.toLocaleString('en-IN')})`
                : `Successfully applied annual bonus allocations for ${result.appliedCount} employees (Total: ₹${result.totalAmount.toLocaleString('en-IN')})`);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to apply bonus changes', 400, error.message);
        }
    }
    /**
     * Endpoint: GET /payroll/bonus/template
     * Download standard Excel template matching 26 BONUS.xlsx
     */
    static async downloadTemplate(req, res) {
        try {
            const companyId = req.user?.companyId;
            if (!companyId) {
                return sendError(res, 'Company authentication required', 401);
            }
            const year = req.query.year ? parseInt(req.query.year, 10) : 2026;
            const buffer = await BulkBonusUploadService.generateTemplate(companyId, year);
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.setHeader('Content-Disposition', `attachment; filename="CMK_Bonus_${year}_Template.xlsx"`);
            return res.status(200).send(buffer);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to generate bonus template', 500, error.message);
        }
    }
    /**
     * Endpoint: GET /payroll/bonus/list
     * Get all active bonus records for the year
     */
    static async getBonusList(req, res) {
        try {
            const companyId = req.user?.companyId;
            if (!companyId) {
                return sendError(res, 'Company authentication required', 401);
            }
            const year = req.query.year ? parseInt(req.query.year, 10) : 2026;
            const list = await BulkBonusUploadService.getBonusList(companyId, year);
            return sendSuccess(res, list, 'Bonus records retrieved successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to fetch bonus records', 500, error.message);
        }
    }
}
