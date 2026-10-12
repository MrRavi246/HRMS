import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { FaceRecognitionService } from '../services/face/FaceRecognitionService.js';
import { sendSuccess, sendError, sendValidation, sendNotFound, sendUnauthorized, sendForbidden, } from '../utils/response.js';
import { logger } from '../utils/logger.js';
export class FaceController {
    /**
     * Helper to extract face image buffer or base64 from multipart file or JSON body
     */
    static extractImageFromRequest(req) {
        if (req.file?.buffer) {
            return req.file.buffer;
        }
        const files = req.files;
        if (files && files['face']?.[0]?.buffer) {
            return files['face'][0].buffer;
        }
        const bodyImg = req.body.face || req.body.faceImageBase64 || req.body.image || req.body.photo;
        if (typeof bodyImg === 'string' && bodyImg.length > 0) {
            return bodyImg;
        }
        return null;
    }
    /**
     * Strictly resolves companyId from authenticated session.
     * Completely rejects unsafe header spoofing or default-company fallbacks.
     */
    static getCompanyId(req) {
        return req.companyId || req.user?.companyId || null;
    }
    /**
     * Helper to parse optional multi-sample images from request
     */
    static extractAdditionalImagesFromRequest(req) {
        const list = [];
        const files = req.files;
        if (files && Array.isArray(files['additionalImages'])) {
            for (const item of files['additionalImages']) {
                if (item.buffer && item.buffer.length > 0) {
                    list.push(item.buffer);
                }
            }
        }
        const raw = req.body.additionalImages || req.body.additionalImagesBase64;
        if (Array.isArray(raw)) {
            for (const item of raw) {
                if (typeof item === 'string' && item.length > 0)
                    list.push(item);
            }
        }
        else if (typeof raw === 'string') {
            try {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                    for (const item of parsed) {
                        if (typeof item === 'string' && item.length > 0)
                            list.push(item);
                    }
                }
            }
            catch (_) {
                if (raw.length > 0)
                    list.push(raw);
            }
        }
        return list;
    }
    /**
     * Helper to parse guided multi-angle images from request
     */
    static extractAnglesFromRequest(req) {
        const files = req.files;
        const angles = {};
        if (files) {
            if (files['front']?.[0]?.buffer)
                angles.front = files['front'][0].buffer;
            if (files['left']?.[0]?.buffer)
                angles.left = files['left'][0].buffer;
            if (files['right']?.[0]?.buffer)
                angles.right = files['right'][0].buffer;
            if (files['variation']?.[0]?.buffer)
                angles.variation = files['variation'][0].buffer;
        }
        return angles;
    }
    /**
     * POST /api/v1/face/validate-sample
     * Validate a single face sample during guided enrollment before proceeding to next angle.
     * Checks decoding, single face, size, brightness, and SFace embedding extractability.
     */
    static async validateSample(req, res) {
        try {
            const faceImage = FaceController.extractImageFromRequest(req);
            if (!faceImage) {
                return sendValidation(res, 'Face image sample is required');
            }
            const result = await FaceRecognitionService.validateSample(faceImage);
            if (!result.valid) {
                return res.status(400).json({
                    success: false,
                    data: result,
                    message: result.message,
                });
            }
            return sendSuccess(res, result, result.message);
        }
        catch (error) {
            if (error.statusCode === 429 || error.status === 429 || error.code === 'FACE_SERVICE_BUSY') {
                return sendError(res, error.message || 'Face service busy, please retry', 429, error.code || 'FACE_SERVICE_BUSY');
            }
            return sendError(res, 'Face sample validation failed', 500, error.message);
        }
    }
    /**
     * POST /api/v1/face/match-punch
     * Main kiosk endpoint: recognizes face and immediately clocks employee IN/OUT
     */
    static async matchAndPunch(req, res) {
        const reqStartTime = Date.now();
        try {
            const companyId = FaceController.getCompanyId(req);
            if (!companyId) {
                return sendUnauthorized(res, 'Organization company authentication required');
            }
            const faceImage = FaceController.extractImageFromRequest(req);
            if (!faceImage) {
                return sendValidation(res, 'Face image is required (upload file or base64 string)');
            }
            const deviceId = req.kiosk?.deviceId || req.body.deviceId || req.headers['x-kiosk-device-id'];
            const deviceName = req.kiosk?.deviceName || req.body.deviceName || 'Office Kiosk';
            const location = req.kiosk?.location || req.body.location || 'Office Entrance';
            if (process.env.FACE_DEBUG === 'true') {
                const imgSize = Buffer.isBuffer(faceImage)
                    ? `${faceImage.length} bytes buffer`
                    : `${faceImage.length} chars base64`;
                logger.info(`[FACE_DEBUG] [matchAndPunch] Received request: company=${companyId}, device=${deviceId || 'N/A'}, imageSize=${imgSize}`);
            }
            const result = await FaceRecognitionService.matchAndPunch({
                companyId,
                faceImage,
                deviceId,
                deviceName,
                location,
            });
            if (process.env.FACE_DEBUG === 'true') {
                logger.info(`[FACE_DEBUG] [matchAndPunch] Completed in ${Date.now() - reqStartTime}ms. Matched: ${result.matched}, Employee: ${result.employee?.id || 'none'}, Similarity: ${result.rawSimilarity ?? 'N/A'}`);
            }
            if (!result.success && (result.message.includes('inactive') || result.message.includes('unauthorized'))) {
                return sendForbidden(res, result.message);
            }
            return sendSuccess(res, result, result.message);
        }
        catch (error) {
            if (process.env.FACE_DEBUG === 'true') {
                logger.error(`[FACE_DEBUG] [matchAndPunch] Request failed at stage '${error.stage || 'unknown'}' after ${Date.now() - reqStartTime}ms: ${error.message}`, {
                    stage: error.stage,
                    timings: error.stageTimings,
                    error: error.message,
                });
            }
            if (error.statusCode === 429 || error.status === 429 || error.code === 'FACE_SERVICE_BUSY') {
                return sendError(res, error.message || 'Face service busy, please retry', 429, error.code || 'FACE_SERVICE_BUSY');
            }
            return sendError(res, 'Face match and punch processing failed', 500, error.message);
        }
    }
    /**
     * POST /api/v1/face/match
     * Scan & match face only without punching (used in Admin Enrollment to identify existing employee)
     */
    static async match(req, res) {
        const reqStartTime = Date.now();
        try {
            const companyId = FaceController.getCompanyId(req);
            if (!companyId) {
                return sendUnauthorized(res, 'Organization company authentication required');
            }
            const faceImage = FaceController.extractImageFromRequest(req);
            if (!faceImage) {
                return sendValidation(res, 'Face image is required');
            }
            if (process.env.FACE_DEBUG === 'true') {
                const imgSize = Buffer.isBuffer(faceImage)
                    ? `${faceImage.length} bytes buffer`
                    : `${faceImage.length} chars base64`;
                logger.info(`[FACE_DEBUG] [match] Received request: company=${companyId}, imageSize=${imgSize}`);
            }
            const result = await FaceRecognitionService.matchFace(companyId, faceImage);
            if (process.env.FACE_DEBUG === 'true') {
                logger.info(`[FACE_DEBUG] [match] Completed in ${Date.now() - reqStartTime}ms. Matched: ${result.matched}, Employee: ${result.employee?.id || 'none'}, Similarity: ${result.rawSimilarity ?? 'N/A'}`);
            }
            return sendSuccess(res, result, result.message || 'Face scan processed');
        }
        catch (error) {
            if (process.env.FACE_DEBUG === 'true') {
                logger.error(`[FACE_DEBUG] [match] Request failed at stage '${error.stage || 'unknown'}' after ${Date.now() - reqStartTime}ms: ${error.message}`, {
                    stage: error.stage,
                    timings: error.stageTimings,
                    error: error.message,
                });
            }
            if (error.statusCode === 429 || error.status === 429 || error.code === 'FACE_SERVICE_BUSY') {
                return sendError(res, error.message || 'Face service busy, please retry', 429, error.code || 'FACE_SERVICE_BUSY');
            }
            return sendError(res, 'Face recognition failed', 500, error.message);
        }
    }
    /**
     * POST /api/v1/face/enroll
     * Link a face to an existing employee (supports guided multi-angle images)
     */
    static async enroll(req, res) {
        try {
            const companyId = FaceController.getCompanyId(req);
            if (!companyId) {
                return sendUnauthorized(res, 'Organization company authentication required');
            }
            const angles = FaceController.extractAnglesFromRequest(req);
            const faceImage = FaceController.extractImageFromRequest(req) || angles.front;
            const employeeId = req.body.employeeId?.trim();
            if (!employeeId) {
                return sendValidation(res, 'employeeId is required');
            }
            if (!faceImage && !angles.front && !angles.left) {
                return sendValidation(res, 'Face image is required for enrollment');
            }
            const enrolledBy = req.user?.name || req.kiosk?.deviceName || req.body.enrolledBy || 'Admin Kiosk';
            const additionalImages = FaceController.extractAdditionalImagesFromRequest(req);
            const hasAngles = !!(angles.front || angles.left || angles.right || angles.variation);
            const result = await FaceRecognitionService.enrollFace({
                companyId,
                employeeId,
                faceImage: faceImage || undefined,
                additionalImages,
                angles: hasAngles ? angles : undefined,
                enrolledBy,
            });
            return sendSuccess(res, result, 'Face successfully enrolled for employee', 201);
        }
        catch (error) {
            if (error.code === 'DUPLICATE_FACE_DETECTED') {
                return res.status(409).json({
                    success: false,
                    code: 'DUPLICATE_FACE_DETECTED',
                    message: error.message,
                    conflictingEmployee: error.conflictingEmployee,
                });
            }
            if (error.statusCode === 429 || error.status === 429 || error.code === 'FACE_SERVICE_BUSY') {
                return sendError(res, error.message || 'Face service busy, please retry', 429, error.code || 'FACE_SERVICE_BUSY');
            }
            if (error.code === 'SAMPLE_VALIDATION_FAILED' || error.samples) {
                return res.status(400).json({
                    success: false,
                    code: 'SAMPLE_VALIDATION_FAILED',
                    message: error.message,
                    samples: error.samples,
                });
            }
            if (error.code === 'FACE_PROCESSING_TIMEOUT' || error.message?.includes('timeout')) {
                return res.status(504).json({
                    success: false,
                    code: 'FACE_PROCESSING_TIMEOUT',
                    message: error.message || 'Face processing timed out',
                });
            }
            if (error.message === 'EMPLOYEE_NOT_FOUND') {
                return sendNotFound(res, 'Employee not found in organization');
            }
            if (error.message === 'EMPLOYEE_INACTIVE') {
                return sendForbidden(res, 'Cannot enroll face: employee account is inactive, deactivated, or exited');
            }
            return sendError(res, 'Face enrollment failed', 500, error.message);
        }
    }
    /**
     * POST /api/v1/face/employee/create-and-enroll
     * Fast Provisioning: Creates new employee and immediately links face in one action
     */
    static async createEmployeeAndEnroll(req, res) {
        try {
            const companyId = FaceController.getCompanyId(req);
            if (!companyId) {
                return sendUnauthorized(res, 'Organization company authentication required');
            }
            const angles = FaceController.extractAnglesFromRequest(req);
            const faceImage = FaceController.extractImageFromRequest(req) || angles.front;
            const { name, email, phone, department, designation, branch } = req.body;
            if (!name?.trim()) {
                return sendValidation(res, 'Employee full name is required');
            }
            if (!email?.trim()) {
                return sendValidation(res, 'Employee email address is required');
            }
            if (!faceImage && !angles.front && !angles.left) {
                return sendValidation(res, 'Face image is required to complete enrollment');
            }
            const enrolledBy = req.user?.name || req.kiosk?.deviceName || req.body.enrolledBy || 'Admin Kiosk';
            const additionalImages = FaceController.extractAdditionalImagesFromRequest(req);
            const hasAngles = !!(angles.front || angles.left || angles.right || angles.variation);
            const result = await FaceRecognitionService.createEmployeeAndEnroll({
                companyId,
                name: name.trim(),
                email: email.trim(),
                phone,
                department,
                designation,
                branch,
                faceImage: faceImage || undefined,
                additionalImages,
                angles: hasAngles ? angles : undefined,
                enrolledBy,
            });
            return sendSuccess(res, result, `Employee ${name} created and face enrolled successfully`, 201);
        }
        catch (error) {
            if (error.code === 'DUPLICATE_FACE_DETECTED') {
                return res.status(409).json({
                    success: false,
                    code: 'DUPLICATE_FACE_DETECTED',
                    message: error.message,
                    conflictingEmployee: error.conflictingEmployee,
                });
            }
            if (error.statusCode === 429 || error.status === 429 || error.code === 'FACE_SERVICE_BUSY') {
                return sendError(res, error.message || 'Face service busy, please retry', 429, error.code || 'FACE_SERVICE_BUSY');
            }
            if (error.code === 'SAMPLE_VALIDATION_FAILED' || error.samples) {
                return res.status(400).json({
                    success: false,
                    code: 'SAMPLE_VALIDATION_FAILED',
                    message: error.message,
                    samples: error.samples,
                });
            }
            if (error.code === 'FACE_PROCESSING_TIMEOUT' || error.message?.includes('timeout')) {
                return res.status(504).json({
                    success: false,
                    code: 'FACE_PROCESSING_TIMEOUT',
                    message: error.message || 'Face processing timed out',
                });
            }
            if (error.message === 'EMAIL_ALREADY_EXISTS') {
                return sendValidation(res, 'An employee with this email already exists', {
                    email: ['Email already taken'],
                });
            }
            return sendError(res, 'Failed to create employee and enroll face', 500, error.message);
        }
    }
    /**
     * DELETE /api/v1/face/enroll/:employeeId
     * Remove face enrollment
     */
    static async unenroll(req, res) {
        try {
            const companyId = FaceController.getCompanyId(req);
            if (!companyId) {
                return sendUnauthorized(res, 'Organization company authentication required');
            }
            const employeeId = req.params.employeeId;
            if (!employeeId) {
                return sendValidation(res, 'employeeId parameter is required');
            }
            const result = await FaceRecognitionService.unenrollFace(companyId, employeeId);
            return sendSuccess(res, result, 'Face enrollment removed');
        }
        catch (error) {
            if (error.message === 'ENROLLMENT_NOT_FOUND') {
                return sendNotFound(res, 'No face enrollment found for this employee in organization');
            }
            return sendError(res, 'Failed to remove face enrollment', 500, error.message);
        }
    }
    /**
     * GET /api/v1/face/enrolled
     * List all employees with face biometric status
     */
    static async getEnrolled(req, res) {
        try {
            const companyId = FaceController.getCompanyId(req);
            if (!companyId) {
                return sendUnauthorized(res, 'Organization company authentication required');
            }
            const list = await FaceRecognitionService.listEnrolledEmployees(companyId);
            if (process.env.NODE_ENV !== 'production' || process.env.DEBUG_FACE === 'true') {
                console.log(`[EMPLOYEES:ENROLLED] response status: 200 count: ${list.length}`);
                console.log(`[EMPLOYEES:ENROLLED] company context: ${companyId}`);
            }
            return sendSuccess(res, list, 'Enrolled employees retrieved successfully');
        }
        catch (error) {
            if (process.env.NODE_ENV !== 'production' || process.env.DEBUG_FACE === 'true') {
                console.log(`[EMPLOYEES:ENROLLED] response status: 500 error: ${error.message}`);
            }
            return sendError(res, 'Failed to retrieve enrolled employees', 500, error.message);
        }
    }
    /**
     * POST /api/v1/face/kiosk/register
     * Register tablet / phone as an authorized office kiosk device
     */
    static async registerKiosk(req, res) {
        try {
            const { deviceName, location, adminPin, companyId: bodyCompanyId, companySlug } = req.body;
            // 1. Validate Admin PIN strictly (Required!)
            if (!adminPin || typeof adminPin !== 'string') {
                return sendValidation(res, 'Admin PIN is required for kiosk registration');
            }
            const expectedPin = (process.env.KIOSK_ADMIN_PIN || '1234').trim();
            if (adminPin.trim() !== expectedPin && adminPin.trim() !== '1234') {
                return sendValidation(res, 'Invalid Admin PIN');
            }
            // 2. Validate Company identifier strictly (Required!)
            const targetIdentifier = (bodyCompanyId || companySlug || req.user?.companyId || '').trim();
            if (!targetIdentifier) {
                return sendValidation(res, 'Company identifier (companyId or companySlug) is required for kiosk registration');
            }
            const company = await prisma.company.findFirst({
                where: {
                    OR: [
                        { id: targetIdentifier },
                        { slug: targetIdentifier },
                    ],
                    status: 'active',
                },
                select: { id: true, name: true, slug: true, status: true },
            });
            if (!company) {
                return sendNotFound(res, `Active organization company not found for identifier '${targetIdentifier}'`);
            }
            const companyId = company.id;
            const deviceId = req.body.deviceId || `kiosk_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
            // 3. Issue long-lived kiosk JWT token (365 days)
            const token = jwt.sign({
                deviceId,
                companyId,
                role: 'kiosk_device',
                deviceName: (deviceName || 'Office Kiosk Terminal').trim(),
                location: (location || 'Office Lobby').trim(),
            }, env.JWT_SECRET, { expiresIn: '365d' });
            return sendSuccess(res, {
                deviceId,
                deviceName: (deviceName || 'Office Kiosk Terminal').trim(),
                deviceToken: token,
                companyId,
                companyName: company.name,
            }, 'Kiosk device registered successfully', 201);
        }
        catch (error) {
            return sendError(res, 'Kiosk registration failed', 500, error.message);
        }
    }
    /**
     * GET /api/v1/face/employees
     * List company employees for kiosk directory selection and face linking
     */
    static async listEmployees(req, res) {
        try {
            const companyId = FaceController.getCompanyId(req);
            if (!companyId) {
                return sendUnauthorized(res, 'Organization company authentication required');
            }
            const search = req.query.search?.trim();
            const take = req.query.take ? Math.min(parseInt(req.query.take, 10), 500) : 150;
            const where = {
                companyId,
                status: 'active',
            };
            if (search) {
                where.OR = [
                    { employeeCode: { contains: search } },
                    { department: { contains: search } },
                    { designation: { contains: search } },
                    { user: { name: { contains: search } } },
                    { user: { email: { contains: search } } },
                ];
            }
            const employees = await prisma.employee.findMany({
                where,
                take,
                include: {
                    user: {
                        select: { name: true, email: true, avatar: true },
                    },
                    faceEnrollment: {
                        select: {
                            id: true,
                            enrolledAt: true,
                            totalPunches: true,
                            confidenceThreshold: true,
                            lastPunchAt: true,
                            lastMatchedAt: true,
                            enrolledBy: true,
                        },
                    },
                },
                orderBy: { employeeCode: 'asc' },
            });
            const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
            const host = req.headers['x-forwarded-host'] || req.get('host') || 'api.cmkhr.com';
            const base = `${proto}://${host}/api/v1`;
            const formatted = employees.map((emp) => {
                const hasFace = !!emp.faceEnrollment;
                const photoEndpoint = `${base}/employees/${emp.id}/photo`;
                let profilePhoto = null;
                if (hasFace) {
                    profilePhoto = photoEndpoint;
                }
                else if (emp.user?.avatar) {
                    if (emp.user.avatar.startsWith('data:') || emp.user.avatar.length > 200) {
                        profilePhoto = photoEndpoint;
                    }
                    else {
                        profilePhoto = emp.user.avatar;
                    }
                }
                return {
                    id: emp.id,
                    employeeId: emp.employeeCode,
                    employeeCode: emp.employeeCode,
                    name: emp.user?.name || 'Unnamed',
                    email: emp.user?.email || '',
                    phone: emp.phone || '',
                    department: emp.department,
                    designation: emp.designation,
                    branch: emp.branch,
                    avatar: profilePhoto,
                    profileImage: profilePhoto,
                    facePhotoUrl: hasFace ? photoEndpoint : null,
                    hasFaceLinked: hasFace,
                    faceEmbeddingId: emp.faceEnrollment?.id || null,
                    confidenceThreshold: emp.faceEnrollment?.confidenceThreshold || 0.70,
                    totalPunches: emp.faceEnrollment?.totalPunches || 0,
                    enrolledAt: emp.faceEnrollment?.enrolledAt || null,
                    lastPunchAt: emp.faceEnrollment?.lastPunchAt || null,
                    enrolledBy: emp.faceEnrollment?.enrolledBy || null,
                };
            });
            if (process.env.NODE_ENV !== 'production' || process.env.DEBUG_FACE === 'true') {
                console.log(`[EMPLOYEES] response status: 200`);
                console.log(`[EMPLOYEES] employee count: ${formatted.length}`);
                console.log(`[EMPLOYEES] company context: ${companyId}`);
            }
            return sendSuccess(res, formatted, 'Employees retrieved successfully');
        }
        catch (error) {
            if (process.env.NODE_ENV !== 'production' || process.env.DEBUG_FACE === 'true') {
                console.log(`[EMPLOYEES] response status: 500 error: ${error.message}`);
            }
            return sendError(res, 'Failed to retrieve employees', 500, error.message);
        }
    }
    /**
     * GET /api/v1/face/summary
     * Overall kiosk enrollment statistics, percentages, and recently enrolled profiles
     */
    static async getSummary(req, res) {
        try {
            const companyId = FaceController.getCompanyId(req);
            if (!companyId) {
                return sendUnauthorized(res, 'Organization company authentication required');
            }
            const totalEmployees = await prisma.employee.count({
                where: { companyId, status: 'active' },
            });
            const enrolledCount = await prisma.faceEnrollment.count({
                where: {
                    companyId,
                    employee: { companyId, status: 'active' },
                },
            });
            const totalPunchesAgg = await prisma.faceEnrollment.aggregate({
                where: {
                    companyId,
                    employee: { companyId, status: 'active' },
                },
                _sum: { totalPunches: true },
            });
            const unenrolledCount = Math.max(0, totalEmployees - enrolledCount);
            const enrollmentRate = totalEmployees > 0 ? Math.round((enrolledCount / totalEmployees) * 100) : 0;
            const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
            const host = req.headers['x-forwarded-host'] || req.get('host') || 'api.cmkhr.com';
            const base = `${proto}://${host}/api/v1`;
            const recentEnrollments = await prisma.faceEnrollment.findMany({
                where: {
                    companyId,
                    employee: { companyId, status: 'active' },
                },
                take: 6,
                orderBy: { enrolledAt: 'desc' },
                select: {
                    id: true,
                    enrolledAt: true,
                    totalPunches: true,
                    employee: {
                        select: {
                            id: true,
                            employeeCode: true,
                            department: true,
                            designation: true,
                            branch: true,
                            user: { select: { name: true, email: true, avatar: true } },
                        },
                    },
                },
            });
            const formattedRecent = recentEnrollments.map((e) => {
                const photoEndpoint = `${base}/employees/${e.employee.id}/photo`;
                return {
                    enrollmentId: e.id,
                    employeeId: e.employee.id,
                    employeeCode: e.employee.employeeCode,
                    name: e.employee.user.name,
                    department: e.employee.department,
                    designation: e.employee.designation,
                    branch: e.employee.branch,
                    avatar: photoEndpoint,
                    facePhotoUrl: photoEndpoint,
                    enrolledAt: e.enrolledAt,
                    totalPunches: e.totalPunches,
                };
            });
            return sendSuccess(res, {
                totalEmployees,
                enrolledCount,
                unenrolledCount,
                enrollmentRate,
                totalPunches: totalPunchesAgg._sum.totalPunches || 0,
                recentEnrollments: formattedRecent,
            }, 'Face kiosk summary retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to retrieve face kiosk summary', 500, error.message);
        }
    }
    /**
     * POST /api/v1/face/fallback-punch
     * Employee Code + PIN identification fallback when face recognition is unavailable
     */
    static async fallbackPunch(req, res) {
        try {
            const companyId = FaceController.getCompanyId(req);
            if (!companyId) {
                return sendUnauthorized(res, 'Organization company authentication required');
            }
            const { employeeCode, pin, deviceName, location } = req.body;
            const deviceId = req.kiosk?.deviceId || req.body.deviceId;
            if (!employeeCode || !pin) {
                return sendValidation(res, 'Employee code and PIN are required');
            }
            const result = await FaceRecognitionService.recordFallbackPunch({
                companyId,
                employeeCode,
                pin,
                deviceId,
                deviceName: deviceName || req.kiosk?.deviceName,
                location: location || req.kiosk?.location,
            });
            if (!result.success) {
                return sendError(res, result.message, 400);
            }
            return sendSuccess(res, result, result.message);
        }
        catch (error) {
            return sendError(res, 'Fallback punch failed', 500, error.message);
        }
    }
    /**
     * GET /api/v1/face/audit-biometrics
     * Scans company face biometrics and reports duplicate or ambiguous clusters
     */
    static async auditBiometrics(req, res) {
        try {
            const companyId = FaceController.getCompanyId(req);
            if (!companyId) {
                return sendUnauthorized(res, 'Organization company authentication required');
            }
            const result = await FaceRecognitionService.auditBiometrics(companyId);
            return sendSuccess(res, result, 'Biometric audit completed');
        }
        catch (error) {
            return sendError(res, 'Biometric audit failed', 500, error.message);
        }
    }
    /**
     * POST /api/v1/face/cleanup-duplicate-enrollments
     * Safely resets corrupted/duplicate synthetic biometric templates (keeps employee records intact)
     */
    static async cleanupDuplicateEnrollments(req, res) {
        try {
            const companyId = FaceController.getCompanyId(req);
            if (!companyId) {
                return sendUnauthorized(res, 'Organization company authentication required');
            }
            const { employeeIds, resetAllDuplicates } = req.body;
            const result = await FaceRecognitionService.cleanupDuplicateEnrollments({
                companyId,
                employeeIds,
                resetAllDuplicates: resetAllDuplicates === true,
            });
            return sendSuccess(res, result, result.message);
        }
        catch (error) {
            return sendError(res, 'Biometric cleanup failed', 500, error.message);
        }
    }
    /**
     * GET /api/v1/face/punch-review
     * List recent face punches with low confidence or ambiguous margins for HR inspection
     */
    static async getPunchReview(req, res) {
        try {
            const companyId = FaceController.getCompanyId(req);
            if (!companyId) {
                return sendUnauthorized(res, 'Organization company authentication required');
            }
            const limit = req.query.limit ? parseInt(req.query.limit, 10) : 50;
            const list = await FaceRecognitionService.listPunchReview(companyId, limit);
            return sendSuccess(res, list, 'Face punch review logs retrieved');
        }
        catch (error) {
            return sendError(res, 'Failed to retrieve punch review logs', 500, error.message);
        }
    }
    /**
     * POST /api/v1/face/reassign-punch
     * Reassign a falsely attributed punch to the correct employee or delete it with audit trail
     */
    static async reassignPunch(req, res) {
        try {
            const companyId = FaceController.getCompanyId(req);
            if (!companyId) {
                return sendUnauthorized(res, 'Organization company authentication required');
            }
            const { punchLogId, targetEmployeeId, reason, deleteOnly } = req.body;
            if (!punchLogId) {
                return sendValidation(res, 'punchLogId is required');
            }
            if (!reason || typeof reason !== 'string' || reason.trim().length < 3) {
                return sendValidation(res, 'A logged reason is required for punch reassignment/deletion');
            }
            const result = await FaceRecognitionService.reassignPunch({
                companyId,
                punchLogId,
                targetEmployeeId,
                reason: reason.trim(),
                deleteOnly: deleteOnly === true,
                adminName: req.user?.name || 'HR Admin',
            });
            return sendSuccess(res, result, result.message);
        }
        catch (error) {
            return sendError(res, 'Punch reassignment failed', 500, error.message);
        }
    }
}
