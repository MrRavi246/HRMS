import { prisma } from '../config/prisma.js';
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
     * Submit or update an employee's Daily Activity Report (DAR)
     * Allowed throughout the 24-hour day until 11:59:59 PM
     */
    static async submitDAR(companyId, employeeId, input) {
        const targetDate = new Date(input.date);
        const targetDateStr = input.date;
        const windowInfo = this.isSubmissionWindowOpen(targetDateStr);
        const status = windowInfo.isOpen ? 'submitted' : 'late';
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
            // Update existing DAR
            return prisma.dailyActivityReport.update({
                where: { id: existing.id },
                data: {
                    tasksCompleted: input.tasksCompleted,
                    totalHoursWorked: calculatedHours,
                    summary: input.summary,
                    challenges: input.challenges || null,
                    nextDayPlan: input.nextDayPlan || null,
                    attachments: input.attachments ? input.attachments : null,
                    status: existing.status === 'reviewed' ? 'reviewed' : status,
                    submittedAt: new Date(),
                },
                include: {
                    employee: {
                        include: {
                            user: { select: { name: true, email: true, avatar: true } },
                        },
                    },
                },
            });
        }
        // Create new DAR
        return prisma.dailyActivityReport.create({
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
                submittedAt: new Date(),
            },
            include: {
                employee: {
                    include: {
                        user: { select: { name: true, email: true, avatar: true } },
                    },
                },
            },
        });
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
     * Get all active employees who have NOT yet submitted their DAR for the given date (Pending DARs)
     */
    static async getPendingDARs(companyId, dateStr, filters) {
        const targetDate = new Date(dateStr);
        // 1. Get all submitted DAR employee IDs for this date
        const submittedReports = await prisma.dailyActivityReport.findMany({
            where: {
                companyId,
                date: targetDate,
            },
            select: { employeeId: true },
        });
        const submittedEmpIds = new Set(submittedReports.map((r) => r.employeeId));
        // 2. Fetch all active employees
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
        // 3. Filter out those who already submitted
        const pendingEmployees = allActiveEmployees.filter((emp) => !submittedEmpIds.has(emp.id));
        const windowInfo = this.isSubmissionWindowOpen(dateStr);
        return pendingEmployees.map((emp) => ({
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
        }));
    }
    /**
     * Get KPI metrics & submission summary for a specific date
     */
    static async getDARSummary(companyId, dateStr) {
        const targetDate = new Date(dateStr);
        const [totalActiveEmployees, submittedReports] = await Promise.all([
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
        ]);
        const submittedCount = submittedReports.length;
        const pendingCount = Math.max(0, totalActiveEmployees - submittedCount);
        const complianceRate = totalActiveEmployees > 0
            ? Math.round((submittedCount / totalActiveEmployees) * 100)
            : 0;
        const totalHours = submittedReports.reduce((s, r) => s + (r.totalHoursWorked || 0), 0);
        const averageHours = submittedCount > 0
            ? Number((totalHours / submittedCount).toFixed(1))
            : 0;
        const reviewedCount = submittedReports.filter((r) => r.status === 'reviewed').length;
        const windowInfo = this.isSubmissionWindowOpen(dateStr);
        return {
            date: dateStr,
            totalExpected: totalActiveEmployees,
            submittedCount,
            pendingCount,
            reviewedCount,
            complianceRate,
            averageHours,
            isWindowOpen: windowInfo.isOpen,
            isToday: windowInfo.isToday,
            cutoffTime: '11:59:59 PM',
        };
    }
    /**
     * Review & acknowledge a DAR (HR / Super Admin)
     */
    static async reviewDAR(companyId, id, reviewerId, reviewerName, status = 'reviewed', remarks) {
        return prisma.dailyActivityReport.updateMany({
            where: { id, companyId },
            data: {
                status,
                reviewedById: reviewerId,
                reviewedByName: reviewerName,
                reviewedAt: new Date(),
                reviewRemarks: remarks || 'Acknowledged and reviewed by HR management.',
            },
        });
    }
    /**
     * Send notification/reminder for pending DAR
     */
    static async sendReminder(companyId, employeeId, dateStr, senderName) {
        const emp = await prisma.employee.findFirst({
            where: { id: employeeId, companyId },
            include: { user: true },
        });
        if (!emp) {
            throw new Error('EMPLOYEE_NOT_FOUND');
        }
        // In a real environment, trigger SMS / Socket / Email
        console.log(`[DAR Reminder] Sent to ${emp.user.name} (${emp.employeeCode}) for ${dateStr} by ${senderName}`);
        return {
            success: true,
            message: `DAR submission reminder sent to ${emp.user.name}`,
            employeeName: emp.user.name,
            employeeCode: emp.employeeCode,
        };
    }
}
