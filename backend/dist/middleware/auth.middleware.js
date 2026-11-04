import { verifyToken } from '../utils/jwt.js';
import { sendUnauthorized } from '../utils/response.js';
import { prisma } from '../config/prisma.js';
export const authenticate = async (req, res, next) => {
    try {
        let token;
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.split(' ')[1];
        }
        else if (req.query?.token && typeof req.query.token === 'string') {
            token = req.query.token;
        }
        if (!token) {
            return sendUnauthorized(res, 'Authentication token required (Bearer header or token query parameter)');
        }
        // Strictly verify cryptographic JWT signature on all incoming requests
        let payload;
        try {
            payload = verifyToken(token);
        }
        catch (tokenErr) {
            return sendUnauthorized(res, 'Session expired or invalid authentication token');
        }
        let user;
        try {
            user = await prisma.user.findUnique({
                where: { id: payload.userId },
                include: {
                    role: true,
                    employee: true,
                },
            });
        }
        catch (dbErr) {
            console.error('[AUTH_MIDDLEWARE] Database error resolving user from token:', dbErr);
            return sendUnauthorized(res, 'Authentication service temporarily unavailable');
        }
        if (!user ||
            user.status !== 'active' ||
            (user.employee && (user.employee.status === 'terminated' || user.employee.status === 'resigned'))) {
            return sendUnauthorized(res, 'User not found or account has been deactivated / exited');
        }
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
                    branchId: user.employee.branchId,
                    reportingManagerId: user.employee.reportingManagerId,
                    reportingManagerName: user.employee.reportingManagerName,
                    shift: user.employee.shift,
                }
                : null,
        };
        next();
    }
    catch (error) {
        return sendUnauthorized(res, 'Session expired or invalid authentication token');
    }
};
