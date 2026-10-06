import { verifyToken } from '../utils/jwt.js';
import { sendUnauthorized } from '../utils/response.js';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
export const authenticate = async (req, res, next) => {
    try {
        let token;
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.split(' ')[1];
        }
        else if (typeof req.query.token === 'string' && req.query.token) {
            token = req.query.token;
        }
        else if (typeof req.query.access_token === 'string' && req.query.access_token) {
            token = req.query.access_token;
        }
        if (!token) {
            return sendUnauthorized(res, 'Authentication token required');
        }
        let user;
        // Gated development/demo fallback: allowed in non-production or when ALLOW_DEMO_AUTH is true
        const isDevDemoAllowed = env.NODE_ENV !== 'production' || env.ALLOW_DEMO_AUTH;
        if (isDevDemoAllowed && (token.startsWith('demo_token_') || token === 'demo' || token.startsWith('auth_emp_'))) {
            if (token.startsWith('auth_emp_')) {
                const parts = token.split('_');
                const empId = parts[2];
                user = await prisma.user.findFirst({
                    where: {
                        OR: [
                            { id: empId },
                            { employee: { id: empId } },
                            { employee: { employeeCode: empId } },
                        ],
                        status: 'active',
                    },
                    include: {
                        role: true,
                        employee: true,
                    },
                });
                if (!user && empId) {
                    const emp = await prisma.employee.findFirst({
                        where: {
                            OR: [{ id: empId }, { employeeCode: empId }],
                        },
                        include: {
                            user: {
                                include: {
                                    role: true,
                                    employee: true,
                                },
                            },
                        },
                    });
                    if (emp?.user) {
                        user = emp.user;
                    }
                }
            }
            else {
                let targetEmail = 'admin@cmkindia.com';
                if (token.includes('employee')) {
                    targetEmail = 'chavadaronak51446@gmail.com'; // Real employee code 12
                }
                else if (token.includes('hr')) {
                    targetEmail = 'career@cmkindia.com'; // Real HR Executive code 1045
                }
                user = await prisma.user.findFirst({
                    where: { email: targetEmail, status: 'active' },
                    include: {
                        role: true,
                        employee: true,
                    },
                });
            }
        }
        else {
            // Production & standard flow: Strictly verify cryptographic JWT signature
            let payload;
            try {
                payload = verifyToken(token);
            }
            catch (tokenErr) {
                return sendUnauthorized(res, 'Session expired or invalid authentication token');
            }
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
