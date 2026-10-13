import { prisma } from '../config/prisma.js';
import { SocketService } from './socket.service.js';
export class DARService {
    /**
     * Helper to determine if a date's 24-hour submission window (until 11:59:59 PM) is active
     */
    static isSubmissionWindowOpen(targetDateStr) {
        const now = new Date();
        // Compare YYYY-MM-DD strings
        const todayStr = now.toISOString().split('T')[0];
        const isToday = targetDateStr === todayStr;
        // Cutoff time: 23:59:59.999 of targetDate
        const [y, m, d] = targetDateStr.split('-').map(Number);
        const cutoffDate = new Date(y, m - 1, d, 23, 59, 59, 999);
        const isOpen = now.getTime() <= cutoffDate.getTime();
        return {
            isOpen,
            isToday,
            closesAt: `${targetDateStr} 23:59:59 PM`,
        };
    }
    /**
     * Submit, update, or revise an employee's Daily Activity Report (DAR)
     * Handles: new submission, update of existing, revision of rejected, and draft saves
     */
    static async submitDAR(companyId, employeeId, input) {
        const targetDate = new Date(input.date);
        const targetDateStr = input.date;
        const windowInfo = this.isSubmissionWindowOpen(targetDateStr);
        // Drafts don't get late-marked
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
                SocketService.emitDARSubmitted(companyId, {
                    id: dar.id,
                    employeeId,
                    employeeName: dar.employee.user.name,
                    date: targetDateStr,
                    isRevision,
                    revisionCount: newRevisionCount,
                });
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
            SocketService.emitDARSubmitted(companyId, {
                id: dar.id,
                employeeId,
                employeeName: dar.employee.user.name,
                date: targetDateStr,
                isRevision: false,
                revisionCount: 0,
            });
        }
        return dar;
    }
    /**
     * Get submitted DARs with filters
     */
    static async getDARs(companyId, filters) {
        const where = { companyId };
        if (filters?.employeeId) {
            where.employeeId = filters.employeeId;
        }
        if (filters?.date) {
            where.date = new Date(filters.date);
        }
        if (filters?.status && filters.status !== 'all') {
            where.status = filters.status;
        }
        if (filters?.department && filters.department !== 'all') {
            where.employee = { department: filters.department };
        }
        return prisma.dailyActivityReport.findMany({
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
        });
    }
    /**
     * Get all active employees who have NOT yet submitted their DAR for the given date
     * Excludes employees on approved leave and accounts for company holidays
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
            };
        }
        // Get employee IDs on approved leave for this date
        const approvedLeaves = await prisma.leaveRequest.findMany({
            where: {
                companyId,
                status: 'approved',
                startDate: { lte: targetDate },
                endDate: { gte: targetDate },
            },
            select: { employeeId: true },
        });
        const onLeaveEmpIds = new Set(approvedLeaves.map((l) => l.employeeId));
        // Get all submitted DAR employee IDs for this date
        const submittedReports = await prisma.dailyActivityReport.findMany({
            where: {
                companyId,
                date: targetDate,
                status: { not: 'draft' },
            },
            select: { employeeId: true },
        });
        const submittedEmpIds = new Set(submittedReports.map((r) => r.employeeId));
        // Fetch all active employees
        const empWhere = {
            companyId,
            status: 'active',
        };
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
                avatar: emp.user.avatar,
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
     * Get KPI metrics & submission summary for a specific date
     */
    static async getDARSummary(companyId, dateStr) {
        const targetDate = new Date(dateStr);
        const [totalActiveEmployees, submittedReports, approvedLeaves, holiday] = await Promise.all([
            prisma.employee.count({
                where: { companyId, status: 'active' },
            }),
            prisma.dailyActivityReport.findMany({
                where: { companyId, date: targetDate },
                select: {
                    id: true,
                    totalHoursWorked: true,
                    status: true,
                },
            }),
            prisma.leaveRequest.count({
                where: {
                    companyId,
                    status: 'approved',
                    startDate: { lte: targetDate },
                    endDate: { gte: targetDate },
                },
            }),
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
        const windowInfo = this.isSubmissionWindowOpen(dateStr);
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
     * Review & acknowledge a DAR (HR / Super Admin)
     */
    static async reviewDAR(companyId, id, reviewerId, reviewerName, status = 'reviewed', remarks) {
        const dar = await prisma.dailyActivityReport.findFirst({
            where: { id, companyId },
            include: { employee: { select: { userId: true } } },
        });
        if (!dar) {
            throw new Error('DAR_NOT_FOUND');
        }
        await prisma.dailyActivityReport.update({
            where: { id },
            data: {
                status,
                reviewedById: reviewerId,
                reviewedByName: reviewerName,
                reviewedAt: new Date(),
                reviewRemarks: remarks || `Acknowledged and ${status} by HR management.`,
            },
        });
        SocketService.emitDARReviewed(companyId, dar.employee.userId, {
            id: dar.id,
            status,
            reviewerName,
            remarks,
        });
        return { success: true };
    }
    /**
     * Reject a DAR and send it back to the employee for revision
     */
    static async rejectDAR(companyId, id, reviewerId, reviewerName, rejectionReason) {
        const dar = await prisma.dailyActivityReport.findFirst({
            where: { id, companyId },
            include: { employee: { select: { userId: true, user: { select: { name: true } } } } },
        });
        if (!dar) {
            throw new Error('DAR_NOT_FOUND');
        }
        await prisma.dailyActivityReport.update({
            where: { id },
            data: {
                status: 'rejected',
                reviewedById: reviewerId,
                reviewedByName: reviewerName,
                reviewedAt: new Date(),
                rejectionReason,
            },
        });
        SocketService.emitDARRejected(companyId, dar.employee.userId, {
            id: dar.id,
            status: 'rejected',
            reviewerName,
            rejectionReason,
            employeeName: dar.employee.user.name,
            date: dar.date,
        });
        return { success: true };
    }
    /**
     * Send notification/reminder for pending DAR via Socket
     */
    static async sendReminder(companyId, employeeId, dateStr, senderName) {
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
        console.log(`[DAR Reminder] Sent to ${emp.user.name} (${emp.employeeCode}) for ${dateStr} by ${senderName}`);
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
    static async getDARTrends(companyId, startDate, endDate, groupBy = 'day') {
        const start = new Date(startDate);
        const end = new Date(endDate);
        const reports = await prisma.dailyActivityReport.findMany({
            where: {
                companyId,
                date: { gte: start, lte: end },
                status: { not: 'draft' },
            },
            include: {
                employee: {
                    select: { department: true },
                },
            },
            orderBy: { date: 'asc' },
        });
        const totalActive = await prisma.employee.count({
            where: { companyId, status: 'active' },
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
