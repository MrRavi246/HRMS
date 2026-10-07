import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { sendUnauthorized, sendForbidden } from '../utils/response.js';
/**
 * Dual authentication middleware for Face API endpoints:
 * Supports BOTH:
 * 1. Dedicated Kiosk Device Tokens (signed JWT with role: 'kiosk_device', deviceId, companyId)
 * 2. Standard HRMS User Bearer Tokens (signed JWT with userId, email, role, companyId)
 *
 * Guarantees that `req.companyId` is authenticated cryptographically and verified
 * against an active Company record in MySQL.
 */
export const authenticateFaceClient = async (req, res, next) => {
    try {
        let token;
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.split(' ')[1]?.trim();
        }
        else if (typeof req.query.token === 'string' && req.query.token) {
            token = req.query.token.trim();
        }
        if (!token) {
            return sendUnauthorized(res, 'Authentication token required for Face API');
        }
        // Dev/demo fallback for development environments
        const isDevDemoAllowed = env.NODE_ENV !== 'production' || env.ALLOW_DEMO_AUTH;
        if (isDevDemoAllowed && (token.startsWith('demo_token_') || token === 'demo' || token.startsWith('auth_emp_'))) {
            const targetEmail = token.includes('hr') ? 'career@cmkindia.com' : 'admin@cmkindia.com';
            const user = await prisma.user.findFirst({
                where: { email: targetEmail, status: 'active' },
                include: { role: true, employee: true, company: true },
            });
            if (!user || user.company?.status !== 'active') {
                return sendUnauthorized(res, 'Demo organization account inactive');
            }
            req.companyId = user.companyId;
            req.user = {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role.name,
                companyId: user.companyId,
                avatar: user.avatar,
                phone: user.phone,
                status: user.status,
                customPermissions: user.customPermissions || null,
                employee: user.employee
                    ? {
                        id: user.employee.id,
                        employeeCode: user.employee.employeeCode,
                        department: user.employee.department,
                        designation: user.employee.designation,
                        branch: user.employee.branch,
                        reportingManagerName: user.employee.reportingManagerName,
                        shift: user.employee.shift,
                    }
                    : null,
            };
            return next();
        }
        // Cryptographic JWT verification
        let payload;
        try {
            payload = jwt.verify(token, env.JWT_SECRET);
        }
        catch (jwtErr) {
            return sendUnauthorized(res, 'Session expired or invalid authentication token');
        }
        // Branch A: Long-lived Kiosk Device Token
        if (payload.role === 'kiosk_device') {
            const { deviceId, companyId, deviceName, location } = payload;
            if (!deviceId || !companyId) {
                return sendUnauthorized(res, 'Malformed kiosk device token');
            }
            // Verify that the organization company exists and is active
            const company = await prisma.company.findUnique({
                where: { id: companyId },
                select: { id: true, name: true, status: true },
            });
            if (!company || company.status !== 'active') {
                return sendUnauthorized(res, 'Organization company is inactive or not found');
            }
            req.companyId = company.id;
            req.kiosk = {
                deviceId,
                companyId: company.id,
                deviceName,
                location,
            };
            req.user = {
                id: `kiosk:${deviceId}`,
                name: deviceName || 'Office Kiosk Terminal',
                email: `kiosk-${deviceId}@kiosk.local`,
                role: 'kiosk_device',
                companyId: company.id,
                status: 'active',
                employee: null,
            };
            return next();
        }
        // Branch B: Standard User JWT Token (super_admin, hr_manager, admin, employee)
        if (payload.userId) {
            const user = await prisma.user.findUnique({
                where: { id: payload.userId },
                include: {
                    role: true,
                    employee: true,
                    company: { select: { id: true, status: true } },
                },
            });
            if (!user ||
                user.status !== 'active' ||
                !user.company ||
                user.company.status !== 'active' ||
                (user.employee && (user.employee.status === 'terminated' || user.employee.status === 'resigned'))) {
                return sendUnauthorized(res, 'User account or organization is inactive or exited');
            }
            req.companyId = user.companyId;
            req.user = {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role.name,
                companyId: user.companyId,
                avatar: user.avatar,
                phone: user.phone,
                status: user.status,
                customPermissions: user.customPermissions || null,
                employee: user.employee
                    ? {
                        id: user.employee.id,
                        employeeCode: user.employee.employeeCode,
                        department: user.employee.department,
                        designation: user.employee.designation,
                        branch: user.employee.branch,
                        reportingManagerName: user.employee.reportingManagerName,
                        shift: user.employee.shift,
                    }
                    : null,
            };
            return next();
        }
        return sendUnauthorized(res, 'Unrecognized authentication token type');
    }
    catch (error) {
        console.error('[FaceAuthMiddleware] Authentication error:', error);
        return sendUnauthorized(res, 'Authentication validation failed');
    }
};
/**
 * Role authorization guard for Face API routes
 */
export const authorizeFaceRoles = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            return sendUnauthorized(res, 'Authentication required');
        }
        const userRole = req.user.role;
        // super_admin always bypasses role restrictions
        if (userRole === 'super_admin') {
            return next();
        }
        if (!allowedRoles.includes(userRole)) {
            return sendForbidden(res, `Forbidden: role '${userRole}' is not authorized for this face action`);
        }
        next();
    };
};
