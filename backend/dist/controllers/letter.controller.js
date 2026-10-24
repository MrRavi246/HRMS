import { LetterService } from '../services/letter.service.js';
import { sendSuccess, sendError, sendForbidden, sendNotFound } from '../utils/response.js';
export class LetterController {
    /**
     * GET /letters/prefill?type=&applicationId=|employeeId=
     */
    static async prefillLetter(req, res) {
        try {
            const companyId = req.user.companyId;
            const { type, applicationId, employeeId } = req.query;
            if (!type || typeof type !== 'string') {
                return sendError(res, 'Letter type parameter is required.', 400);
            }
            const prefill = await LetterService.getPrefill(companyId, type, applicationId, employeeId);
            return sendSuccess(res, prefill, 'Letter fields prefilled successfully');
        }
        catch (err) {
            return sendError(res, err.message || 'Failed to prefill letter', 500);
        }
    }
    /**
     * POST /letters/generate
     */
    static async generateLetter(req, res) {
        try {
            const companyId = req.user.companyId;
            const userId = req.user.id;
            const { type, applicationId, employeeId, fields } = req.body;
            if (!type || !fields) {
                return sendError(res, 'Letter type and fields are required.', 400);
            }
            const meta = {
                ipAddress: req.ip || req.socket.remoteAddress,
                userAgent: req.headers['user-agent'],
            };
            const letter = await LetterService.generateLetter(companyId, { type, applicationId, employeeId, fields }, userId, meta);
            return sendSuccess(res, letter, `${type} letter generated successfully`, 201);
        }
        catch (err) {
            if (err.message && err.message.startsWith('MISSING_FIELD:')) {
                return sendError(res, err.message.replace('MISSING_FIELD: ', ''), 400);
            }
            return sendError(res, err.message || 'Failed to generate letter', 500);
        }
    }
    /**
     * GET /letters?applicationId=&employeeId=&type=
     */
    static async getLetterHistory(req, res) {
        try {
            const companyId = req.user.companyId;
            const { applicationId, employeeId, type } = req.query;
            const letters = await LetterService.getLetters(companyId, {
                applicationId: applicationId,
                employeeId: employeeId,
                letterType: type,
            });
            return sendSuccess(res, letters, 'Letter history retrieved successfully');
        }
        catch (err) {
            return sendError(res, err.message || 'Failed to fetch letter history', 500);
        }
    }
    /**
     * GET /letters/:id/download
     */
    static async downloadLetter(req, res) {
        try {
            const companyId = req.user.companyId;
            const letterId = req.params.id;
            const callerRole = typeof req.user.role === 'string'
                ? req.user.role
                : req.user.role?.name || 'employee';
            const caller = {
                id: req.user.id,
                role: callerRole,
                employeeId: req.user.employee?.id,
            };
            const meta = {
                ipAddress: req.ip || req.socket.remoteAddress,
                userAgent: req.headers['user-agent'],
            };
            const { letter, filePath } = await LetterService.getLetterForDownload(companyId, String(letterId), caller, meta);
            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('Content-Disposition', `inline; filename="${letter.fileName}"`);
            return res.sendFile(filePath);
        }
        catch (err) {
            if (err.message && err.message.startsWith('FORBIDDEN:')) {
                return sendForbidden(res, err.message.replace('FORBIDDEN: ', ''));
            }
            if (err.message && (err.message.startsWith('NOT_FOUND:') || err.message.startsWith('FILE_NOT_FOUND:'))) {
                return sendNotFound(res, err.message);
            }
            return sendError(res, err.message || 'Failed to download letter', 500);
        }
    }
}
