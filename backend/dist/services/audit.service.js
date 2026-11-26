import { prisma } from '../config/prisma.js';
import xlsx from 'xlsx';
import { sanitizeAvatarUrl } from '../utils/avatar.js';
const SENSITIVE_FIELDS = new Set([
    'password',
    'passwordhash',
    'token',
    'refreshtoken',
    'apikey',
    'apikeyhash',
    'secret',
    'otp',
    'bankaccount',
    'bankaccountnumber',
    'ifsc',
    'ifsccode',
    'aadhaar',
    'aadhaarnumber',
    'pan',
    'pannumber',
    'basic',
    'basicsalary',
    'salary',
    'ctc',
    'monthlyctc',
    'grosssalary',
    'netsalary',
]);
function isFieldSensitive(fieldName) {
    if (!fieldName)
        return false;
    const lower = fieldName.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (SENSITIVE_FIELDS.has(lower))
        return true;
    return (lower.includes('password') ||
        lower.includes('token') ||
        lower.includes('secret') ||
        lower.includes('bankaccount') ||
        lower.includes('salary') ||
        lower.includes('ctc') ||
        lower.includes('aadhaar') ||
        lower.includes('pan'));
}
const IGNORED_DIFF_FIELDS = new Set([
    'id',
    'companyid',
    'createdat',
    'updatedat',
    'password',
    'passwordhash',
    'apikeyhash',
]);
export class AuditService {
    /**
     * Automatically calculates clean field-level diff between two object states
     */
    static calculateDiff(previousState, newState, options = {}) {
        if (!previousState && !newState)
            return [];
        const prev = previousState || {};
        const next = newState || {};
        const allKeys = Array.from(new Set([...Object.keys(prev), ...Object.keys(next)]));
        const diff = [];
        for (const key of allKeys) {
            const lowerKey = key.toLowerCase();
            if (IGNORED_DIFF_FIELDS.has(lowerKey))
                continue;
            const prevVal = prev[key];
            const nextVal = next[key];
            // Deep equality / simple equality check
            const prevStr = prevVal instanceof Date ? prevVal.toISOString() : JSON.stringify(prevVal);
            const nextStr = nextVal instanceof Date ? nextVal.toISOString() : JSON.stringify(nextVal);
            if (prevStr === nextStr)
                continue;
            let type = 'changed';
            if (prevVal === undefined || prevVal === null) {
                type = 'added';
            }
            else if (nextVal === undefined || nextVal === null) {
                type = 'removed';
            }
            const isSensitive = isFieldSensitive(key);
            const shouldMask = isSensitive && options.maskSensitive !== false;
            diff.push({
                field: key,
                label: key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()),
                previousValue: shouldMask && prevVal != null ? '••••••••••••' : prevVal ?? null,
                newValue: shouldMask && nextVal != null ? '••••••••••••' : nextVal ?? null,
                type,
            });
        }
        return diff;
    }
    /**
     * Safely records an enterprise audit log entry with optional atomic transaction support
     */
    static async record(params) {
        try {
            const client = params.tx || prisma;
            const userId = params.userId || params.actorId || params.actor?.id || null;
            let actorRole = params.actorRole || null;
            if (!actorRole && params.actor?.role) {
                actorRole = typeof params.actor.role === 'string' ? params.actor.role : params.actor.role?.name || null;
            }
            // Automatically compute field-level diff if both previousState and newState are supplied
            let computedDiff = params.diff;
            if (!computedDiff && (params.previousState || params.newState)) {
                computedDiff = this.calculateDiff(params.previousState, params.newState);
            }
            const payload = {
                summary: params.summary,
                result: params.result || 'success',
                targetType: params.targetType || null,
                targetId: params.targetId || null,
                targetName: params.targetName || null,
                reason: params.reason || null,
                metadata: params.metadata || {},
            };
            if (computedDiff && computedDiff.length > 0) {
                payload.diff = computedDiff;
            }
            // Legacy payload compatibility
            if (params.metadata && typeof params.metadata === 'object') {
                Object.assign(payload, params.metadata);
            }
            if (params.payload && typeof params.payload === 'object') {
                Object.assign(payload, params.payload);
            }
            return await client.auditLog.create({
                data: {
                    companyId: params.companyId,
                    userId,
                    event: params.event,
                    category: params.category || 'system',
                    action: params.action || 'action',
                    targetType: params.targetType || null,
                    targetId: params.targetId || null,
                    targetName: params.targetName || null,
                    summary: params.summary,
                    result: params.result || 'success',
                    source: params.source || 'ui',
                    actorRole,
                    ipAddress: params.ipAddress || null,
                    userAgent: params.userAgent || null,
                    payload,
                },
            });
        }
        catch (error) {
            console.error('[AuditService.record] Failed to persist audit log:', error);
            return null;
        }
    }
    /**
     * Backward-compatible alias for existing log calls
     */
    static async log(params) {
        // Derive category and action if not provided
        const event = params.event || 'SYSTEM_EVENT';
        let category = params.category || 'system';
        let action = params.action || 'action';
        if (!params.category) {
            const lower = event.toLowerCase();
            if (lower.startsWith('auth') || lower.includes('login') || lower.includes('password'))
                category = 'auth';
            else if (lower.startsWith('attendance'))
                category = 'attendance';
            else if (lower.startsWith('bulk_attendance'))
                category = 'bulk_attendance';
            else if (lower.startsWith('leave'))
                category = 'leave';
            else if (lower.startsWith('payroll') || lower.startsWith('ctc') || lower.startsWith('salary'))
                category = 'payroll';
            else if (lower.startsWith('employee') || lower.startsWith('user'))
                category = 'employee';
            else if (lower.startsWith('expense'))
                category = 'expense';
            else if (lower.startsWith('asset'))
                category = 'asset';
            else if (lower.startsWith('letter') || lower.startsWith('report') || lower.includes('export'))
                category = 'reports';
            else if (lower.startsWith('department') || lower.startsWith('branch'))
                category = 'admin';
        }
        if (!params.action) {
            const lower = event.toLowerCase();
            if (lower.includes('create') || lower.includes('add') || lower.includes('generate'))
                action = 'create';
            else if (lower.includes('update') || lower.includes('modify') || lower.includes('edit'))
                action = 'update';
            else if (lower.includes('delete') || lower.includes('remove'))
                action = 'delete';
            else if (lower.includes('approve'))
                action = 'approve';
            else if (lower.includes('reject'))
                action = 'reject';
            else if (lower.includes('login'))
                action = 'login';
            else if (lower.includes('logout'))
                action = 'logout';
            else if (lower.includes('scan'))
                action = 'scan';
            else if (lower.includes('apply'))
                action = 'apply';
            else if (lower.includes('export'))
                action = 'export';
            else if (lower.includes('download'))
                action = 'download';
            else if (lower.includes('override'))
                action = 'override';
        }
        const summary = params.summary ||
            params.payload?.summary ||
            params.event.replace(/[._]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
        return await this.record({
            companyId: params.companyId,
            userId: params.userId,
            event: params.event,
            category,
            action,
            summary,
            ipAddress: params.ipAddress,
            userAgent: params.userAgent,
            metadata: params.payload,
        });
    }
    /**
     * Retrieves searchable, filterable audit logs with server-side pagination and RBAC masking
     */
    static async getAuditLogs(companyId, options = {}, viewerUser) {
        const { category, action, actorId, targetType, targetId, result, source, module, event, search, startDate, endDate, page = 1, limit = 50, paginated, } = options;
        const isPaginated = paginated === true || (paginated !== false && options.page !== undefined);
        const where = { companyId };
        // 1. Category Filter (supports modern category and legacy module)
        const effectiveCategory = category && category !== 'all' ? category : module && module !== 'all' ? module : null;
        if (effectiveCategory) {
            const catLower = effectiveCategory.toLowerCase();
            switch (catLower) {
                case 'auth':
                case 'security':
                    where.OR = [
                        { category: 'auth' },
                        { event: { startsWith: 'auth' } },
                        { event: { startsWith: 'AUTH' } },
                        { event: { startsWith: 'USER_LOGIN' } },
                        { event: { startsWith: 'USER_LOGOUT' } },
                        { event: { startsWith: 'USER_ROLE' } },
                        { event: { startsWith: 'USER_STATUS' } },
                        { event: { startsWith: 'user.permissions' } },
                    ];
                    break;
                case 'employee':
                case 'staff':
                case 'employees':
                    where.OR = [
                        { category: 'employee' },
                        { event: { startsWith: 'EMPLOYEE' } },
                        { event: { startsWith: 'employee.' } },
                        { event: { startsWith: 'user.status' } },
                        { event: { startsWith: 'user.bulk_imported' } },
                    ];
                    break;
                case 'attendance':
                    where.OR = [
                        { category: 'attendance' },
                        { event: { startsWith: 'ATTENDANCE_MODIFIED' } },
                        { event: { startsWith: 'ATTENDANCE' } },
                    ];
                    break;
                case 'bulk_attendance':
                    where.OR = [
                        { category: 'bulk_attendance' },
                        { event: 'BULK_ATTENDANCE_APPLIED' },
                        { event: 'ATTENDANCE_BULK_OVERRIDE' },
                        { event: { startsWith: 'BULK_ATTENDANCE' } },
                    ];
                    break;
                case 'leave':
                case 'leaves':
                    where.OR = [
                        { category: 'leave' },
                        { event: { startsWith: 'LEAVE' } },
                        { event: { startsWith: 'leave.' } },
                    ];
                    break;
                case 'payroll':
                case 'ctc':
                    where.OR = [
                        { category: 'payroll' },
                        { event: { startsWith: 'SALARY' } },
                        { event: { startsWith: 'CTC' } },
                        { event: { startsWith: 'PAYROLL' } },
                    ];
                    break;
                case 'expense':
                case 'expenses':
                    where.OR = [
                        { category: 'expense' },
                        { event: { startsWith: 'EXPENSE' } },
                    ];
                    break;
                case 'asset':
                case 'assets':
                    where.OR = [
                        { category: 'asset' },
                        { event: { startsWith: 'ASSET' } },
                    ];
                    break;
                case 'admin':
                case 'configuration':
                    where.OR = [
                        { category: 'admin' },
                        { event: { startsWith: 'department.' } },
                        { event: { startsWith: 'branch.' } },
                        { event: { startsWith: 'user.permissions' } },
                        { event: { startsWith: 'COMPANY' } },
                        { event: { startsWith: 'BRANCH' } },
                    ];
                    break;
                case 'reports':
                case 'exports':
                    where.OR = [
                        { category: 'reports' },
                        { event: { startsWith: 'letter.' } },
                        { event: { startsWith: 'REPORT' } },
                        { event: { startsWith: 'DATA_EXPORT' } },
                        { event: { startsWith: 'AUDIT_LOGS_EXPORT' } },
                    ];
                    break;
                case 'recruitment':
                    where.OR = [
                        { category: 'recruitment' },
                        { event: { startsWith: 'APPLICATION' } },
                        { event: { startsWith: 'CANDIDATE' } },
                        { event: { startsWith: 'OFFER' } },
                        { event: { startsWith: 'RESUME' } },
                    ];
                    break;
                case 'system':
                    where.OR = [
                        { category: 'system' },
                        { event: { startsWith: 'system.' } },
                        { event: { startsWith: 'SYSTEM' } },
                    ];
                    break;
                default:
                    where.category = catLower;
                    break;
            }
        }
        // 2. Action Filter
        if (action && action !== 'all') {
            where.action = action.toLowerCase();
        }
        // 3. Actor Filter
        if (actorId && actorId !== 'all') {
            where.userId = actorId;
        }
        // 4. Target Filter
        if (targetType && targetType !== 'all') {
            where.targetType = targetType.toLowerCase();
        }
        if (targetId && targetId !== 'all') {
            where.targetId = targetId;
        }
        // 5. Result Filter
        if (result && result !== 'all') {
            where.result = result.toLowerCase();
        }
        // 6. Source Filter
        if (source && source !== 'all') {
            where.source = source.toLowerCase();
        }
        // 7. Event Exact Match
        if (event && event !== 'all') {
            where.event = event;
        }
        // 8. Date Range Filter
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
        // 9. Full-Text Search Filter across summary, targetName, targetId, event, and actor details
        if (search && search.trim()) {
            const q = search.trim();
            const searchConditions = [
                { summary: { contains: q } },
                { targetName: { contains: q } },
                { targetId: { contains: q } },
                { event: { contains: q } },
                { user: { name: { contains: q } } },
                { user: { email: { contains: q } } },
            ];
            if (where.OR) {
                where.AND = [{ OR: where.OR }, { OR: searchConditions }];
                delete where.OR;
            }
            else {
                where.OR = searchConditions;
            }
        }
        const take = Math.min(Math.max(Number(limit) || 50, 1), 200);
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
        const roleName = typeof viewerUser?.role === 'string' ? viewerUser.role : viewerUser?.role?.name;
        const isSuperAdmin = roleName === 'super_admin';
        const formattedLogs = logs.map((l) => {
            const payload = l.payload || {};
            let diff = payload.diff || null;
            // Mask sensitive diff fields for non-super_admins
            if (!isSuperAdmin && Array.isArray(diff)) {
                diff = diff.map((d) => {
                    if (isFieldSensitive(d.field)) {
                        return {
                            ...d,
                            previousValue: '••••••••••••',
                            newValue: '••••••••••••',
                        };
                    }
                    return d;
                });
            }
            const actorName = l.user?.name ||
                payload.details?.actor?.name ||
                payload.actorName ||
                (l.userId ? 'Administrator' : 'System Automation');
            const actorRole = l.actorRole ||
                payload.details?.actor?.role ||
                payload.actorRole ||
                l.user?.role?.displayName ||
                l.user?.role?.name ||
                (l.userId ? 'Administrator' : 'System');
            // Human-readable summary with support for snapshot details
            let summary = l.summary || payload.summary;
            if (!summary && payload.details?.applicant?.name) {
                const d = payload.details;
                const actLabel = d.action === 'approved' ? 'approved' : d.action === 'rejected' ? 'rejected' : d.action === 'declined' ? 'declined' : d.action;
                summary = `${actorName} (${actorRole}) ${actLabel} leave of ${d.applicant.name}, ${d.startDate || ''} (${d.days || 1} day(s))`;
            }
            if (!summary) {
                summary = l.event.replace(/[._]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
            }
            // Normalized category and action fallbacks for historical logs
            const inferredCategory = l.category !== 'system' ? l.category : this.inferCategory(l.event);
            const inferredAction = l.action !== 'action' ? l.action : this.inferAction(l.event);
            return {
                id: l.id,
                event: l.event,
                category: inferredCategory,
                action: inferredAction,
                summary,
                target_type: l.targetType || payload.targetType || null,
                target_id: l.targetId || payload.targetId || null,
                target_name: l.targetName || payload.targetName || null,
                result: l.result || payload.result || 'success',
                source: l.source || 'ui',
                actor_id: l.userId,
                actor_name: actorName,
                actor_email: l.user?.email || null,
                actor_avatar: sanitizeAvatarUrl(l.user?.avatar, l.userId),
                actor_role: actorRole,
                actorName,
                actorRole,
                details: payload.details || null,
                ip_address: l.ipAddress || '127.0.0.1',
                user_agent: l.userAgent || null,
                diff,
                metadata: payload.metadata || payload,
                reason: payload.reason || null,
                created_at: l.createdAt.toISOString(),
            };
        });
        if (isPaginated) {
            return {
                logs: formattedLogs,
                total,
                page: Number(page) || 1,
                limit: take,
                totalPages: Math.ceil(total / take) || 1,
            };
        }
        return formattedLogs;
    }
    /**
     * Retrieves single audit log item with full diff and authorized field inspection
     */
    static async getAuditLogById(companyId, id, viewerUser) {
        const log = await prisma.auditLog.findFirst({
            where: { id, companyId },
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
        });
        if (!log)
            return null;
        const roleName = typeof viewerUser?.role === 'string' ? viewerUser.role : viewerUser?.role?.name;
        const isSuperAdmin = roleName === 'super_admin';
        const payload = log.payload || {};
        let diff = payload.diff || null;
        if (!isSuperAdmin && Array.isArray(diff)) {
            diff = diff.map((d) => {
                if (isFieldSensitive(d.field)) {
                    return {
                        ...d,
                        previousValue: '••••••••••••',
                        newValue: '••••••••••••',
                    };
                }
                return d;
            });
        }
        return {
            id: log.id,
            event: log.event,
            category: log.category !== 'system' ? log.category : this.inferCategory(log.event),
            action: log.action !== 'action' ? log.action : this.inferAction(log.event),
            summary: log.summary || payload.summary || log.event,
            target_type: log.targetType || payload.targetType || null,
            target_id: log.targetId || payload.targetId || null,
            target_name: log.targetName || payload.targetName || null,
            result: log.result || 'success',
            source: log.source || 'ui',
            actor_id: log.userId,
            actor_name: log.user?.name || (log.userId ? 'Administrator' : 'System Automation'),
            actor_email: log.user?.email || null,
            actor_avatar: sanitizeAvatarUrl(log.user?.avatar, log.userId),
            actor_role: log.actorRole || log.user?.role?.displayName || log.user?.role?.name || (log.userId ? 'Administrator' : 'System'),
            ip_address: log.ipAddress || '127.0.0.1',
            user_agent: log.userAgent || null,
            diff,
            metadata: payload.metadata || payload,
            reason: payload.reason || null,
            created_at: log.createdAt.toISOString(),
        };
    }
    /**
     * Generates safe server-side Excel or CSV export for filtered audit logs
     */
    static async exportAuditLogs(companyId, options = {}, viewerUser, format = 'xlsx', meta) {
        // Retrieve up to 5,000 logs matching current filters
        const exportResult = await this.getAuditLogs(companyId, { ...options, limit: 5000, paginated: false }, viewerUser);
        const logs = Array.isArray(exportResult) ? exportResult : exportResult.logs;
        // Sanitize string values against CSV/Excel formula injection (=, +, -, @)
        const sanitizeFormula = (val) => {
            if (typeof val === 'string' && /^[=+\-@\t\r]/.test(val)) {
                return `'${val}`;
            }
            return val ?? '';
        };
        const rows = logs.map((l) => ({
            'Timestamp (UTC)': l.created_at,
            'Event ID': l.id,
            Category: sanitizeFormula(l.category.toUpperCase()),
            Action: sanitizeFormula(l.action.toUpperCase()),
            Summary: sanitizeFormula(l.summary),
            Actor: sanitizeFormula(l.actor_name),
            'Actor Role': sanitizeFormula(l.actor_role),
            'Actor Email': sanitizeFormula(l.actor_email),
            Result: sanitizeFormula(l.result.toUpperCase()),
            Source: sanitizeFormula(l.source.toUpperCase()),
            'Target Type': sanitizeFormula(l.target_type),
            'Target ID': sanitizeFormula(l.target_id),
            'Target Name': sanitizeFormula(l.target_name),
            'IP Address': sanitizeFormula(l.ip_address),
        }));
        const worksheet = xlsx.utils.json_to_sheet(rows);
        const workbook = xlsx.utils.book_new();
        xlsx.utils.book_append_sheet(workbook, worksheet, 'Audit Logs');
        const buffer = format === 'csv'
            ? Buffer.from(xlsx.utils.sheet_to_csv(worksheet), 'utf-8')
            : xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' });
        const roleName = typeof viewerUser?.role === 'string' ? viewerUser.role : viewerUser?.role?.name;
        // Record audit event for export action
        await this.record({
            companyId,
            userId: viewerUser?.id || null,
            actorRole: roleName || 'Administrator',
            category: 'reports',
            action: 'export',
            event: 'AUDIT_LOGS_EXPORTED',
            summary: `Exported ${rows.length} audit logs as .${format}`,
            targetType: 'audit_logs',
            ipAddress: meta?.ipAddress,
            userAgent: meta?.userAgent,
            metadata: {
                format,
                exportedCount: rows.length,
                filtersApplied: {
                    category: options.category,
                    action: options.action,
                    search: options.search,
                    startDate: options.startDate,
                    endDate: options.endDate,
                },
            },
        });
        const dateStr = new Date().toISOString().split('T')[0];
        const fileName = `cmk_system_audit_logs_${dateStr}.${format}`;
        const mimeType = format === 'csv'
            ? 'text/csv'
            : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        return { buffer, fileName, mimeType, count: rows.length };
    }
    /**
     * Aggregated statistics for the audit dashboard telemetry
     */
    static async getAuditStats(companyId) {
        const now = new Date();
        const todayStart = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
        const [totalLogs, todayLogs, securityEvents, failedEvents, attendanceModifications, employeeActions, leaveActions, payrollActions,] = await Promise.all([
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
                    OR: [
                        { category: 'auth' },
                        { event: { startsWith: 'auth' } },
                        { event: { startsWith: 'AUTH' } },
                        { event: { startsWith: 'USER_LOGIN' } },
                        { event: { startsWith: 'user.permissions' } },
                    ],
                },
            }),
            prisma.auditLog.count({
                where: {
                    companyId,
                    OR: [{ result: 'failed' }, { result: 'denied' }],
                },
            }),
            prisma.auditLog.count({
                where: {
                    companyId,
                    OR: [
                        { category: 'attendance' },
                        { category: 'bulk_attendance' },
                        { event: { startsWith: 'ATTENDANCE' } },
                        { event: 'BULK_ATTENDANCE_APPLIED' },
                    ],
                },
            }),
            prisma.auditLog.count({
                where: {
                    companyId,
                    OR: [
                        { category: 'employee' },
                        { event: { startsWith: 'EMPLOYEE' } },
                        { event: { startsWith: 'employee.' } },
                    ],
                },
            }),
            prisma.auditLog.count({
                where: {
                    companyId,
                    OR: [
                        { category: 'leave' },
                        { event: { startsWith: 'LEAVE' } },
                    ],
                },
            }),
            prisma.auditLog.count({
                where: {
                    companyId,
                    OR: [
                        { category: 'payroll' },
                        { event: { startsWith: 'SALARY' } },
                        { event: { startsWith: 'CTC' } },
                        { event: { startsWith: 'PAYROLL' } },
                    ],
                },
            }),
        ]);
        return {
            totalLogs,
            todayLogs,
            securityEvents,
            failedEvents,
            attendanceModifications,
            employeeActions,
            leaveActions,
            payrollActions,
        };
    }
    /**
     * Helper to infer category for legacy audit events
     */
    static inferCategory(event) {
        const lower = (event || '').toLowerCase();
        if (lower.startsWith('auth') || lower.includes('login') || lower.includes('password') || lower.includes('permission'))
            return 'auth';
        if (lower.startsWith('bulk_attendance') || lower === 'bulk_attendance_applied' || lower === 'attendance_bulk_override')
            return 'bulk_attendance';
        if (lower.startsWith('attendance'))
            return 'attendance';
        if (lower.startsWith('leave'))
            return 'leave';
        if (lower.startsWith('salary') || lower.startsWith('ctc') || lower.startsWith('payroll'))
            return 'payroll';
        if (lower.startsWith('employee') || lower.startsWith('user'))
            return 'employee';
        if (lower.startsWith('expense'))
            return 'expense';
        if (lower.startsWith('asset'))
            return 'asset';
        if (lower.startsWith('department') || lower.startsWith('branch'))
            return 'admin';
        if (lower.startsWith('letter') || lower.startsWith('report') || lower.includes('export'))
            return 'reports';
        if (lower.startsWith('application') || lower.startsWith('candidate') || lower.startsWith('offer') || lower.startsWith('resume'))
            return 'recruitment';
        return 'system';
    }
    /**
     * Helper to infer action for legacy audit events
     */
    static inferAction(event) {
        const lower = (event || '').toLowerCase();
        if (lower.includes('login'))
            return 'login';
        if (lower.includes('logout'))
            return 'logout';
        if (lower.includes('create') || lower.includes('add') || lower.includes('generate'))
            return 'create';
        if (lower.includes('modify') || lower.includes('update') || lower.includes('edit'))
            return 'update';
        if (lower.includes('delete') || lower.includes('remove'))
            return 'delete';
        if (lower.includes('approve') || lower.includes('accepted') || lower.includes('confirmed'))
            return 'approve';
        if (lower.includes('reject'))
            return 'reject';
        if (lower.includes('override'))
            return 'override';
        if (lower.includes('apply') || lower.includes('applied'))
            return 'apply';
        if (lower.includes('scan'))
            return 'scan';
        if (lower.includes('export'))
            return 'export';
        if (lower.includes('download'))
            return 'download';
        if (lower.includes('toggled'))
            return 'toggle';
        return 'action';
    }
}
