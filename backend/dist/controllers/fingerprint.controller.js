import { FingerprintRecognitionService } from '../services/fingerprint/FingerprintRecognitionService.js';
import { sendSuccess, sendError, sendValidation, sendUnauthorized, } from '../utils/response.js';
import { logger } from '../utils/logger.js';
export class FingerprintController {
    static getCompanyId(req) {
        return req.companyId || req.user?.companyId || null;
    }
    /**
     * POST /api/v1/fingerprint/match-punch
     * Match finger template 1:N and automatically execute attendance punch.
     */
    static async matchAndPunch(req, res) {
        try {
            const companyId = FingerprintController.getCompanyId(req);
            if (!companyId) {
                return sendUnauthorized(res, 'Organization company authentication required');
            }
            const template = req.body.template || req.body.fingerprintTemplate || req.body.isoTemplate;
            const employeeId = req.body.employeeId;
            if (!template && !employeeId) {
                return sendValidation(res, 'Fingerprint template or employee ID is required');
            }
            const deviceId = req.kiosk?.deviceId || req.body.deviceId || req.headers['x-kiosk-device-id'];
            const deviceName = req.kiosk?.deviceName || req.body.deviceName || 'Office Kiosk';
            const location = req.kiosk?.location || req.body.location || 'Office Entrance';
            const source = req.body.source === 'fingerprint_phone' ? 'fingerprint_phone' : 'fingerprint_usb';
            const result = await FingerprintRecognitionService.matchAndPunch({
                companyId,
                template,
                employeeId,
                deviceId,
                deviceName,
                location,
                source,
            });
            if (!result.success) {
                return res.status(200).json({
                    success: false,
                    matched: false,
                    message: result.message,
                });
            }
            return sendSuccess(res, result, result.message);
        }
        catch (error) {
            logger.error('[FingerprintController] matchAndPunch error:', error);
            return sendError(res, error.message || 'Fingerprint match and punch failed', 500);
        }
    }
    /**
     * POST /api/v1/fingerprint/match
     * Match finger template 1:N without marking punch (for check / validation).
     */
    static async match(req, res) {
        try {
            const companyId = FingerprintController.getCompanyId(req);
            if (!companyId) {
                return sendUnauthorized(res, 'Organization company authentication required');
            }
            const template = req.body.template || req.body.fingerprintTemplate || req.body.isoTemplate;
            if (!template) {
                return sendValidation(res, 'Fingerprint template data is required');
            }
            const match = await FingerprintRecognitionService.matchFingerprint(companyId, template);
            return sendSuccess(res, match, match.message);
        }
        catch (error) {
            logger.error('[FingerprintController] match error:', error);
            return sendError(res, error.message || 'Fingerprint match verification failed', 500);
        }
    }
    /**
     * POST /api/v1/fingerprint/enroll
     * Enroll a fingerprint for an employee with explicit consent and duplicate check.
     */
    static async enroll(req, res) {
        try {
            const companyId = FingerprintController.getCompanyId(req);
            if (!companyId) {
                return sendUnauthorized(res, 'Organization company authentication required');
            }
            const { employeeId, fingerIndex = 1, fingerName = 'RIGHT_THUMB', template, qualityScore = 0.85, consentGiven } = req.body;
            if (!employeeId) {
                return sendValidation(res, 'Employee ID is required');
            }
            if (!template) {
                return sendValidation(res, 'Fingerprint template is required');
            }
            if (!consentGiven) {
                return sendValidation(res, 'Explicit biometric consent must be accepted (DPDP Act compliance)');
            }
            const result = await FingerprintRecognitionService.enrollFingerprint({
                companyId,
                employeeId,
                fingerIndex: Number(fingerIndex),
                fingerName: String(fingerName),
                template,
                qualityScore: Number(qualityScore),
                consentGiven: Boolean(consentGiven),
                enrolledBy: req.user?.id || req.kiosk?.deviceId || 'Admin',
            });
            return sendSuccess(res, result, result.message);
        }
        catch (error) {
            logger.error('[FingerprintController] enroll error:', error);
            if (error.message.includes('conflict') || error.message.includes('already enrolled')) {
                return res.status(409).json({ success: false, message: error.message });
            }
            return sendError(res, error.message || 'Fingerprint enrollment failed', 500);
        }
    }
    /**
     * DELETE /api/v1/fingerprint/enroll/:employeeId
     * Delete biometric fingerprint record for an employee.
     */
    static async unenroll(req, res) {
        try {
            const companyId = FingerprintController.getCompanyId(req);
            if (!companyId) {
                return sendUnauthorized(res, 'Organization company authentication required');
            }
            const employeeId = Array.isArray(req.params.employeeId) ? req.params.employeeId[0] : req.params.employeeId;
            if (!employeeId) {
                return sendValidation(res, 'Employee ID parameter is required');
            }
            const fingerIndex = req.query.fingerIndex ? Number(req.query.fingerIndex) : undefined;
            const result = await FingerprintRecognitionService.deleteEnrollment(companyId, employeeId, fingerIndex, req.user?.id || 'Admin');
            return sendSuccess(res, result, result.message);
        }
        catch (error) {
            logger.error('[FingerprintController] unenroll error:', error);
            return sendError(res, error.message || 'Fingerprint removal failed', 500);
        }
    }
    /**
     * GET /api/v1/fingerprint/enrolled
     * List all enrolled employees with their finger counts.
     */
    static async getEnrolled(req, res) {
        try {
            const companyId = FingerprintController.getCompanyId(req);
            if (!companyId) {
                return sendUnauthorized(res, 'Organization company authentication required');
            }
            const list = await FingerprintRecognitionService.getEnrolledList(companyId);
            return sendSuccess(res, list);
        }
        catch (error) {
            logger.error('[FingerprintController] getEnrolled error:', error);
            return sendError(res, error.message || 'Failed to retrieve enrolled fingerprints', 500);
        }
    }
    /**
     * GET /api/v1/fingerprint/summary
     * Aggregated metrics for HR Dashboard.
     */
    static async getSummary(req, res) {
        try {
            const companyId = FingerprintController.getCompanyId(req);
            if (!companyId) {
                return sendUnauthorized(res, 'Organization company authentication required');
            }
            const summary = await FingerprintRecognitionService.getSummary(companyId);
            return sendSuccess(res, summary);
        }
        catch (error) {
            logger.error('[FingerprintController] getSummary error:', error);
            return sendError(res, error.message || 'Failed to retrieve fingerprint summary', 500);
        }
    }
}
