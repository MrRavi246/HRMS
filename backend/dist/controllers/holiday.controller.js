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
}
