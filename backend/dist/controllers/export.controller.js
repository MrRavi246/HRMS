import { ExportService } from '../services/export.service.js';
import { sendError } from '../utils/response.js';
export class ExportController {
    static async exportEmployees(req, res) {
        try {
            const companyId = req.user.companyId;
            const csv = await ExportService.exportEmployeesCsv(companyId);
            const filename = `cmk_employees_master_${new Date().toISOString().split('T')[0]}.csv`;
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            return res.status(200).send(csv);
        }
        catch (error) {
            return sendError(res, 'Failed to export employees CSV', 500, error.message);
        }
    }
    static async exportPayrollRegister(req, res) {
        try {
            const companyId = req.user.companyId;
            const month = req.query.month || new Date().toLocaleString('en-US', { month: 'long' });
            const year = req.query.year ? parseInt(req.query.year, 10) : new Date().getFullYear();
            const csv = await ExportService.exportPayrollRegisterCsv(companyId, month, year);
            const filename = `cmk_salary_register_${month}_${year}.csv`;
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            return res.status(200).send(csv);
        }
        catch (error) {
            return sendError(res, 'Failed to export payroll register', 500, error.message);
        }
    }
    static async exportNeftBatch(req, res) {
        try {
            const companyId = req.user.companyId;
            const month = req.query.month || new Date().toLocaleString('en-US', { month: 'long' });
            const year = req.query.year ? parseInt(req.query.year, 10) : new Date().getFullYear();
            const csv = await ExportService.exportNeftBatch(companyId, month, year);
            const filename = `cmk_neft_batch_${month}_${year}.csv`;
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            return res.status(200).send(csv);
        }
        catch (error) {
            return sendError(res, 'Failed to export NEFT salary batch', 500, error.message);
        }
    }
    static async exportAttendance(req, res) {
        try {
            const companyId = req.user.companyId;
            const month = req.query.month || new Date().toLocaleString('en-US', { month: 'long' });
            const year = req.query.year ? parseInt(req.query.year, 10) : new Date().getFullYear();
            const csv = await ExportService.exportAttendanceRegisterCsv(companyId, month, year);
            const filename = `cmk_attendance_register_${month}_${year}.csv`;
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            return res.status(200).send(csv);
        }
        catch (error) {
            return sendError(res, 'Failed to export attendance register', 500, error.message);
        }
    }
}
