import { prisma } from '../config/prisma.js';
import { AuditService } from './audit.service.js';
import { NotificationService } from './notification.service.js';
import { getLeaveApproversFor } from '../utils/leaveApprovers.js';
import { AttendanceService } from './attendance.service.js';
import { SocketService } from './socket.service.js';
import { evaluatePunchStatus, extractTotalProductiveMinutesFromRow, isAlwaysPresentEmployee, isOutdoorDutyRow, resolveEmployeeShift, } from '../utils/attendanceResolver.js';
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
        const isPending = (status) => status === 'pending' || status === 'pending_manager' || status === 'pending_hr';
        const earlyGoingApproved = permissions.filter((p) => p.type === 'early_going' && p.status === 'approved').length;
        const earlyGoingPending = permissions.filter((p) => p.type === 'early_going' && isPending(p.status)).length;
        const earlyGoingUsed = earlyGoingApproved + earlyGoingPending;
        const earlyGoingRemaining = Math.max(0, MAX_EARLY_GOING_PER_MONTH - earlyGoingUsed);
        const earlyGoingRemainingHours = earlyGoingRemaining * 1.0;
        const lateComingApproved = permissions.filter((p) => p.type === 'late_coming' && p.status === 'approved').length;
        const lateComingPending = permissions.filter((p) => p.type === 'late_coming' && isPending(p.status)).length;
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
     * Multi-stage: routes to dept manager (pending_manager) then HR (pending_hr)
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
        const activeStatuses = ['pending', 'pending_manager', 'pending_hr', 'approved'];
        // Check existing active permissions for the same date & type
        const existingSameDay = await prisma.attendancePermission.findFirst({
            where: {
                companyId,
                employeeId,
                date: targetDate,
                type,
                status: { in: activeStatuses },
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
                status: { in: activeStatuses },
            },
        });
        const maxAllowed = type === 'early_going' ? MAX_EARLY_GOING_PER_MONTH : MAX_LATE_COMING_PER_MONTH;
        if (monthlyCount >= maxAllowed) {
            const typeLabel = type === 'early_going' ? 'Early Going' : 'Late Coming';
            throw new Error(`Monthly limit reached: You have already used all ${maxAllowed} ${typeLabel} permissions (1 hr each) for this month.`);
        }
        // Get employee record and user details
        const employee = await prisma.employee.findUnique({
            where: { id: employeeId },
            include: {
                shiftRel: true,
                user: { select: { id: true, name: true, role: true } },
            },
        });
        if (!employee) {
            throw new Error('Employee record not found');
        }
        const shiftTiming = employee.shiftRel
            ? `${employee.shiftRel.inTime} - ${employee.shiftRel.outTime}`
            : employee.shift || '09:30 AM - 06:30 PM';
        // Derive approver routing rules (skip manager stage if applicant is Dept Manager)
        const approvers = await getLeaveApproversFor(companyId, employeeId);
        const initialStatus = approvers.skipManagerStage ? 'pending_hr' : 'pending_manager';
        const initialStage = approvers.skipManagerStage ? 'hr' : 'manager';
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
                status: initialStatus,
                currentStage: initialStage,
            },
        });
        // Write to AuditLog
        const typeLabel = type === 'late_coming' ? 'Late Coming' : 'Early Going';
        const applicantName = employee.user?.name || employee.employeeCode;
        await AuditService.record({
            companyId,
            userId: employee.user?.id || null,
            actor: employee.user ? { id: employee.user.id, name: employee.user.name, role: employee.user.role?.name } : null,
            actorRole: employee.user?.role?.name || 'employee',
            category: 'attendance',
            action: 'apply',
            event: 'permission_applied',
            targetType: 'AttendancePermission',
            targetId: permission.id,
            targetName: `${applicantName} - 1-hr ${typeLabel}`,
            summary: `${applicantName} (${employee.employeeCode}) applied for 1-hr ${typeLabel} Permission on ${date}. Stage: ${initialStage}. Reason: ${reason.trim()}`,
            metadata: {
                employeeId: employee.id,
                employeeCode: employee.employeeCode,
                applicantName,
                type,
                date,
                durationMinutes: duration,
                currentStage: initialStage,
            },
        }).catch(() => { });
        // Notify Reporting Managers / Approvers
        const approverUserIds = approvers.allManagerUserIds;
        if (approverUserIds && approverUserIds.length > 0) {
            NotificationService.notifyPermissionApplied(companyId, permission, applicantName, approverUserIds).catch(() => { });
        }
        return permission;
    }
    /**
     * List permission requests across company with filters
     */
    static async listPermissions(companyId, filters = {}) {
        const where = { companyId };
        if (filters.employeeIds && filters.employeeIds.length > 0) {
            where.employeeId = { in: filters.employeeIds };
        }
        else if (filters.employeeId) {
            where.employeeId = filters.employeeId;
        }
        if (filters.status && filters.status !== 'all') {
            if (filters.status === 'pending') {
                where.status = { in: ['pending', 'pending_manager', 'pending_hr'] };
            }
            else {
                where.status = filters.status;
            }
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
                            user: { select: { name: true, email: true, avatar: true } },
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
     * Multi-stage Reviewer Approval / Rejection:
     * Stage 1: Department Manager / Line Manager -> status becomes 'pending_hr'
     * Stage 2: HR Manager / Super Admin -> status becomes 'approved' (syncs with Attendance)
     * Rejection at any stage -> status becomes 'rejected' with actor name and remarks
     */
    static async updatePermissionStatus(companyId, permissionId, requestedStatus, actor, rejectionReason, action, remarks) {
        const permission = await prisma.attendancePermission.findFirst({
            where: { id: permissionId, companyId },
            include: {
                employee: {
                    include: {
                        user: { select: { id: true, name: true, email: true } },
                        shiftRel: true,
                    },
                },
            },
        });
        if (!permission) {
            throw new Error('Permission request not found');
        }
        const currentStatus = permission.status;
        const employee = permission.employee;
        const employeeName = employee.user?.name || employee.employeeCode;
        const typeLabel = permission.type === 'late_coming' ? 'Late Coming' : 'Early Going';
        const isSuperAdmin = actor.role === 'super_admin';
        const isHR = actor.role === 'hr_manager';
        // 1. Strict No Self-Approval:
        const isApplicant = Boolean(actor.employeeId && actor.employeeId === permission.employeeId) ||
            Boolean(employee.userId && actor.userId === employee.userId);
        if (isApplicant && requestedStatus !== 'rejected') {
            throw new Error('NO_SELF_APPROVAL: You cannot approve your own permission request.');
        }
        // Check approver routing rules
        const approvers = await getLeaveApproversFor(companyId, permission.employeeId);
        // =========================================================================
        // STAGE 1: PENDING_MANAGER (or legacy 'pending')
        // =========================================================================
        if (currentStatus === 'pending_manager' || currentStatus === 'pending') {
            const isEligibleManager = approvers.allManagerUserIds.includes(actor.userId) || isSuperAdmin;
            if (!isEligibleManager) {
                if (isHR) {
                    throw new Error('WAITING_FOR_MANAGER: This 1-hr permission request must first be approved by the applicant\'s department manager before HR can act.');
                }
                throw new Error('FORBIDDEN_MANAGER_APPROVAL: Access denied: Only the employee\'s department manager, reporting manager, or super admin can approve stage 1.');
            }
            // Rejection at manager stage
            if (requestedStatus === 'rejected' || action === 'reject') {
                const reason = rejectionReason || remarks;
                if (!reason || !reason.trim()) {
                    throw new Error('REJECTION_REASON_REQUIRED: A rejection reason is required when declining a permission request.');
                }
                const updated = await prisma.attendancePermission.update({
                    where: { id: permissionId },
                    data: {
                        status: 'rejected',
                        currentStage: 'rejected',
                        rejectedStage: 'manager',
                        rejectedByName: actor.name,
                        rejectionReason: reason.trim(),
                        managerApprovalStatus: 'rejected',
                        managerApprovedById: actor.userId,
                        managerApprovedByName: actor.name,
                        managerApprovedAt: new Date(),
                    },
                });
                // Audit Log with Approver Name
                await AuditService.record({
                    companyId,
                    userId: actor.userId,
                    actor: { id: actor.userId, name: actor.name, role: actor.role },
                    actorRole: actor.role,
                    category: 'attendance',
                    action: 'reject',
                    event: 'permission_manager_rejected',
                    targetType: 'AttendancePermission',
                    targetId: permission.id,
                    targetName: `${employeeName} - 1-hr ${typeLabel}`,
                    summary: `1-hr ${typeLabel} Permission for ${employeeName} (${employee.employeeCode}) rejected at stage 'manager' by ${actor.name} (${actor.role}). Reason: ${reason.trim()}`,
                    reason: reason.trim(),
                    metadata: {
                        stage: 'manager',
                        rejectedBy: actor.name,
                        rejectedRole: actor.role,
                        rejectionReason: reason.trim(),
                        employeeCode: employee.employeeCode,
                        permissionDate: permission.date,
                    },
                }).catch(() => { });
                NotificationService.markEntityResolved(companyId, 'permission', permissionId).catch(() => { });
                return updated;
            }
            // Manager Approval -> advances to pending_hr
            const updated = await prisma.attendancePermission.update({
                where: { id: permissionId },
                data: {
                    status: 'pending_hr',
                    currentStage: 'hr',
                    managerApprovalStatus: 'approved',
                    managerApprovedById: actor.userId,
                    managerApprovedByName: actor.name,
                    managerApprovedAt: new Date(),
                },
            });
            NotificationService.markEntityResolved(companyId, 'permission', permissionId, actor.userId).catch(() => { });
            // Audit Log with Approver Name
            await AuditService.record({
                companyId,
                userId: actor.userId,
                actor: { id: actor.userId, name: actor.name, role: actor.role },
                actorRole: actor.role,
                category: 'attendance',
                action: 'approve',
                event: 'permission_manager_approved',
                targetType: 'AttendancePermission',
                targetId: permission.id,
                targetName: `${employeeName} - 1-hr ${typeLabel}`,
                summary: `1-hr ${typeLabel} Permission for ${employeeName} (${employee.employeeCode}) stage 'manager' approved by ${actor.name} (${actor.role}). Remarks: ${remarks || 'Approved by Dept Manager'}. Next: pending_hr`,
                metadata: {
                    stage: 'manager',
                    approvedBy: actor.name,
                    approverRole: actor.role,
                    remarks: remarks || 'Approved by Dept Manager',
                    employeeCode: employee.employeeCode,
                    permissionDate: permission.date,
                },
            }).catch(() => { });
            return updated;
        }
        // =========================================================================
        // STAGE 2: PENDING_HR
        // =========================================================================
        if (currentStatus === 'pending_hr') {
            if (approvers.skipToSuperAdmin && !isSuperAdmin) {
                throw new Error('REQUIRES_SUPER_ADMIN: Applicant is an HR Manager; final permission approval must be performed by Super Admin.');
            }
            if (!isHR && !isSuperAdmin) {
                throw new Error('FORBIDDEN_HR_APPROVAL: Access denied: Final permission approval requires HR Manager or Super Admin signoff.');
            }
            // Rejection at HR stage
            if (requestedStatus === 'rejected' || action === 'reject') {
                const reason = rejectionReason || remarks;
                if (!reason || !reason.trim()) {
                    throw new Error('REJECTION_REASON_REQUIRED: A rejection reason is required when declining a permission request.');
                }
                const updated = await prisma.attendancePermission.update({
                    where: { id: permissionId },
                    data: {
                        status: 'rejected',
                        currentStage: 'rejected',
                        rejectedStage: 'hr',
                        rejectedByName: actor.name,
                        rejectionReason: reason.trim(),
                        hrApprovalStatus: 'rejected',
                        hrApprovedById: actor.userId,
                        hrApprovedByName: actor.name,
                        hrApprovedAt: new Date(),
                    },
                });
                // Audit Log with Approver Name
                await AuditService.record({
                    companyId,
                    userId: actor.userId,
                    actor: { id: actor.userId, name: actor.name, role: actor.role },
                    actorRole: actor.role,
                    category: 'attendance',
                    action: 'reject',
                    event: 'permission_hr_rejected',
                    targetType: 'AttendancePermission',
                    targetId: permission.id,
                    targetName: `${employeeName} - 1-hr ${typeLabel}`,
                    summary: `1-hr ${typeLabel} Permission for ${employeeName} (${employee.employeeCode}) rejected at stage 'hr' by ${actor.name} (${actor.role}). Reason: ${reason.trim()}`,
                    reason: reason.trim(),
                    metadata: {
                        stage: 'hr',
                        rejectedBy: actor.name,
                        rejectedRole: actor.role,
                        rejectionReason: reason.trim(),
                        employeeCode: employee.employeeCode,
                        permissionDate: permission.date,
                    },
                }).catch(() => { });
                NotificationService.markEntityResolved(companyId, 'permission', permissionId).catch(() => { });
                return updated;
            }
            // Final HR Approval
            const updated = await prisma.attendancePermission.update({
                where: { id: permissionId },
                data: {
                    status: 'approved',
                    currentStage: 'completed',
                    hrApprovalStatus: 'approved',
                    hrApprovedById: actor.userId,
                    hrApprovedByName: actor.name,
                    hrApprovedAt: new Date(),
                    approvedById: actor.userId,
                    approvedByName: actor.name,
                    approvedAt: new Date(),
                },
            });
            NotificationService.markEntityResolved(companyId, 'permission', permissionId).catch(() => { });
            // Sync with attendance record if present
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
                        ? `Approved 1-hr Late Coming Permission (${permission.durationMinutes}m) by ${actor.name}`
                        : `Approved 1-hr Early Going Permission (${permission.durationMinutes}m) by ${actor.name}`;
                    let nextReason = reasonLabel;
                    if (att.regularizationReason && att.regularizationReason.trim().startsWith('{')) {
                        const meta = AttendanceService.parseMetadata(att.regularizationReason);
                        meta.permissionNote = reasonLabel;
                        nextReason = AttendanceService.serializeMetadata(meta);
                    }
                    let evaluatedStatus;
                    if (att.punchIn &&
                        att.punchIn.trim() !== '' &&
                        att.punchIn.trim() !== '--:--' &&
                        !att.isManualOverride &&
                        !isOutdoorDutyRow(att) &&
                        att.status !== 'on_leave' &&
                        att.status !== 'weekly_off' &&
                        att.status !== 'holiday') {
                        if (isAlwaysPresentEmployee(employee)) {
                            evaluatedStatus = 'present';
                        }
                        else {
                            const approvedPerms = await prisma.attendancePermission.findMany({
                                where: {
                                    employeeId: permission.employeeId,
                                    date: permission.date,
                                    status: 'approved',
                                },
                                select: { type: true, durationMinutes: true, status: true },
                            });
                            const resolvedShift = resolveEmployeeShift(employee.shiftRel, employee.shift);
                            evaluatedStatus = evaluatePunchStatus({
                                punchIn: att.punchIn,
                                punchOut: att.punchOut,
                                shift: resolvedShift,
                                approvedPermissions: approvedPerms,
                                totalProductiveMinutes: extractTotalProductiveMinutesFromRow(att),
                            }).status;
                        }
                    }
                    const updatedAtt = await prisma.attendance.update({
                        where: { id: att.id },
                        data: {
                            regularizationStatus: 'approved',
                            regularizationReason: nextReason,
                            ...(evaluatedStatus ? { status: evaluatedStatus } : {}),
                        },
                    });
                    SocketService.emitToCompany(companyId, 'attendance_updated', updatedAtt);
                    AttendanceService.broadcastStatsUpdate(companyId).catch(() => { });
                }
            }
            catch (err) {
                // Attendance might not exist yet if permission was applied for a future date
            }
            // Audit Log with Approver Name
            await AuditService.record({
                companyId,
                userId: actor.userId,
                actor: { id: actor.userId, name: actor.name, role: actor.role },
                actorRole: actor.role,
                category: 'attendance',
                action: 'approve',
                event: 'permission_hr_approved',
                targetType: 'AttendancePermission',
                targetId: permission.id,
                targetName: `${employeeName} - 1-hr ${typeLabel}`,
                summary: `1-hr ${typeLabel} Permission for ${employeeName} (${employee.employeeCode}) finalized and approved by ${actor.name} (${actor.role}). Manager Approved: ${updated.managerApprovedByName || 'N/A'}.`,
                metadata: {
                    stage: 'hr',
                    approvedBy: actor.name,
                    approverRole: actor.role,
                    managerApprovedByName: updated.managerApprovedByName,
                    hrApprovedByName: actor.name,
                    employeeCode: employee.employeeCode,
                    permissionDate: permission.date,
                },
            }).catch(() => { });
            return updated;
        }
        throw new Error(`Permission request is already finalized with status '${currentStatus}'.`);
    }
    /**
     * Cancel or delete a pending permission request
     */
    static async deletePermission(companyId, permissionId, employeeId) {
        const where = { id: permissionId, companyId };
        if (employeeId) {
            where.employeeId = employeeId;
            where.status = { in: ['pending', 'pending_manager', 'pending_hr'] }; // Can only delete non-final
        }
        const permission = await prisma.attendancePermission.findFirst({
            where,
            include: {
                employee: { select: { employeeCode: true, user: { select: { name: true } } } },
            },
        });
        if (!permission) {
            throw new Error('Permission request not found or cannot be cancelled');
        }
        await prisma.attendancePermission.delete({ where: { id: permissionId } });
        const empName = permission.employee?.user?.name || permission.employee?.employeeCode || 'Employee';
        const typeLabel = permission.type === 'late_coming' ? 'Late Coming' : 'Early Going';
        await AuditService.record({
            companyId,
            category: 'attendance',
            action: 'cancel',
            event: 'permission_cancelled',
            targetType: 'AttendancePermission',
            targetId: permissionId,
            targetName: `${empName} - 1-hr ${typeLabel}`,
            summary: `1-hr ${typeLabel} Permission on ${permission.date.toISOString().split('T')[0]} cancelled/withdrawn by employee.`,
        }).catch(() => { });
        return { success: true };
    }
}
