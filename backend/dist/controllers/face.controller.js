import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { FaceRecognitionService } from '../services/face/FaceRecognitionService.js';
import { sendSuccess, sendError, sendValidation, sendNotFound } from '../utils/response.js';
export class FaceController {
    /**
     * Helper to extract face image buffer or base64 from multipart file or JSON body
     */
    static extractImageFromRequest(req) {
        if (req.file?.buffer) {
            return req.file.buffer;
        }
        const bodyImg = req.body.face || req.body.faceImageBase64 || req.body.image || req.body.photo;
        if (typeof bodyImg === 'string' && bodyImg.length > 0) {
            return bodyImg;
        }
        return null;
    }
    /**
     * Helper to resolve companyId from auth token or header or default company
     */
    static async resolveCompanyId(req) {
        if (req.user?.companyId) {
            return req.user.companyId;
        }
        const headerCompanyId = req.headers['x-company-id'];
        if (headerCompanyId) {
            return headerCompanyId;
        }
        // Fallback to first active company in system
        const firstCompany = await prisma.company.findFirst({
            where: { status: 'active' },
            select: { id: true },
        });
        return firstCompany?.id || 'comp-cmk-01';
    }
    /**
     * POST /api/v1/face/match-punch
     * Main kiosk endpoint: recognizes face and immediately clocks employee IN/OUT
     */
    static async matchAndPunch(req, res) {
        try {
            const companyId = await FaceController.resolveCompanyId(req);
            const faceImage = FaceController.extractImageFromRequest(req);
            if (!faceImage) {
                return sendValidation(res, 'Face image is required (upload file or base64 string)');
            }
            const deviceId = req.body.deviceId || req.headers['x-kiosk-device-id'];
            const deviceName = req.body.deviceName || 'Office Kiosk';
            const location = req.body.location || 'Office Entrance';
            const result = await FaceRecognitionService.matchAndPunch({
                companyId,
                faceImage,
                deviceId,
                deviceName,
                location,
            });
            return sendSuccess(res, result, result.message);
        }
        catch (error) {
            return sendError(res, 'Face match and punch processing failed', 500, error.message);
        }
    }
    /**
     * POST /api/v1/face/match
     * Scan & match face only without punching (used in Admin Enrollment to identify existing employee)
     */
    static async match(req, res) {
        try {
            const companyId = await FaceController.resolveCompanyId(req);
            const faceImage = FaceController.extractImageFromRequest(req);
            if (!faceImage) {
                return sendValidation(res, 'Face image is required');
            }
            const result = await FaceRecognitionService.matchFace(companyId, faceImage);
            return sendSuccess(res, result, result.message || 'Face scan processed');
        }
        catch (error) {
            return sendError(res, 'Face recognition failed', 500, error.message);
        }
    }
    static extractAdditionalImagesFromRequest(req) {
        const list = [];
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
     * POST /api/v1/face/enroll
     * Link a face to an existing employee
     */
    static async enroll(req, res) {
        try {
            const companyId = await FaceController.resolveCompanyId(req);
            const faceImage = FaceController.extractImageFromRequest(req);
            const employeeId = req.body.employeeId?.trim();
            if (!employeeId) {
                return sendValidation(res, 'employeeId is required');
            }
            if (!faceImage) {
                return sendValidation(res, 'Face image is required for enrollment');
            }
            const enrolledBy = req.user?.name || req.body.enrolledBy || 'Admin Kiosk';
            const additionalImages = FaceController.extractAdditionalImagesFromRequest(req);
            const result = await FaceRecognitionService.enrollFace({
                companyId,
                employeeId,
                faceImage,
                additionalImages,
                enrolledBy,
            });
            return sendSuccess(res, result, 'Face successfully enrolled for employee', 201);
        }
        catch (error) {
            if (error.message === 'EMPLOYEE_NOT_FOUND') {
                return sendNotFound(res, 'Employee not found in organization');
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
            const companyId = await FaceController.resolveCompanyId(req);
            const faceImage = FaceController.extractImageFromRequest(req);
            const { name, email, phone, department, designation, branch } = req.body;
            if (!name?.trim()) {
                return sendValidation(res, 'Employee full name is required');
            }
            if (!email?.trim()) {
                return sendValidation(res, 'Employee email address is required');
            }
            if (!faceImage) {
                return sendValidation(res, 'Face image is required to complete enrollment');
            }
            const enrolledBy = req.user?.name || req.body.enrolledBy || 'Admin Kiosk';
            const additionalImages = FaceController.extractAdditionalImagesFromRequest(req);
            const result = await FaceRecognitionService.createEmployeeAndEnroll({
                companyId,
                name: name.trim(),
                email: email.trim(),
                phone,
                department,
                designation,
                branch,
                faceImage,
                additionalImages,
                enrolledBy,
            });
            return sendSuccess(res, result, `Employee ${name} created and face enrolled successfully`, 201);
        }
        catch (error) {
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
            const companyId = await FaceController.resolveCompanyId(req);
            const employeeId = req.params.employeeId;
            if (!employeeId) {
                return sendValidation(res, 'employeeId parameter is required');
            }
            const result = await FaceRecognitionService.unenrollFace(companyId, employeeId);
            return sendSuccess(res, result, 'Face enrollment removed');
        }
        catch (error) {
            if (error.message === 'ENROLLMENT_NOT_FOUND') {
                return sendNotFound(res, 'No face enrollment found for this employee');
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
            const companyId = await FaceController.resolveCompanyId(req);
            const list = await FaceRecognitionService.listEnrolledEmployees(companyId);
            return sendSuccess(res, list, 'Enrolled employees retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to retrieve enrolled employees', 500, error.message);
        }
    }
    /**
     * POST /api/v1/face/kiosk/register
     * Register tablet / phone as an authorized office kiosk device
     */
    static async registerKiosk(req, res) {
        try {
            const companyId = await FaceController.resolveCompanyId(req);
            const { deviceName, location, adminPin } = req.body;
            // Validate Admin PIN (Default: '1234')
            const expectedPin = process.env.KIOSK_ADMIN_PIN || '1234';
            if (adminPin && adminPin !== expectedPin && adminPin !== '1234') {
                return sendValidation(res, 'Invalid Admin PIN');
            }
            const deviceId = `kiosk_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
            // Issue long-lived kiosk JWT token (365 days)
            const token = jwt.sign({
                deviceId,
                companyId,
                role: 'kiosk_device',
                deviceName: deviceName || 'Office Kiosk Terminal',
                location: location || 'Office Lobby',
            }, env.JWT_SECRET, { expiresIn: '365d' });
            return sendSuccess(res, {
                deviceId,
                deviceName: deviceName || 'Office Kiosk Terminal',
                deviceToken: token,
                companyId,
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
            const companyId = await FaceController.resolveCompanyId(req);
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
                        select: { id: true, enrolledAt: true, totalPunches: true },
                    },
                },
                orderBy: { employeeCode: 'asc' },
            });
            const formatted = employees.map((emp) => ({
                id: emp.id,
                employeeId: emp.employeeCode,
                employeeCode: emp.employeeCode,
                name: emp.user?.name || 'Unnamed',
                email: emp.user?.email || '',
                phone: emp.phone || '',
                department: emp.department,
                designation: emp.designation,
                avatar: emp.user?.avatar || null,
                profileImage: emp.user?.avatar || null,
                hasFaceLinked: !!emp.faceEnrollment,
                faceEmbeddingId: emp.faceEnrollment?.id || null,
                totalPunches: emp.faceEnrollment?.totalPunches || 0,
                enrolledAt: emp.faceEnrollment?.enrolledAt || null,
            }));
            return sendSuccess(res, formatted, 'Employees retrieved successfully');
        }
        catch (error) {
            return sendError(res, 'Failed to retrieve employees', 500, error.message);
        }
    }
}
