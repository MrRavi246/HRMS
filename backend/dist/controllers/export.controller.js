import { ExportService } from '../services/export.service.js';
import { AuditService } from '../services/audit.service.js';
import { sendError } from '../utils/response.js';
export class ExportController {
    static async exportEmployees(req, res) {
        try {
            const companyId = req.user.companyId;
            const csv = await ExportService.exportEmployeesCsv(companyId);
            const filename = `cmk_employees_master_${new Date().toISOString().split('T')[0]}.csv`;
            await AuditService.record({
                companyId,
                actor: req.user,
                actorRole: req.user?.role,
                event: 'EMPLOYEES_EXPORTED',
                category: 'reports',
                action: 'export',
                summary: 'Exported employees master register to CSV',
                result: 'success',
                source: 'ui',
                ipAddress: req.ip,
                userAgent: req.headers['user-agent'],
            }).catch(() => { });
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
            await AuditService.record({
                companyId,
                actor: req.user,
                actorRole: req.user?.role,
                event: 'PAYROLL_REGISTER_EXPORTED',
                category: 'reports',
                action: 'export',
                summary: `Exported monthly salary register for ${month} ${year} to CSV`,
                result: 'success',
                source: 'ui',
                ipAddress: req.ip,
                userAgent: req.headers['user-agent'],
            }).catch(() => { });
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
            await AuditService.record({
                companyId,
                actor: req.user,
                actorRole: req.user?.role,
                event: 'NEFT_BATCH_EXPORTED',
                category: 'reports',
                action: 'export',
                summary: `Exported banking NEFT payment batch for ${month} ${year} to CSV`,
                result: 'success',
                source: 'ui',
                ipAddress: req.ip,
                userAgent: req.headers['user-agent'],
            }).catch(() => { });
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
            await AuditService.record({
                companyId,
                actor: req.user,
                actorRole: req.user?.role,
                event: 'ATTENDANCE_REGISTER_EXPORTED',
                category: 'reports',
                action: 'export',
                summary: `Exported attendance muster roll for ${month} ${year} to CSV`,
                result: 'success',
                source: 'ui',
                ipAddress: req.ip,
                userAgent: req.headers['user-agent'],
            }).catch(() => { });
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            return res.status(200).send(csv);
        }
        catch (error) {
            return sendError(res, 'Failed to export attendance register', 500, error.message);
        }
    }
    static async exportCtcStructure(req, res) {
        try {
            const companyId = req.user.companyId;
            const { employeeId, employeeName, period, monthlyCtc, basicDa, bonusAnnual } = {
                ...req.query,
                ...req.body,
            };
            const { buffer, fileName } = await ExportService.exportCtcStructureExcel(companyId, {
                employeeId: employeeId,
                employeeName: employeeName,
                period: period,
                monthlyCtc: monthlyCtc ? Number(monthlyCtc) : undefined,
                basicDa: basicDa ? Number(basicDa) : undefined,
                bonusAnnual: bonusAnnual ? Number(bonusAnnual) : undefined,
            });
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
            return res.status(200).send(buffer);
        }
        catch (error) {
            return sendError(res, 'Failed to export CTC structure', 400, error.message);
        }
    }
}
