import { HolidayService } from '../services/holiday.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
export class HolidayController {
    static async getHolidays(req, res) {
        try {
            const companyId = req.user.companyId;
            const userRole = req.user.role;
            const { branchId, year } = req.query;
            // Extract user branch info if available
            const userBranchId = req.user.employee?.branchId;
            const userBranchName = req.user.employee?.branch;
            const holidays = await HolidayService.getHolidays(companyId, {
                branchId: branchId,
                year: year ? parseInt(year, 10) : undefined,
                userRole,
                userBranchId,
                userBranchName,
            });
            return sendSuccess(res, holidays, 'Holidays retrieved successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to fetch holidays', 500, error.message);
        }
    }
    static async createHoliday(req, res) {
        try {
            const companyId = req.user.companyId;
            const { name, date, type, description, branchId, branchName, year } = req.body;
            if (!name || !date) {
                return sendError(res, 'Holiday name and date are required', 400);
            }
            const holiday = await HolidayService.createHoliday(companyId, {
                name,
                date,
                type,
                description,
                branchId,
                branchName,
                year,
            });
            return sendSuccess(res, holiday, 'Holiday created successfully', 201);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to create holiday', 400, error.message);
        }
    }
    static async deleteHoliday(req, res) {
        try {
            const companyId = req.user.companyId;
            const id = String(req.params.id);
            const result = await HolidayService.deleteHoliday(companyId, id);
            return sendSuccess(res, result, 'Holiday deleted successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to delete holiday', 400, error.message);
        }
    }
    static async bulkImport(req, res) {
        try {
            const companyId = req.user.companyId;
            const { rows, branchId } = req.body;
            if (!Array.isArray(rows) || rows.length === 0) {
                return sendError(res, 'No holiday data rows provided in upload payload', 400);
            }
            const result = await HolidayService.bulkImportHolidays(companyId, rows, branchId);
            return sendSuccess(res, result, `Successfully imported ${result.createdCount} holidays`);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to bulk import holidays', 400, error.message);
        }
    }
    /**
     * Scan uploaded holiday Excel/CSV file with changes comparison diff
     */
    static async scanBulk(req, res) {
        try {
            const companyId = req.user?.companyId;
            if (!companyId) {
                return sendError(res, 'Company authentication required', 401);
            }
            if (!req.file) {
                return sendError(res, 'No spreadsheet file attached. Please upload an Excel (.xlsx, .xls) or CSV file.', 400);
            }
            const { BulkHolidayUploadService } = await import('../services/bulkHolidayUpload.service.js');
            const fallbackBranchId = req.body.fallbackBranchId;
            const result = await BulkHolidayUploadService.scan(companyId, req.file.buffer, req.file.originalname, fallbackBranchId);
            return sendSuccess(res, result, `Scanned ${result.summary.totalHolidaysInFile} holidays across ${result.summary.branchesCount} campuses.`);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to scan holiday file', 400, error.message);
        }
    }
    /**
     * Confirm and commit scanned holidays to database
     */
    static async applyBulk(req, res) {
        try {
            const companyId = req.user?.companyId;
            if (!companyId) {
                return sendError(res, 'Company authentication required', 401);
            }
            const { token, mode } = req.body;
            if (!token) {
                return sendError(res, 'Missing upload session token. Please re-scan file.', 400);
            }
            const { BulkHolidayUploadService } = await import('../services/bulkHolidayUpload.service.js');
            const result = await BulkHolidayUploadService.apply(companyId, token, mode || 'merge');
            return sendSuccess(res, result, `Successfully applied ${result.totalHolidays} holidays (${result.createdCount} new, ${result.updatedCount} updated) across ${result.branchesImpacted} branches.`);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to apply holiday updates', 400, error.message);
        }
    }
    /**
     * Download standard multi-sheet Excel template matching holidays data (1).xlsx
     */
    static async downloadTemplate(req, res) {
        try {
            const companyId = req.user?.companyId;
            if (!companyId) {
                return sendError(res, 'Company authentication required', 401);
            }
            const { BulkHolidayUploadService } = await import('../services/bulkHolidayUpload.service.js');
            const buffer = await BulkHolidayUploadService.generateTemplate(companyId);
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.setHeader('Content-Disposition', 'attachment; filename="CMK_Branch_Holiday_Calendar_Template.xlsx"');
            return res.status(200).send(buffer);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to generate holiday template', 500, error.message);
        }
    }
}
