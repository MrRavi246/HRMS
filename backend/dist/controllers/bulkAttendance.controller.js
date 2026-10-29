import { BulkAttendanceUploadService } from '../services/bulkAttendanceUpload.service.js';
import { sendSuccess, sendError } from '../utils/response.js';
export class BulkAttendanceController {
    /**
     * Endpoint 1: POST /attendance/bulk-upload/scan
     * Uploads multipart excel/csv, parses, reconciles against DB records, identifies manual conflicts, returns preview with token.
     */
    static async scanBulkAttendance(req, res) {
        try {
            const companyId = req.user?.companyId;
            if (!companyId) {
                return sendError(res, 'Authentication required', 401);
            }
            if (!req.file) {
                return sendError(res, 'No file uploaded. Please upload a valid .xlsx, .xls, or .csv spreadsheet.', 400);
            }
            const policy = (req.body.policy || 'protect_manual');
            const scanResult = await BulkAttendanceUploadService.scanFile(companyId, req.file.buffer, req.file.originalname, policy, req.user?.id);
            return sendSuccess(res, scanResult, 'Attendance spreadsheet scanned and reconciled successfully');
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to scan attendance spreadsheet', 400);
        }
    }
    /**
     * Endpoint 2: POST /attendance/bulk-upload/apply
     * Applies the scanned batch in an atomic transaction with explicit manual override decisions and concurrency checks.
     */
    static async applyBulkAttendance(req, res) {
        try {
            const companyId = req.user?.companyId;
            if (!companyId) {
                return sendError(res, 'Authentication required', 401);
            }
            const { token, decisions, remarks } = req.body;
            if (!token) {
                return sendError(res, 'Batch session token is required to apply changes.', 400);
            }
            const result = await BulkAttendanceUploadService.applyBulkUpload(companyId, token, decisions || {}, req.user?.id, remarks);
            return sendSuccess(res, result, result.message, 200);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to apply bulk attendance changes', 400);
        }
    }
    /**
     * Endpoint 3: GET /attendance/bulk-upload/template
     * Downloads standard, long-format Excel template with instructions and guidance sheets.
     */
    static async downloadTemplate(req, res) {
        try {
            const companyId = req.user?.companyId;
            if (!companyId) {
                return sendError(res, 'Authentication required', 401);
            }
            const buffer = await BulkAttendanceUploadService.generateTemplate(companyId);
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.setHeader('Content-Disposition', 'attachment; filename="bulk_attendance_upload_template.xlsx"');
            return res.status(200).send(buffer);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to generate attendance template', 500);
        }
    }
    /**
     * Endpoint 4: GET /attendance/bulk-upload/report/:token
     * Downloads completion or audit report in Excel or CSV format.
     */
    static async downloadReport(req, res) {
        try {
            const companyId = req.user?.companyId;
            if (!companyId) {
                return sendError(res, 'Authentication required', 401);
            }
            const token = String(req.params.token || '');
            const format = (req.query.format === 'csv' ? 'csv' : 'xlsx');
            if (!token) {
                return sendError(res, 'Batch token is required.', 400);
            }
            const buffer = await BulkAttendanceUploadService.generateReport(companyId, token, format);
            if (format === 'csv') {
                res.setHeader('Content-Type', 'text/csv');
                res.setHeader('Content-Disposition', `attachment; filename="bulk_attendance_report_${token.slice(0, 8)}.csv"`);
            }
            else {
                res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
                res.setHeader('Content-Disposition', `attachment; filename="bulk_attendance_report_${token.slice(0, 8)}.xlsx"`);
            }
            return res.status(200).send(buffer);
        }
        catch (error) {
            return sendError(res, error.message || 'Failed to generate report', 500);
        }
    }
}
