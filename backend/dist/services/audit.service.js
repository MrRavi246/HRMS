import { prisma } from '../config/prisma.js';
export class AuditService {
    /**
     * Safely create an enterprise audit log entry
     */
    static async log(params) {
        try {
            return await prisma.auditLog.create({
                data: {
                    companyId: params.companyId,
                    userId: params.userId || null,
                    event: params.event,
                    payload: params.payload ?? null,
                    ipAddress: params.ipAddress || null,
                    userAgent: params.userAgent || null,
                },
            });
        }
        catch (error) {
            console.error('[AuditService] Failed to record audit log:', error);
            return null;
        }
    }
    /**
     * Fetch audit logs with rich filters, search, and optional pagination
     */
    static async getAuditLogs(companyId, options = {}) {
        const { module, event, search, startDate, endDate, page = 1, limit = 100, paginated = false } = options;
        const where = { companyId };
        // Event or Module Filtering
        if (event && event !== 'all') {
            where.event = event;
        }
        else if (module && module !== 'all') {
            switch (module.toLowerCase()) {
                case 'attendance':
                    where.event = { startsWith: 'ATTENDANCE' };
                    break;
                case 'leaves':
                    where.event = { startsWith: 'LEAVE' };
                    break;
                case 'payroll':
                case 'ctc':
                    where.OR = [
                        { event: { startsWith: 'SALARY' } },
                        { event: { startsWith: 'CTC' } },
                        { event: { startsWith: 'PAYROLL' } },
                    ];
                    break;
                case 'staff':
                case 'employees':
                    where.OR = [
                        { event: { startsWith: 'EMPLOYEE' } },
                        { event: { startsWith: 'USER' } },
                    ];
                    break;
                case 'tasks':
                    where.event = { startsWith: 'TASK' };
                    break;
                case 'security':
                case 'auth':
                    where.OR = [
                        { event: { startsWith: 'AUTH' } },
                        { event: { startsWith: 'USER_LOGIN' } },
                        { event: { startsWith: 'USER_LOGOUT' } },
                        { event: { startsWith: 'USER_ROLE' } },
                        { event: { startsWith: 'USER_STATUS' } },
                    ];
                    break;
                case 'system':
                    where.OR = [
                        { event: { startsWith: 'COMPANY' } },
                        { event: { startsWith: 'BRANCH' } },
                        { event: { startsWith: 'SYSTEM' } },
                    ];
                    break;
            }
        }
        // Date Range Filtering
        if (startDate || endDate) {
            where.createdAt = {};
            if (startDate) {
                where.createdAt.gte = new Date(startDate);
            }
            if (endDate) {
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                where.createdAt.lte = end;
            }
        }
        // Search Filtering
        if (search && search.trim()) {
            const q = search.trim();
            const searchConditions = [
                { event: { contains: q } },
                { user: { name: { contains: q } } },
                { user: { email: { contains: q } } },
            ];
            if (where.OR) {
                where.AND = [
                    { OR: where.OR },
                    { OR: searchConditions },
                ];
                delete where.OR;
            }
            else {
                where.OR = searchConditions;
            }
        }
        const take = Math.min(Math.max(Number(limit) || 50, 1), 500);
        const skip = ((Number(page) || 1) - 1) * take;
        const [logs, total] = await Promise.all([
            prisma.auditLog.findMany({
                where,
                include: {
                    user: {
                        select: {
                            id: true,
                            name: true,
                            email: true,
                            avatar: true,
                            role: {
                                select: {
                                    name: true,
                                    displayName: true,
                                },
                            },
                        },
                    },
                },
                orderBy: { createdAt: 'desc' },
                skip: paginated ? skip : 0,
                take: paginated ? take : Math.min(take, 200),
            }),
            prisma.auditLog.count({ where }),
        ]);
        const formattedLogs = logs.map((l) => ({
            id: l.id,
            event: l.event,
            user_name: l.user?.name || 'System Admin',
            user_email: l.user?.email || 'system@cmkhrms.com',
            user_avatar: l.user?.avatar || null,
            user_role: l.user?.role?.displayName || l.user?.role?.name || 'Administrator',
            ip_address: l.ipAddress || '127.0.0.1',
            user_agent: l.userAgent || null,
            payload: l.payload,
            created_at: l.createdAt.toISOString(),
        }));
        if (paginated) {
            return {
                logs: formattedLogs,
                total,
                page: Number(page) || 1,
                limit: take,
                totalPages: Math.ceil(total / take),
            };
        }
        return formattedLogs;
    }
    /**
     * Aggregated statistics for the audit dashboard telemetry
     */
    static async getAuditStats(companyId) {
        const now = new Date();
        const todayStart = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
        const [totalLogs, todayLogs, attendanceModifications, leaveActions, payrollActions, securityEvents,] = await Promise.all([
            prisma.auditLog.count({ where: { companyId } }),
            prisma.auditLog.count({
                where: {
                    companyId,
                    createdAt: { gte: todayStart },
                },
            }),
            prisma.auditLog.count({
                where: {
                    companyId,
                    event: { startsWith: 'ATTENDANCE_MODIFIED' },
                },
            }),
            prisma.auditLog.count({
                where: {
                    companyId,
                    event: { startsWith: 'LEAVE' },
                },
            }),
            prisma.auditLog.count({
                where: {
                    companyId,
                    OR: [
                        { event: { startsWith: 'SALARY' } },
                        { event: { startsWith: 'CTC' } },
                        { event: { startsWith: 'PAYROLL' } },
                    ],
                },
            }),
            prisma.auditLog.count({
                where: {
                    companyId,
                    OR: [
                        { event: { startsWith: 'AUTH' } },
                        { event: { startsWith: 'USER_LOGIN' } },
                        { event: { startsWith: 'USER_ROLE' } },
                        { event: { startsWith: 'USER_STATUS' } },
                    ],
                },
            }),
        ]);
        return {
            totalLogs,
            todayLogs,
            attendanceModifications,
            leaveActions,
            payrollActions,
            securityEvents,
        };
    }
}
