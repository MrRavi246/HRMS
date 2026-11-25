import { prisma } from '../config/prisma.js';
import { SocketService } from './socket.service.js';
import { sanitizeAvatarUrl } from '../utils/avatar.js';
export class DARService {
    /**
     * Helper to determine if a date's 24-hour submission window (until 11:59:59 PM) is active
     */
    static isSubmissionWindowOpen(targetDateStr) {
        const cleanDateStr = typeof targetDateStr === 'string' ? targetDateStr.split('T')[0] : new Date(targetDateStr).toISOString().split('T')[0];
        const now = new Date();
        const todayStr = now.toISOString().split('T')[0];
        const isToday = cleanDateStr === todayStr;
        // Cutoff time: 23:59:59.999 of targetDate
        const [y, m, d] = cleanDateStr.split('-').map(Number);
        const cutoffDate = new Date(y, m - 1, d, 23, 59, 59, 999);
        const isOpen = now.getTime() <= cutoffDate.getTime();
        return {
            isOpen,
            isToday,
            closesAt: `${cleanDateStr} 23:59:59 PM`,
        };
    }
    /**
     * Resolve reporting manager's User ID for an employee (to route real-time socket events)
     */
    static async resolveManagerUserId(companyId, employeeId) {
        try {
            const emp = await prisma.employee.findUnique({
                where: { id: employeeId },
                select: {
                    id: true,
                    department: true,
                    reportingManagerId: true,
                    reportingManagerName: true,
                },
            });
            if (!emp)
                return null;
            if (emp.reportingManagerId) {
                const cleanMgrId = emp.reportingManagerId.replace(/^emp-cmk-|^emp-/, '');
                const mEmp = await prisma.employee.findFirst({
                    where: {
                        companyId,
                        OR: [
                            { id: emp.reportingManagerId },
                            { id: cleanMgrId },
                            { id: `emp-cmk-${cleanMgrId}` },
                            { id: `emp-${cleanMgrId}` },
                            { employeeCode: emp.reportingManagerId },
                            { employeeCode: cleanMgrId },
                            { userId: emp.reportingManagerId },
                        ],
                    },
                    select: { userId: true },
                });
                if (mEmp?.userId)
                    return mEmp.userId;
            }
            if (emp.reportingManagerName) {
                const mUser = await prisma.user.findFirst({
                    where: {
                        companyId,
                        OR: [
                            { name: emp.reportingManagerName },
                            { name: { contains: emp.reportingManagerName } },
                        ],
                        status: 'active',
                    },
                    select: { id: true },
                });
                if (mUser)
                    return mUser.id;
            }
            if (emp.department) {
                const mEmp = await prisma.employee.findFirst({
                    where: {
                        companyId,
                        department: emp.department,
                        status: { notIn: ['terminated', 'resigned'] },
                        user: { role: { name: 'department_manager' }, status: 'active' },
                    },
                    select: { userId: true },
                });
                if (mEmp)
                    return mEmp.userId;
            }
            return null;
        }
        catch {
            return null;
        }
    }
    /**
     * Submit, update, or revise an employee's Daily Activity Report (DAR)
     * Identity is strictly derived from the authenticated caller's employee profile.
     */
    static async submitDAR(companyId, employeeId, input) {
        const rawDate = input.date;
        const dateOnly = typeof rawDate === 'string' ? rawDate.split('T')[0] : new Date(rawDate).toISOString().split('T')[0];
        const targetDate = new Date(`${dateOnly}T00:00:00.000Z`);
        const targetDateStr = dateOnly;
        const windowInfo = this.isSubmissionWindowOpen(targetDateStr);
        let status;
        if (input.isDraft) {
            status = 'draft';
        }
        else {
            status = windowInfo.isOpen ? 'submitted' : 'late';
        }
        const calculatedHours = input.totalHoursWorked !== undefined && input.totalHoursWorked > 0
            ? input.totalHoursWorked
            : (input.tasksCompleted?.reduce((sum, t) => sum + (Number(t.hours) || 0), 0) || 8.0);
        const existing = await prisma.dailyActivityReport.findUnique({
            where: {
                employeeId_date: {
                    employeeId,
                    date: targetDate,
                },
            },
        });
        if (existing) {
            const isRevision = existing.status === 'rejected' && !input.isDraft;
            const newRevisionCount = isRevision ? existing.revisionCount + 1 : existing.revisionCount;
            const dar = await prisma.dailyActivityReport.update({
                where: { id: existing.id },
                data: {
                    tasksCompleted: input.tasksCompleted,
                    totalHoursWorked: calculatedHours,
                    summary: input.summary,
                    challenges: input.challenges || null,
                    nextDayPlan: input.nextDayPlan || null,
                    attachments: input.attachments ? input.attachments : null,
                    // Don't overwrite 'reviewed' or 'approved' status on re-save unless it was rejected
                    status: existing.status === 'reviewed' || existing.status === 'approved'
                        ? existing.status
                        : status,
                    submittedAt: input.isDraft ? existing.submittedAt : new Date(),
                    revisionCount: newRevisionCount,
                    // Clear rejection on revision
                    ...(isRevision ? { rejectionReason: null } : {}),
                },
                include: {
                    employee: {
                        include: {
                            user: { select: { name: true, email: true, avatar: true } },
                        },
                    },
                },
            });
            if (!input.isDraft) {
                const managerUserId = await this.resolveManagerUserId(companyId, employeeId);
                SocketService.emitDARSubmitted(companyId, {
                    id: dar.id,
                    employeeId,
                    employeeName: dar.employee.user.name,
                    date: targetDateStr,
                    isRevision,
                    revisionCount: newRevisionCount,
                }, managerUserId);
            }
            return dar;
        }
        // Create new DAR
        const dar = await prisma.dailyActivityReport.create({
            data: {
                companyId,
                employeeId,
                date: targetDate,
                tasksCompleted: input.tasksCompleted,
                totalHoursWorked: calculatedHours,
                summary: input.summary,
                challenges: input.challenges || null,
                nextDayPlan: input.nextDayPlan || null,
                attachments: input.attachments ? input.attachments : null,
                status,
                submittedAt: input.isDraft ? new Date() : new Date(),
            },
            include: {
                employee: {
                    include: {
                        user: { select: { name: true, email: true, avatar: true } },
                    },
                },
            },
        });
        if (!input.isDraft) {
            const managerUserId = await this.resolveManagerUserId(companyId, employeeId);
            SocketService.emitDARSubmitted(companyId, {
                id: dar.id,
                employeeId,
                employeeName: dar.employee.user.name,
                date: targetDateStr,
                isRevision: false,
                revisionCount: 0,
            }, managerUserId);
        }
        return dar;
    }
    /**
     * Get single DAR by ID with company scoping
     */
    static async getDARById(companyId, id) {
        const d = await prisma.dailyActivityReport.findFirst({
            where: { id, companyId },
            include: {
                employee: {
                    include: {
                        user: {
                            select: { name: true, email: true, avatar: true, phone: true },
                        },
                    },
                },
            },
        });
        if (!d)
            return null;
        return {
            ...d,
            date: d.date ? (d.date instanceof Date ? d.date.toISOString().split('T')[0] : String(d.date).split('T')[0]) : '',
            employeeName: d.employee?.user?.name || '',
            employeeCode: d.employee?.employeeCode || '',
            department: d.employee?.department || '',
            designation: d.employee?.designation || '',
            branch: d.employee?.branch || '',
            avatar: sanitizeAvatarUrl(d.employee?.user?.avatar, d.employeeId),
            phone: d.employee?.phone || d.employee?.user?.phone || null,
        };
    }
    /**
     * Get submitted DARs with role scoping, filters, search, and pagination
     */
    static async getDARs(companyId, filters) {
        const where = { companyId };
        // Apply allowed employee IDs scope if specified (null = company wide)
        if (filters?.allowedEmployeeIds !== undefined && filters?.allowedEmployeeIds !== null) {
            if (filters.allowedEmployeeIds.length === 0) {
                return [];
            }
            where.employeeId = { in: filters.allowedEmployeeIds };
        }
        if (filters?.employeeId) {
            // If caller had allowedEmployeeIds and target isn't in it, return empty
            if (filters.allowedEmployeeIds !== undefined &&
                filters.allowedEmployeeIds !== null &&
                !filters.allowedEmployeeIds.includes(filters.employeeId)) {
                return [];
            }
            where.employeeId = filters.employeeId;
        }
        if (filters?.date) {
            const dateOnly = typeof filters.date === 'string' ? filters.date.split('T')[0] : new Date(filters.date).toISOString().split('T')[0];
            const startOfDay = new Date(`${dateOnly}T00:00:00.000Z`);
            const endOfDay = new Date(`${dateOnly}T23:59:59.999Z`);
            where.date = {
                gte: startOfDay,
                lte: endOfDay,
            };
        }
        else if (filters?.startDate && filters?.endDate) {
            const startStr = typeof filters.startDate === 'string' ? filters.startDate.split('T')[0] : new Date(filters.startDate).toISOString().split('T')[0];
            const endStr = typeof filters.endDate === 'string' ? filters.endDate.split('T')[0] : new Date(filters.endDate).toISOString().split('T')[0];
            where.date = {
                gte: new Date(`${startStr}T00:00:00.000Z`),
                lte: new Date(`${endStr}T23:59:59.999Z`),
            };
        }
        else if (filters?.startDate) {
            const startStr = typeof filters.startDate === 'string' ? filters.startDate.split('T')[0] : new Date(filters.startDate).toISOString().split('T')[0];
            where.date = { gte: new Date(`${startStr}T00:00:00.000Z`) };
        }
        else if (filters?.endDate) {
            const endStr = typeof filters.endDate === 'string' ? filters.endDate.split('T')[0] : new Date(filters.endDate).toISOString().split('T')[0];
            where.date = { lte: new Date(`${endStr}T23:59:59.999Z`) };
        }
        if (filters?.status && filters.status !== 'all') {
            where.status = filters.status;
        }
        if (filters?.department && filters.department !== 'all') {
            where.employee = { department: filters.department };
        }
        if (filters?.search && filters.search.trim()) {
            const q = filters.search.trim();
            where.AND = [
                ...(where.AND || []),
                {
                    OR: [
                        { summary: { contains: q } },
                        { challenges: { contains: q } },
                        { nextDayPlan: { contains: q } },
                        { employee: { user: { name: { contains: q } } } },
                        { employee: { employeeCode: { contains: q } } },
                    ],
                },
            ];
        }
        const take = filters?.limit ? Math.min(200, Number(filters.limit)) : 200;
        const skip = filters?.page && filters?.limit ? (Number(filters.page) - 1) * Number(filters.limit) : undefined;
        const rawList = await prisma.dailyActivityReport.findMany({
            where,
            include: {
                employee: {
                    include: {
                        user: {
                            select: { name: true, email: true, avatar: true, phone: true },
                        },
                    },
                },
            },
            orderBy: [{ date: 'desc' }, { submittedAt: 'desc' }],
            take,
            skip,
        });
        return rawList.map((d) => ({
            ...d,
            date: d.date ? (d.date instanceof Date ? d.date.toISOString().split('T')[0] : String(d.date).split('T')[0]) : '',
            employeeName: d.employee?.user?.name || '',
            employeeCode: d.employee?.employeeCode || '',
            department: d.employee?.department || '',
            designation: d.employee?.designation || '',
            branch: d.employee?.branch || '',
            avatar: sanitizeAvatarUrl(d.employee?.user?.avatar, d.employeeId),
            phone: d.employee?.phone || d.employee?.user?.phone || null,
        }));
    }
    /**
     * Get all active employees who have NOT yet submitted their DAR for the given date.
     * Scoped to allowedEmployeeIds for managers.
     */
    static async getPendingDARs(companyId, dateStr, filters) {
        const targetDate = new Date(dateStr);
        // Check if this date is a company holiday
        const holiday = await prisma.holiday.findFirst({
            where: {
                companyId,
                date: targetDate,
                status: 'active',
            },
        });
        if (holiday) {
            return {
                isHoliday: true,
                holidayName: holiday.name,
                holidayType: holiday.type,
                employees: [],
                onLeaveCount: 0,
            };
        }
        // Leave query filter
        const leaveWhere = {
            companyId,
            status: 'approved',
            startDate: { lte: targetDate },
            endDate: { gte: targetDate },
        };
        if (filters?.allowedEmployeeIds !== undefined && filters?.allowedEmployeeIds !== null) {
            leaveWhere.employeeId = { in: filters.allowedEmployeeIds };
        }
        const approvedLeaves = await prisma.leaveRequest.findMany({
            where: leaveWhere,
            select: { employeeId: true },
        });
        const onLeaveEmpIds = new Set(approvedLeaves.map((l) => l.employeeId));
        // Get all submitted DAR employee IDs for this date
        const reportWhere = {
            companyId,
            date: targetDate,
            status: { not: 'draft' },
        };
        if (filters?.allowedEmployeeIds !== undefined && filters?.allowedEmployeeIds !== null) {
            reportWhere.employeeId = { in: filters.allowedEmployeeIds };
        }
        const submittedReports = await prisma.dailyActivityReport.findMany({
            where: reportWhere,
            select: { employeeId: true },
        });
        const submittedEmpIds = new Set(submittedReports.map((r) => r.employeeId));
        // Fetch active & probation employees
        const empWhere = {
            companyId,
            status: { notIn: ['terminated', 'resigned'] },
        };
        if (filters?.allowedEmployeeIds !== undefined && filters?.allowedEmployeeIds !== null) {
            empWhere.id = { in: filters.allowedEmployeeIds };
        }
        if (filters?.department && filters.department !== 'all') {
            empWhere.department = filters.department;
        }
        const allActiveEmployees = await prisma.employee.findMany({
            where: empWhere,
            include: {
                user: { select: { name: true, email: true, avatar: true, phone: true } },
                master: { select: { grade: true, division: true } },
            },
            orderBy: { employeeCode: 'asc' },
        });
        // Filter out submitted and on-leave employees
        const pendingEmployees = allActiveEmployees.filter((emp) => !submittedEmpIds.has(emp.id) && !onLeaveEmpIds.has(emp.id));
        const windowInfo = this.isSubmissionWindowOpen(dateStr);
        return {
            isHoliday: false,
            holidayName: null,
            holidayType: null,
            employees: pendingEmployees.map((emp) => ({
                employeeId: emp.id,
                employeeCode: emp.employeeCode,
                name: emp.user.name,
                email: emp.user.email,
                phone: emp.phone || emp.user.phone,
                avatar: sanitizeAvatarUrl(emp.user.avatar, emp.id),
                department: emp.department,
                designation: emp.designation,
                branch: emp.branch,
                shift: emp.shift,
                reportingManager: emp.reportingManagerName,
                status: windowInfo.isOpen ? 'pending' : 'overdue',
                date: dateStr,
                windowIsOpen: windowInfo.isOpen,
                cutoffTime: '11:59 PM',
            })),
            onLeaveCount: onLeaveEmpIds.size,
        };
    }
    /**
     * Get KPI metrics & submission summary for a specific date, scoped by role
     */
    static async getDARSummary(companyId, dateStr, options) {
        const targetDate = new Date(dateStr);
        const windowInfo = this.isSubmissionWindowOpen(dateStr);
        // Self-only view for regular employees
        if (options?.isSelfOnly && options.selfEmployeeId) {
            const myReport = await prisma.dailyActivityReport.findFirst({
                where: { companyId, employeeId: options.selfEmployeeId, date: targetDate },
            });
            const isSubmitted = !!myReport && myReport.status !== 'draft';
            return {
                date: dateStr,
                totalExpected: 1,
                totalWorkforce: 1,
                submittedCount: isSubmitted ? 1 : 0,
                pendingCount: isSubmitted ? 0 : 1,
                reviewedCount: myReport?.status === 'reviewed' ? 1 : 0,
                approvedCount: myReport?.status === 'approved' ? 1 : 0,
                rejectedCount: myReport?.status === 'rejected' ? 1 : 0,
                onLeaveCount: 0,
                complianceRate: isSubmitted ? 100 : 0,
                averageHours: myReport?.totalHoursWorked || 0,
                isWindowOpen: windowInfo.isOpen,
                isToday: windowInfo.isToday,
                cutoffTime: '11:59:59 PM',
                isHoliday: false,
                holidayName: null,
                myReport: myReport || null,
            };
        }
        // Scoped query for Team or Company-wide
        const empWhere = { companyId, status: { notIn: ['terminated', 'resigned'] } };
        const darWhere = { companyId, date: targetDate };
        const leaveWhere = {
            companyId,
            status: 'approved',
            startDate: { lte: targetDate },
            endDate: { gte: targetDate },
        };
        if (options?.allowedEmployeeIds !== undefined && options?.allowedEmployeeIds !== null) {
            empWhere.id = { in: options.allowedEmployeeIds };
            darWhere.employeeId = { in: options.allowedEmployeeIds };
            leaveWhere.employeeId = { in: options.allowedEmployeeIds };
        }
        const [totalActiveEmployees, submittedReports, approvedLeaves, holiday] = await Promise.all([
            prisma.employee.count({ where: empWhere }),
            prisma.dailyActivityReport.findMany({
                where: darWhere,
                select: {
                    id: true,
                    totalHoursWorked: true,
                    status: true,
                },
            }),
            prisma.leaveRequest.count({ where: leaveWhere }),
            prisma.holiday.findFirst({
                where: { companyId, date: targetDate, status: 'active' },
                select: { name: true, type: true },
            }),
        ]);
        const nonDraftReports = submittedReports.filter((r) => r.status !== 'draft');
        const submittedCount = nonDraftReports.length;
        const expectedCount = Math.max(0, totalActiveEmployees - approvedLeaves);
        const pendingCount = Math.max(0, expectedCount - submittedCount);
        const complianceRate = expectedCount > 0
            ? Math.round((submittedCount / expectedCount) * 100)
            : 0;
        const totalHours = nonDraftReports.reduce((s, r) => s + (r.totalHoursWorked || 0), 0);
        const averageHours = submittedCount > 0
            ? Number((totalHours / submittedCount).toFixed(1))
            : 0;
        const reviewedCount = nonDraftReports.filter((r) => r.status === 'reviewed').length;
        const approvedCount = nonDraftReports.filter((r) => r.status === 'approved').length;
        const rejectedCount = nonDraftReports.filter((r) => r.status === 'rejected').length;
        return {
            date: dateStr,
            totalExpected: expectedCount,
            totalWorkforce: totalActiveEmployees,
            submittedCount,
            pendingCount,
            reviewedCount,
            approvedCount,
            rejectedCount,
            onLeaveCount: approvedLeaves,
            complianceRate,
            averageHours,
            isWindowOpen: windowInfo.isOpen,
            isToday: windowInfo.isToday,
            cutoffTime: '11:59:59 PM',
            isHoliday: !!holiday,
            holidayName: holiday?.name || null,
        };
    }
    /**
     * Review & acknowledge a DAR (HR / Super Admin / Department Manager for team members)
     * Self-review is strictly forbidden.
     */
    static async reviewDAR(companyId, id, reviewerId, reviewerName, reviewerRole, status = 'reviewed', remarks, allowedEmployeeIds, selfEmployeeId) {
        const dar = await prisma.dailyActivityReport.findFirst({
            where: { id, companyId },
            include: {
                employee: {
                    select: {
                        id: true,
                        userId: true,
                        user: { select: { name: true } },
                    },
                },
            },
        });
        if (!dar) {
            throw new Error('DAR_NOT_FOUND');
        }
        // Role-specific enforcement: Managers cannot review their own DAR or non-team DARs
        if (reviewerRole !== 'super_admin' && reviewerRole !== 'hr_manager') {
            if (selfEmployeeId && dar.employeeId === selfEmployeeId) {
                throw new Error('SELF_REVIEW_NOT_PERMITTED');
            }
            if (allowedEmployeeIds && !allowedEmployeeIds.includes(dar.employeeId)) {
                throw new Error('ACCESS_DENIED_OUTSIDE_TEAM');
            }
        }
        const updated = await prisma.dailyActivityReport.update({
            where: { id },
            data: {
                status,
                reviewedById: reviewerId,
                reviewedByName: reviewerName,
                reviewedAt: new Date(),
                reviewRemarks: remarks || `Acknowledged and ${status} by management.`,
            },
        });
        // Record Audit Log entry
        try {
            await prisma.auditLog.create({
                data: {
                    companyId,
                    userId: reviewerId,
                    event: `dar_${status}`,
                    category: 'reports',
                    action: status === 'approved' ? 'approve' : 'update',
                    targetType: 'daily_activity_report',
                    targetId: dar.id,
                    targetName: dar.employee.user.name,
                    summary: `Daily Activity Report for ${dar.employee.user.name} on ${dar.date.toISOString().split('T')[0]} was ${status} by ${reviewerName}.`,
                    actorRole: reviewerRole,
                    result: 'success',
                    source: 'api',
                },
            });
        }
        catch (auditErr) {
            console.warn('[DARService.reviewDAR] Audit log failed:', auditErr);
        }
        SocketService.emitDARReviewed(companyId, dar.employee.userId, {
            id: dar.id,
            status,
            reviewerName,
            remarks,
        });
        return updated;
    }
    /**
     * Reject a DAR and send it back to the employee for revision
     * Self-rejection is strictly forbidden.
     */
    static async rejectDAR(companyId, id, reviewerId, reviewerName, reviewerRole, rejectionReason, allowedEmployeeIds, selfEmployeeId) {
        const dar = await prisma.dailyActivityReport.findFirst({
            where: { id, companyId },
            include: { employee: { select: { id: true, userId: true, user: { select: { name: true } } } } },
        });
        if (!dar) {
            throw new Error('DAR_NOT_FOUND');
        }
        // Role-specific enforcement: Managers cannot reject their own DAR or non-team DARs
        if (reviewerRole !== 'super_admin' && reviewerRole !== 'hr_manager') {
            if (selfEmployeeId && dar.employeeId === selfEmployeeId) {
                throw new Error('SELF_REJECT_NOT_PERMITTED');
            }
            if (allowedEmployeeIds && !allowedEmployeeIds.includes(dar.employeeId)) {
                throw new Error('ACCESS_DENIED_OUTSIDE_TEAM');
            }
        }
        const updated = await prisma.dailyActivityReport.update({
            where: { id },
            data: {
                status: 'rejected',
                reviewedById: reviewerId,
                reviewedByName: reviewerName,
                reviewedAt: new Date(),
                rejectionReason,
            },
        });
        // Record Audit Log entry
        try {
            await prisma.auditLog.create({
                data: {
                    companyId,
                    userId: reviewerId,
                    event: 'dar_rejected',
                    category: 'reports',
                    action: 'reject',
                    targetType: 'daily_activity_report',
                    targetId: dar.id,
                    targetName: dar.employee.user.name,
                    summary: `Daily Activity Report for ${dar.employee.user.name} on ${dar.date.toISOString().split('T')[0]} was rejected by ${reviewerName}. Reason: ${rejectionReason}`,
                    actorRole: reviewerRole,
                    result: 'success',
                    source: 'api',
                },
            });
        }
        catch (auditErr) {
            console.warn('[DARService.rejectDAR] Audit log failed:', auditErr);
        }
        SocketService.emitDARRejected(companyId, dar.employee.userId, {
            id: dar.id,
            status: 'rejected',
            reviewerName,
            rejectionReason,
            employeeName: dar.employee.user.name,
            date: dar.date,
        });
        return updated;
    }
    /**
     * Send notification/reminder for pending DAR via Socket
     */
    static async sendReminder(companyId, employeeId, dateStr, senderName, callerRole, allowedEmployeeIds, selfEmployeeId) {
        if (callerRole !== 'super_admin' && callerRole !== 'hr_manager') {
            if (selfEmployeeId && employeeId === selfEmployeeId) {
                throw new Error('CANNOT_REMIND_SELF');
            }
            if (allowedEmployeeIds && !allowedEmployeeIds.includes(employeeId)) {
                throw new Error('ACCESS_DENIED_OUTSIDE_TEAM');
            }
        }
        const emp = await prisma.employee.findFirst({
            where: { id: employeeId, companyId },
            include: { user: true },
        });
        if (!emp) {
            throw new Error('EMPLOYEE_NOT_FOUND');
        }
        SocketService.emitDARReminder(emp.userId, {
            type: 'dar_reminder',
            message: `Reminder: Please submit your Daily Activity Report for ${dateStr}. Sent by ${senderName}.`,
            date: dateStr,
            senderName,
            sentAt: new Date().toISOString(),
        });
        SocketService.emitNotification(emp.userId, {
            id: `dar-reminder-${dateStr}-${employeeId}`,
            type: 'dar_reminder',
            title: 'DAR Submission Reminder',
            message: `Please submit your Daily Activity Report for ${dateStr}. — ${senderName}`,
            createdAt: new Date().toISOString(),
            read: false,
        });
        return {
            success: true,
            message: `DAR submission reminder sent to ${emp.user.name}`,
            employeeName: emp.user.name,
            employeeCode: emp.employeeCode,
        };
    }
    /**
     * Get DAR compliance trends for a date range (weekly/monthly analytics)
     */
    static async getDARTrends(companyId, startDate, endDate, groupBy = 'day', allowedEmployeeIds) {
        const start = new Date(startDate);
        const end = new Date(endDate);
        const reportWhere = {
            companyId,
            date: { gte: start, lte: end },
            status: { not: 'draft' },
        };
        const empWhere = { companyId, status: 'active' };
        if (allowedEmployeeIds !== undefined && allowedEmployeeIds !== null) {
            reportWhere.employeeId = { in: allowedEmployeeIds };
            empWhere.id = { in: allowedEmployeeIds };
        }
        const reports = await prisma.dailyActivityReport.findMany({
            where: reportWhere,
            include: {
                employee: {
                    select: { department: true },
                },
            },
            orderBy: { date: 'asc' },
        });
        const totalActive = await prisma.employee.count({
            where: empWhere,
        });
        if (groupBy === 'department') {
            const deptMap = new Map();
            for (const r of reports) {
                const dept = r.employee.department || 'Unknown';
                if (!deptMap.has(dept)) {
                    deptMap.set(dept, { submitted: 0, reviewed: 0, approved: 0, rejected: 0, totalHours: 0 });
                }
                const entry = deptMap.get(dept);
                entry.submitted++;
                if (r.status === 'reviewed')
                    entry.reviewed++;
                if (r.status === 'approved')
                    entry.approved++;
                if (r.status === 'rejected')
                    entry.rejected++;
                entry.totalHours += r.totalHoursWorked || 0;
            }
            return {
                groupBy: 'department',
                startDate,
                endDate,
                data: Array.from(deptMap.entries()).map(([dept, stats]) => ({
                    department: dept,
                    ...stats,
                    avgHours: stats.submitted > 0 ? Number((stats.totalHours / stats.submitted).toFixed(1)) : 0,
                })),
            };
        }
        // Group by day
        const dayMap = new Map();
        for (const r of reports) {
            const dayKey = r.date.toISOString().split('T')[0];
            if (!dayMap.has(dayKey)) {
                dayMap.set(dayKey, { submitted: 0, reviewed: 0, approved: 0, rejected: 0, late: 0, totalHours: 0 });
            }
            const entry = dayMap.get(dayKey);
            entry.submitted++;
            if (r.status === 'reviewed')
                entry.reviewed++;
            if (r.status === 'approved')
                entry.approved++;
            if (r.status === 'rejected')
                entry.rejected++;
            if (r.status === 'late')
                entry.late++;
            entry.totalHours += r.totalHoursWorked || 0;
        }
        return {
            groupBy: 'day',
            startDate,
            endDate,
            totalWorkforce: totalActive,
            data: Array.from(dayMap.entries()).map(([date, stats]) => ({
                date,
                ...stats,
                complianceRate: totalActive > 0 ? Math.round((stats.submitted / totalActive) * 100) : 0,
                avgHours: stats.submitted > 0 ? Number((stats.totalHours / stats.submitted).toFixed(1)) : 0,
            })),
        };
    }
}
