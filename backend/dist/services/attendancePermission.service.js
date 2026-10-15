import { prisma } from '../config/prisma.js';
export const MAX_EARLY_GOING_PER_MONTH = 2; // 2 permissions per month, up to 1 hr each
export const MAX_LATE_COMING_PER_MONTH = 3; // 3 permissions per month, up to 1 hr each
export const MAX_PERMISSION_DURATION_MINUTES = 60; // Max 1 hour
export class AttendancePermissionService {
    /**
     * Calculate monthly permission balance for an employee
     */
    static async getMyBalance(companyId, employeeId, year, month) {
        const now = new Date();
        const targetYear = year || now.getFullYear();
        const targetMonth = month || now.getMonth() + 1; // 1-12
        const startDate = new Date(targetYear, targetMonth - 1, 1);
        const endDate = new Date(targetYear, targetMonth, 0, 23, 59, 59);
        const employee = await prisma.employee.findUnique({
            where: { id: employeeId },
            include: {
                user: { select: { name: true, email: true } },
                shiftRel: true,
            },
        });
        if (!employee) {
            throw new Error('Employee record not found');
        }
        let permissions = [];
        try {
            permissions = await prisma.attendancePermission.findMany({
                where: {
                    companyId,
                    employeeId,
                    date: {
                        gte: startDate,
                        lte: endDate,
                    },
                },
                orderBy: { date: 'desc' },
            });
        }
        catch (permErr) {
            console.warn('[AttendancePermissionService] getMyBalance table query fallback:', permErr?.message);
            permissions = [];
        }
        const earlyGoingApproved = permissions.filter((p) => p.type === 'early_going' && p.status === 'approved').length;
        const earlyGoingPending = permissions.filter((p) => p.type === 'early_going' && p.status === 'pending').length;
        const earlyGoingUsed = earlyGoingApproved + earlyGoingPending;
        const earlyGoingRemaining = Math.max(0, MAX_EARLY_GOING_PER_MONTH - earlyGoingUsed);
        const earlyGoingRemainingHours = earlyGoingRemaining * 1.0;
        const lateComingApproved = permissions.filter((p) => p.type === 'late_coming' && p.status === 'approved').length;
        const lateComingPending = permissions.filter((p) => p.type === 'late_coming' && p.status === 'pending').length;
        const lateComingUsed = lateComingApproved + lateComingPending;
        const lateComingRemaining = Math.max(0, MAX_LATE_COMING_PER_MONTH - lateComingUsed);
        const lateComingRemainingHours = lateComingRemaining * 1.0;
        // Shift timings for contextual display (e.g., 09:30 AM - 06:30 PM)
        const shiftTiming = employee.shiftRel
            ? `${employee.shiftRel.inTime} - ${employee.shiftRel.outTime}`
            : employee.shift || '09:30 AM - 06:30 PM';
        return {
            month: targetMonth,
            year: targetYear,
            shiftTiming,
            earlyGoing: {
                totalAllowed: MAX_EARLY_GOING_PER_MONTH,
                maxHoursPerPermission: 1.0,
                approved: earlyGoingApproved,
                pending: earlyGoingPending,
                used: earlyGoingUsed,
                remaining: earlyGoingRemaining,
                remainingHours: earlyGoingRemainingHours,
            },
            lateComing: {
                totalAllowed: MAX_LATE_COMING_PER_MONTH,
                maxHoursPerPermission: 1.0,
                approved: lateComingApproved,
                pending: lateComingPending,
                used: lateComingUsed,
                remaining: lateComingRemaining,
                remainingHours: lateComingRemainingHours,
            },
            recentRequests: permissions.slice(0, 10),
        };
    }
    /**
     * Apply for Early Going or Late Coming permission
     */
    static async applyPermission(companyId, employeeId, payload) {
        const { type, date, durationMinutes = 60, expectedTime, reason } = payload;
        if (!type || (type !== 'late_coming' && type !== 'early_going')) {
            throw new Error("Invalid permission type. Must be 'late_coming' or 'early_going'");
        }
        if (!date) {
            throw new Error('Date is required');
        }
        if (!reason || reason.trim().length < 5) {
            throw new Error('Please provide a reason of at least 5 characters');
        }
        const duration = Math.min(Math.max(1, durationMinutes), MAX_PERMISSION_DURATION_MINUTES);
        const targetDate = new Date(date);
        if (isNaN(targetDate.getTime())) {
            throw new Error('Invalid date format');
        }
        // Determine target month and year
        const targetYear = targetDate.getFullYear();
        const targetMonth = targetDate.getMonth() + 1;
        const monthStart = new Date(targetYear, targetMonth - 1, 1);
        const monthEnd = new Date(targetYear, targetMonth, 0, 23, 59, 59);
        // Check existing active permissions for the same date & type
        const existingSameDay = await prisma.attendancePermission.findFirst({
            where: {
                companyId,
                employeeId,
                date: targetDate,
                type,
                status: { in: ['pending', 'approved'] },
            },
        });
        if (existingSameDay) {
            throw new Error(`You already have an active ${type === 'early_going' ? 'Early Going' : 'Late Coming'} request for this date.`);
        }
        // Check monthly quota
        const monthlyCount = await prisma.attendancePermission.count({
            where: {
                companyId,
                employeeId,
                type,
                date: { gte: monthStart, lte: monthEnd },
                status: { in: ['pending', 'approved'] },
            },
        });
        const maxAllowed = type === 'early_going' ? MAX_EARLY_GOING_PER_MONTH : MAX_LATE_COMING_PER_MONTH;
        if (monthlyCount >= maxAllowed) {
            const typeLabel = type === 'early_going' ? 'Early Going' : 'Late Coming';
            throw new Error(`Monthly limit reached: You have already used all ${maxAllowed} ${typeLabel} permissions (1 hr each) for this month.`);
        }
        // Get employee shift
        const employee = await prisma.employee.findUnique({
            where: { id: employeeId },
            include: { shiftRel: true },
        });
        const shiftTiming = employee?.shiftRel
            ? `${employee.shiftRel.inTime} - ${employee.shiftRel.outTime}`
            : employee?.shift || '09:30 AM - 06:30 PM';
        const permission = await prisma.attendancePermission.create({
            data: {
                companyId,
                employeeId,
                type,
                date: targetDate,
                durationMinutes: duration,
                expectedTime: expectedTime || (type === 'late_coming' ? '10:30 AM' : '05:30 PM'),
                shiftTiming,
                reason: reason.trim(),
                status: 'pending',
            },
        });
        return permission;
    }
    /**
     * List permission requests across company with filters
     */
    static async listPermissions(companyId, filters = {}) {
        const where = { companyId };
        if (filters.employeeId) {
            where.employeeId = filters.employeeId;
        }
        if (filters.status && filters.status !== 'all') {
            where.status = filters.status;
        }
        if (filters.type && filters.type !== 'all') {
            where.type = filters.type;
        }
        if (filters.year && filters.month) {
            const startDate = new Date(filters.year, filters.month - 1, 1);
            const endDate = new Date(filters.year, filters.month, 0, 23, 59, 59);
            where.date = { gte: startDate, lte: endDate };
        }
        try {
            const items = await prisma.attendancePermission.findMany({
                where,
                include: {
                    employee: {
                        select: {
                            id: true,
                            employeeCode: true,
                            department: true,
                            designation: true,
                            shift: true,
                            user: { select: { name: true, email: true } },
                        },
                    },
                },
                orderBy: { date: 'desc' },
            });
            return items;
        }
        catch (dbErr) {
            console.warn('[AttendancePermissionService] listPermissions table query fallback:', dbErr?.message);
            return [];
        }
    }
    /**
     * Approve or reject a permission request
     */
    static async updatePermissionStatus(companyId, permissionId, status, reviewerId, rejectionReason) {
        const permission = await prisma.attendancePermission.findFirst({
            where: { id: permissionId, companyId },
        });
        if (!permission) {
            throw new Error('Permission request not found');
        }
        const updated = await prisma.attendancePermission.update({
            where: { id: permissionId },
            data: {
                status,
                approvedById: reviewerId || null,
                approvedAt: status === 'approved' ? new Date() : null,
                rejectionReason: status === 'rejected' ? rejectionReason || 'Rejected by reviewer' : null,
            },
        });
        // If approved, sync with existing attendance record for that day if present
        if (status === 'approved') {
            try {
                const att = await prisma.attendance.findUnique({
                    where: {
                        employeeId_date: {
                            employeeId: permission.employeeId,
                            date: permission.date,
                        },
                    },
                });
                if (att) {
                    const reasonLabel = permission.type === 'late_coming'
                        ? `Approved 1-hr Late Coming Permission (${permission.durationMinutes}m)`
                        : `Approved 1-hr Early Going Permission (${permission.durationMinutes}m)`;
                    await prisma.attendance.update({
                        where: { id: att.id },
                        data: {
                            regularizationStatus: 'approved',
                            regularizationReason: reasonLabel,
                            // If marked late and permission was for late coming, clear late penalty to present
                            ...(permission.type === 'late_coming' && att.status === 'late' ? { status: 'present' } : {}),
                        },
                    });
                }
            }
            catch (err) {
                // Attendance might not exist yet if permission was applied for future date
            }
        }
        return updated;
    }
    /**
     * Cancel or delete a pending permission request
     */
    static async deletePermission(companyId, permissionId, employeeId) {
        const where = { id: permissionId, companyId };
        if (employeeId) {
            where.employeeId = employeeId;
            where.status = 'pending'; // Employees can only delete their own pending requests
        }
        const permission = await prisma.attendancePermission.findFirst({ where });
        if (!permission) {
            throw new Error('Permission request not found or cannot be cancelled');
        }
        await prisma.attendancePermission.delete({ where: { id: permissionId } });
        return { success: true };
    }
}
