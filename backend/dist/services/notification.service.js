import { prisma } from '../config/prisma.js';
import { SocketService } from './socket.service.js';
import { PushService } from './push.service.js';
import { AuditService } from './audit.service.js';
import { getIstToday, getTodayCelebrations, buildCelebrationNotificationCopy, } from '../utils/celebrationDates.js';
import { CHANNELS, LEAVE_TEMPLATES, PUNCH_TEMPLATES, firstNameOf, interpolate, } from '../notifications/catalog.js';
const inFlightCelebrationRuns = new Map();
const lastCelebrationEnsureAt = new Map();
const CELEBRATION_ENSURE_COOLDOWN_MS = 60 * 1000;
export class NotificationService {
    /**
     * Register or update push token for an authenticated user
     */
    static async registerPushToken(userId, companyId, token, platform = 'android') {
        return PushService.registerToken(userId, companyId, token, platform);
    }
    /**
     * Unregister / remove push token for a user (e.g. on logout)
     */
    static async unregisterPushToken(userId, token) {
        return PushService.unregisterToken(userId, token);
    }
    /**
     * Get user notification preferences or default
     */
    static async getPreferences(userId) {
        let pref = await prisma.notificationPreference.findUnique({
            where: { userId },
        });
        if (!pref) {
            pref = await prisma.notificationPreference.create({
                data: {
                    userId,
                    waterReminders: false,
                    engagementMessages: false,
                    punchConfirmations: true,
                    leaveUpdates: true,
                    soundEnabled: true,
                    waterIntervalMinutes: 90,
                },
            });
        }
        return pref;
    }
    /**
     * Update user notification preferences
     */
    static async updatePreferences(userId, data) {
        return prisma.notificationPreference.upsert({
            where: { userId },
            create: {
                userId,
                waterReminders: false,
                engagementMessages: false,
                punchConfirmations: data.punchConfirmations ?? true,
                leaveUpdates: data.leaveUpdates ?? true,
                soundEnabled: data.soundEnabled ?? true,
                waterIntervalMinutes: data.waterIntervalMinutes ?? 90,
            },
            update: {
                waterReminders: false,
                engagementMessages: false,
                ...(data.punchConfirmations !== undefined && { punchConfirmations: data.punchConfirmations }),
                ...(data.leaveUpdates !== undefined && { leaveUpdates: data.leaveUpdates }),
                ...(data.soundEnabled !== undefined && { soundEnabled: data.soundEnabled }),
                ...(data.waterIntervalMinutes !== undefined && { waterIntervalMinutes: data.waterIntervalMinutes }),
            },
        });
    }
    // ==================== Persistent in-app notifications ====================
    /**
     * Create an in-app notification for each (unique) recipient, deliver it over
     * Socket.io in real time, and dispatch push notification via Expo Push Service.
     */
    static async createForUsers(companyId, userIds, options) {
        const uniqueUserIds = Array.from(new Set(userIds.filter((u) => Boolean(u))));
        if (uniqueUserIds.length === 0)
            return [];
        const createdNotifications = [];
        const eligibleForPush = [];
        // Check preferences for leave or punch notifications
        const preferences = await prisma.notificationPreference.findMany({
            where: { userId: { in: uniqueUserIds } },
        });
        const prefMap = new Map(preferences.map((p) => [p.userId, p]));
        for (const userId of uniqueUserIds) {
            try {
                const notif = await prisma.notification.create({
                    data: {
                        companyId,
                        userId,
                        type: options.type,
                        title: options.title,
                        body: options.body || null,
                        data: options.data ? options.data : undefined,
                        entityType: options.entityType || null,
                        entityId: options.entityId || null,
                        actorName: options.actorName || null,
                    },
                });
                // Real-time delivery via Socket.io to active web or mobile sessions
                SocketService.emitNotification(userId, notif);
                createdNotifications.push(notif);
                // Check if user disabled this category of push
                const userPref = prefMap.get(userId);
                if (options.type.startsWith('leave_') && userPref && !userPref.leaveUpdates) {
                    continue;
                }
                if (options.type.startsWith('punch_') && userPref && !userPref.punchConfirmations) {
                    continue;
                }
                eligibleForPush.push(userId);
            }
            catch (err) {
                console.warn('[NotificationService] createForUsers individual record error:', err.message);
            }
        }
        // Dispatch Push notifications via Expo
        if (eligibleForPush.length > 0) {
            PushService.sendToUsers({
                userIds: eligibleForPush,
                title: options.title,
                body: options.body || options.title,
                data: {
                    type: options.type,
                    entityType: options.entityType,
                    entityId: options.entityId,
                    url: options.entityType === 'leave'
                        ? 'cmk://leaves'
                        : options.entityType === 'attendance'
                            ? 'cmk://attendance'
                            : 'cmk://notifications',
                    ...options.data,
                },
                channelId: options.channelId || CHANNELS.leave,
                sound: 'default',
                priority: 'high',
            }).catch((err) => {
                console.warn('[NotificationService] Push delivery dispatch failed:', err.message);
            });
        }
        return createdNotifications;
    }
    // ==================== Leave Event Notifications ====================
    /**
     * Leave applied: notify the approver(s) (department head / manager / HR).
     */
    static async notifyLeaveApplied(companyId, leave) {
        try {
            const applicantEmp = await prisma.employee.findUnique({
                where: { id: leave.employeeId },
                include: { user: true },
            });
            if (!applicantEmp)
                return;
            const applicantName = applicantEmp.user?.name || 'An employee';
            const firstName = firstNameOf(applicantName);
            // Resolve approvers
            const approverUserIds = new Set();
            // 1. Direct reporting manager
            if (applicantEmp.reportingManagerId) {
                const mgr = await prisma.employee.findUnique({
                    where: { id: applicantEmp.reportingManagerId },
                    select: { userId: true },
                });
                if (mgr?.userId)
                    approverUserIds.add(mgr.userId);
            }
            else if (applicantEmp.reportingManagerName) {
                const mgrUser = await prisma.user.findFirst({
                    where: {
                        companyId,
                        name: { contains: applicantEmp.reportingManagerName.trim() },
                    },
                    select: { id: true },
                });
                if (mgrUser?.id)
                    approverUserIds.add(mgrUser.id);
            }
            // 2. HR Managers & Super Admins (stage 2 & global approvers)
            const hrAdmins = await prisma.user.findMany({
                where: {
                    companyId,
                    role: { name: { in: ['hr_manager', 'super_admin'] } },
                    status: 'active',
                },
                select: { id: true },
            });
            hrAdmins.forEach((u) => approverUserIds.add(u.id));
            // Don't notify the applicant themselves
            if (applicantEmp.userId) {
                approverUserIds.delete(applicantEmp.userId);
            }
            const approverIdsArray = Array.from(approverUserIds);
            if (approverIdsArray.length === 0)
                return;
            const startDateStr = leave.startDate ? new Date(leave.startDate).toLocaleDateString('en-GB') : '';
            const endDateStr = leave.endDate ? new Date(leave.endDate).toLocaleDateString('en-GB') : '';
            const leaveTypeFormatted = (leave.type || 'Leave').toUpperCase();
            const title = LEAVE_TEMPLATES.appliedTitle;
            const body = interpolate(LEAVE_TEMPLATES.appliedBody, {
                firstName,
                days: leave.days || 1,
                type: leaveTypeFormatted,
                startDate: startDateStr,
                endDate: endDateStr,
            });
            await this.createForUsers(companyId, approverIdsArray, {
                type: 'leave_applied',
                title,
                body,
                entityType: 'leave',
                entityId: leave.id,
                actorName: applicantName,
                channelId: CHANNELS.leave,
                data: {
                    leaveId: leave.id,
                    employeeId: leave.employeeId,
                    days: leave.days,
                    type: leave.type,
                },
            });
        }
        catch (err) {
            console.warn('[NotificationService] notifyLeaveApplied error:', err.message);
        }
    }
    /**
     * Notify substitute colleague that an employee has requested coverage.
     * NOTE: Never includes leave reason text.
     */
    static async notifySubstituteRequested(companyId, leave, applicantName, substituteUserId) {
        try {
            if (!substituteUserId)
                return;
            const startDateStr = leave.startDate ? new Date(leave.startDate).toLocaleDateString('en-GB') : '';
            const endDateStr = leave.endDate ? new Date(leave.endDate).toLocaleDateString('en-GB') : '';
            const title = LEAVE_TEMPLATES.substituteRequestedTitle;
            const body = interpolate(LEAVE_TEMPLATES.substituteRequestedBody, {
                applicantName,
                startDate: startDateStr,
                endDate: endDateStr,
                days: leave.days || 1,
            });
            await this.createForUsers(companyId, [substituteUserId], {
                type: 'leave_substitute_requested',
                title,
                body,
                entityType: 'leave',
                entityId: leave.id,
                actorName: applicantName,
                channelId: CHANNELS.leave,
                data: {
                    leaveId: leave.id,
                    employeeId: leave.employeeId,
                    days: leave.days,
                    type: leave.type,
                    role: 'substitute',
                },
            });
        }
        catch (err) {
            console.warn('[NotificationService] notifySubstituteRequested error:', err.message);
        }
    }
    /**
     * Reminder to pending substitute after 24h.
     */
    static async notifySubstituteReminder(companyId, leave, applicantName, substituteUserId) {
        try {
            if (!substituteUserId)
                return;
            const startDateStr = leave.startDate ? new Date(leave.startDate).toLocaleDateString('en-GB') : '';
            const endDateStr = leave.endDate ? new Date(leave.endDate).toLocaleDateString('en-GB') : '';
            const title = LEAVE_TEMPLATES.substituteReminderTitle;
            const body = interpolate(LEAVE_TEMPLATES.substituteReminderBody, {
                applicantName,
                startDate: startDateStr,
                endDate: endDateStr,
            });
            await this.createForUsers(companyId, [substituteUserId], {
                type: 'leave_substitute_reminder',
                title,
                body,
                entityType: 'leave',
                entityId: leave.id,
                actorName: applicantName,
                channelId: CHANNELS.leave,
                data: {
                    leaveId: leave.id,
                    employeeId: leave.employeeId,
                    role: 'substitute',
                },
            });
        }
        catch (err) {
            console.warn('[NotificationService] notifySubstituteReminder error:', err.message);
        }
    }
    /**
     * Notify old substitute that coverage was reassigned.
     */
    static async notifySubstituteReassigned(companyId, leave, applicantName, oldSubstituteUserId) {
        try {
            if (!oldSubstituteUserId)
                return;
            const startDateStr = leave.startDate ? new Date(leave.startDate).toLocaleDateString('en-GB') : '';
            const endDateStr = leave.endDate ? new Date(leave.endDate).toLocaleDateString('en-GB') : '';
            const title = LEAVE_TEMPLATES.substituteReassignedTitle;
            const body = interpolate(LEAVE_TEMPLATES.substituteReassignedBody, {
                applicantName,
                startDate: startDateStr,
                endDate: endDateStr,
            });
            await this.createForUsers(companyId, [oldSubstituteUserId], {
                type: 'leave_substitute_reassigned',
                title,
                body,
                entityType: 'leave',
                entityId: leave.id,
                actorName: applicantName,
                channelId: CHANNELS.leave,
                data: {
                    leaveId: leave.id,
                    employeeId: leave.employeeId,
                    role: 'substitute',
                },
            });
        }
        catch (err) {
            console.warn('[NotificationService] notifySubstituteReassigned error:', err.message);
        }
    }
    /**
     * Leave approved, forwarded to HR, rejected, declined, or cancelled: notify relevant parties
     */
    static async notifyLeaveStatusChange(companyId, leave, newStatus, approverName = 'Management', rejectionReason) {
        try {
            const applicantEmp = await prisma.employee.findUnique({
                where: { id: leave.employeeId },
                include: { user: true },
            });
            if (!applicantEmp?.userId)
                return;
            const applicantName = applicantEmp.user?.name || 'An employee';
            const firstName = firstNameOf(applicantName);
            const leaveTypeFormatted = (leave.type || 'Leave').toUpperCase();
            const startDateStr = leave.startDate ? new Date(leave.startDate).toLocaleDateString('en-GB') : '';
            const endDateStr = leave.endDate ? new Date(leave.endDate).toLocaleDateString('en-GB') : '';
            let title = LEAVE_TEMPLATES.approvedTitle;
            let body = '';
            if (newStatus === 'substitute_declined') {
                title = LEAVE_TEMPLATES.substituteDeclinedTitle;
                body = interpolate(LEAVE_TEMPLATES.substituteDeclinedBody, {
                    applicantName: firstName,
                    substituteName: approverName,
                    startDate: startDateStr,
                    endDate: endDateStr,
                });
            }
            else if (newStatus === 'pending_manager' && leave.substituteEmployeeId) {
                title = LEAVE_TEMPLATES.substituteApprovedTitle;
                body = interpolate(LEAVE_TEMPLATES.substituteApprovedBody, {
                    applicantName: firstName,
                    substituteName: approverName,
                    startDate: startDateStr,
                    endDate: endDateStr,
                });
            }
            else if (newStatus === 'rejected') {
                title = LEAVE_TEMPLATES.rejectedTitle;
                body = interpolate(LEAVE_TEMPLATES.rejectedBody, {
                    firstName,
                    approverName,
                    reason: rejectionReason || 'Operational constraints',
                });
            }
            else if (newStatus === 'pending_hr') {
                title = LEAVE_TEMPLATES.forwardedTitle;
                body = interpolate(LEAVE_TEMPLATES.forwardedBody, {
                    firstName,
                    approverName,
                });
                // Also notify HR managers that this leave is ready for stage 2 sign-off
                const hrUsers = await prisma.user.findMany({
                    where: {
                        companyId,
                        role: { name: { in: ['hr_manager', 'super_admin'] } },
                        status: 'active',
                    },
                    select: { id: true },
                });
                const hrUserIds = hrUsers.map((h) => h.id).filter((id) => id !== applicantEmp.userId);
                if (hrUserIds.length > 0) {
                    const hrTitle = LEAVE_TEMPLATES.hrPendingTitle;
                    const hrBody = interpolate(LEAVE_TEMPLATES.hrPendingBody, {
                        firstName: applicantEmp.user?.name || 'Employee',
                        type: leaveTypeFormatted,
                        days: leave.days || 1,
                        startDate: startDateStr,
                        endDate: endDateStr,
                    });
                    this.createForUsers(companyId, hrUserIds, {
                        type: 'leave_pending_hr',
                        title: hrTitle,
                        body: hrBody,
                        entityType: 'leave',
                        entityId: leave.id,
                        actorName: approverName,
                        channelId: CHANNELS.leave,
                        data: { leaveId: leave.id, employeeId: leave.employeeId },
                    }).catch(() => { });
                }
            }
            else if (newStatus === 'approved') {
                title = LEAVE_TEMPLATES.approvedTitle;
                body = interpolate(LEAVE_TEMPLATES.approvedBody, {
                    firstName,
                    approverName,
                    type: leaveTypeFormatted,
                    days: leave.days || 1,
                });
            }
            else if (newStatus === 'cancelled') {
                title = LEAVE_TEMPLATES.cancelledTitle;
                body = interpolate(LEAVE_TEMPLATES.cancelledBody, {
                    firstName: applicantEmp.user?.name || 'Employee',
                    startDate: startDateStr,
                    endDate: endDateStr,
                });
            }
            // If finalized (approved, rejected, cancelled), mark any pending notifications for this leave as read
            if (['approved', 'rejected', 'cancelled'].includes(newStatus)) {
                this.markEntityResolved(companyId, 'leave', leave.id).catch(() => { });
            }
            // Notify the applicant
            await this.createForUsers(companyId, [applicantEmp.userId], {
                type: `leave_${newStatus}`,
                title,
                body,
                entityType: 'leave',
                entityId: leave.id,
                actorName: approverName,
                channelId: CHANNELS.leave,
                data: {
                    leaveId: leave.id,
                    status: newStatus,
                    rejectionReason,
                },
            });
            // Also notify substitute if one was involved (never send reason)
            if (leave.substituteEmployeeId) {
                const substituteEmp = await prisma.employee.findUnique({
                    where: { id: leave.substituteEmployeeId },
                    include: { user: true },
                });
                if (substituteEmp?.userId && substituteEmp.userId !== applicantEmp.userId) {
                    if (newStatus === 'approved') {
                        const subTitle = LEAVE_TEMPLATES.coverageConfirmedTitle;
                        const subBody = interpolate(LEAVE_TEMPLATES.coverageConfirmedBody, {
                            applicantName,
                            startDate: startDateStr,
                            endDate: endDateStr,
                        });
                        this.createForUsers(companyId, [substituteEmp.userId], {
                            type: 'leave_coverage_confirmed',
                            title: subTitle,
                            body: subBody,
                            entityType: 'leave',
                            entityId: leave.id,
                            actorName: approverName,
                            channelId: CHANNELS.leave,
                            data: { leaveId: leave.id, status: 'approved', role: 'substitute' },
                        }).catch(() => { });
                    }
                    else if (newStatus === 'rejected' || newStatus === 'cancelled') {
                        const subTitle = LEAVE_TEMPLATES.coverageCancelledTitle;
                        const subBody = interpolate(LEAVE_TEMPLATES.coverageCancelledBody, {
                            applicantName,
                            startDate: startDateStr,
                            endDate: endDateStr,
                        });
                        this.createForUsers(companyId, [substituteEmp.userId], {
                            type: 'leave_coverage_cancelled',
                            title: subTitle,
                            body: subBody,
                            entityType: 'leave',
                            entityId: leave.id,
                            actorName: approverName,
                            channelId: CHANNELS.leave,
                            data: { leaveId: leave.id, status: newStatus, role: 'substitute' },
                        }).catch(() => { });
                    }
                }
            }
        }
        catch (err) {
            console.warn('[NotificationService] notifyLeaveStatusChange error:', err.message);
        }
    }
    // ==================== Attendance Event Notifications ====================
    /**
     * Punch in / punch out: notify the employee with confirmation, and notify HR/Admin if setting enables it.
     */
    static async notifyPunch(companyId, attendanceRecord, type, timeStr, shiftName = 'General Shift') {
        try {
            const emp = await prisma.employee.findUnique({
                where: { id: attendanceRecord.employeeId },
                include: { user: true, company: true },
            });
            if (!emp?.userId)
                return;
            const firstName = firstNameOf(emp.user?.name);
            const isPunchIn = type === 'in';
            // 1. Employee Confirmation Notification
            const empTitle = isPunchIn ? PUNCH_TEMPLATES.inTitle : PUNCH_TEMPLATES.outTitle;
            const empBodyTemplate = isPunchIn ? PUNCH_TEMPLATES.inBody : PUNCH_TEMPLATES.outBody;
            const empBody = interpolate(empBodyTemplate, {
                firstName,
                time: timeStr,
                shift: shiftName,
            });
            await this.createForUsers(companyId, [emp.userId], {
                type: isPunchIn ? 'punch_in' : 'punch_out',
                title: empTitle,
                body: empBody,
                entityType: 'attendance',
                entityId: attendanceRecord.id,
                channelId: CHANNELS.attendance,
                data: {
                    attendanceId: attendanceRecord.id,
                    punchType: type,
                    time: timeStr,
                    shift: shiftName,
                },
            });
            // 2. HR / Admin Copy (Only if company setting notifyHrOnPunch is enabled, default OFF)
            if (emp.company?.notifyHrOnPunch) {
                const hrAdmins = await prisma.user.findMany({
                    where: {
                        companyId,
                        role: { name: { in: ['hr_manager', 'super_admin'] } },
                        status: 'active',
                    },
                    select: { id: true },
                });
                const hrUserIds = hrAdmins.map((u) => u.id).filter((uid) => uid !== emp.userId);
                if (hrUserIds.length > 0) {
                    const hrTitle = isPunchIn ? PUNCH_TEMPLATES.hrInTitle : PUNCH_TEMPLATES.hrOutTitle;
                    const template = emp.company.hrPunchNotificationCopy || PUNCH_TEMPLATES.hrDefaultCopy;
                    const hrBody = interpolate(template, {
                        firstName: emp.user?.name || 'Employee',
                        direction: isPunchIn ? 'IN' : 'OUT',
                        time: timeStr,
                        shift: shiftName,
                    });
                    await this.createForUsers(companyId, hrUserIds, {
                        type: isPunchIn ? 'team_punch_in' : 'team_punch_out',
                        title: hrTitle,
                        body: hrBody,
                        entityType: 'attendance',
                        entityId: attendanceRecord.id,
                        actorName: emp.user?.name,
                        channelId: CHANNELS.attendance,
                        data: {
                            employeeId: emp.id,
                            employeeName: emp.user?.name,
                            attendanceId: attendanceRecord.id,
                            punchType: type,
                        },
                    });
                }
            }
        }
        catch (err) {
            console.warn('[NotificationService] notifyPunch error:', err.message);
        }
    }
    // ==================== Query & Status Management ====================
    /**
     * Mark all notifications for an entity as resolved/read when an approval/rejection occurs
     */
    static async markEntityResolved(companyId, entityType, entityId, specificUserId) {
        try {
            const where = {
                companyId,
                entityType,
                entityId,
                isRead: false,
            };
            if (specificUserId) {
                where.userId = specificUserId;
            }
            await prisma.notification.updateMany({
                where,
                data: {
                    isRead: true,
                    readAt: new Date(),
                },
            });
        }
        catch (err) {
            console.warn('[NotificationService] markEntityResolved error:', err?.message);
        }
    }
    /**
     * Fetch live pending HR approvals (punch regularization, expenses, shift permissions, leave requests)
     * so they appear directly in notifications and remain until HR resolves them.
     */
    static async getPendingApprovalsForHR(companyId) {
        try {
            const [pendingRegularizations, pendingExpenses, pendingPermissions, pendingLeaves] = await Promise.all([
                prisma.attendance.findMany({
                    where: { companyId, regularizationStatus: 'pending' },
                    include: { employee: { include: { user: true } } },
                    orderBy: { date: 'desc' },
                    take: 30,
                }).catch(() => []),
                prisma.expenseClaim.findMany({
                    where: { companyId, status: 'pending' },
                    include: { employee: { include: { user: true } } },
                    orderBy: { createdAt: 'desc' },
                    take: 30,
                }).catch(() => []),
                prisma.attendancePermission.findMany({
                    where: { companyId, status: { in: ['pending', 'pending_manager', 'pending_hr'] } },
                    include: { employee: { include: { user: true } } },
                    orderBy: { date: 'desc' },
                    take: 30,
                }).catch(() => []),
                prisma.leaveRequest.findMany({
                    where: { companyId, status: { in: ['pending', 'pending_hr'] } },
                    include: { employee: { include: { user: true } } },
                    orderBy: { startDate: 'desc' },
                    take: 30,
                }).catch(() => []),
            ]);
            const approvalNotifs = [];
            for (const reg of pendingRegularizations) {
                const dStr = reg.date ? new Date(reg.date).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : '';
                const meta = {
                    category: 'punch_regularization',
                    approvalId: reg.id,
                    employeeId: reg.employeeId,
                    employeeName: reg.employee?.user?.name,
                    employeeCode: reg.employee?.employeeCode,
                    date: dStr,
                    punchIn: reg.punchIn,
                    punchOut: reg.punchOut,
                    reason: reg.regularizationReason,
                    route: '/tasks',
                    tab: 'approvals',
                    subCategory: 'punch',
                };
                approvalNotifs.push({
                    id: `pending-reg-${reg.id}`,
                    companyId,
                    userId: 'hr',
                    type: 'pending_approval_punch',
                    title: 'Punch Regularization Pending',
                    body: `${reg.employee?.user?.name || reg.employee?.employeeCode || 'Employee'} requested punch fix for ${dStr} (${reg.punchIn || '--'} - ${reg.punchOut || '--'})`,
                    entityType: 'attendance',
                    entityId: reg.id,
                    isRead: false,
                    createdAt: reg.updatedAt || reg.createdAt,
                    metadata: meta,
                    data: meta,
                });
            }
            for (const exp of pendingExpenses) {
                const meta = {
                    category: 'expense_claim',
                    approvalId: exp.id,
                    employeeId: exp.employeeId,
                    employeeName: exp.employee?.user?.name,
                    employeeCode: exp.employee?.employeeCode,
                    amount: exp.amount,
                    expenseCategory: exp.category,
                    date: exp.date,
                    proofUrl: exp.receiptUrl || exp.proofUrl,
                    route: '/tasks',
                    tab: 'approvals',
                    subCategory: 'expenses',
                };
                approvalNotifs.push({
                    id: `pending-exp-${exp.id}`,
                    companyId,
                    userId: 'hr',
                    type: 'pending_approval_expense',
                    title: 'Expense Claim Pending',
                    body: `${exp.employee?.user?.name || exp.employee?.employeeCode || 'Employee'} submitted expense claim of ₹${exp.amount} for ${exp.category}`,
                    entityType: 'expense',
                    entityId: exp.id,
                    isRead: false,
                    createdAt: exp.createdAt,
                    metadata: meta,
                    data: meta,
                });
            }
            for (const perm of pendingPermissions) {
                const dStr = perm.date ? new Date(perm.date).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : '';
                const meta = {
                    category: 'shift_permission',
                    approvalId: perm.id,
                    permissionId: perm.id,
                    employeeId: perm.employeeId,
                    employeeName: perm.employee?.user?.name,
                    employeeCode: perm.employee?.employeeCode,
                    permissionType: perm.type,
                    date: dStr,
                    reason: perm.reason,
                    durationMinutes: perm.durationMinutes,
                    route: '/tasks',
                    tab: 'approvals',
                    subCategory: 'permissions',
                };
                approvalNotifs.push({
                    id: `pending-perm-${perm.id}`,
                    companyId,
                    userId: 'hr',
                    type: 'pending_approval_permission',
                    title: 'Shift Permission Pending',
                    body: `${perm.employee?.user?.name || perm.employee?.employeeCode || 'Employee'} requested ${perm.type === 'early_going' ? 'Early Going (-1h)' : 'Late Coming (+1h)'} on ${dStr}`,
                    entityType: 'permission',
                    entityId: perm.id,
                    isRead: false,
                    createdAt: perm.createdAt,
                    metadata: meta,
                    data: meta,
                });
            }
            for (const leave of pendingLeaves) {
                const applicantName = leave.employee?.user?.name || leave.employee?.employeeCode || 'Employee';
                const sStr = leave.startDate ? new Date(leave.startDate).toLocaleDateString('en-GB') : '';
                const eStr = leave.endDate ? new Date(leave.endDate).toLocaleDateString('en-GB') : '';
                const meta = {
                    category: 'leave_request',
                    approvalId: leave.id,
                    leaveId: leave.id,
                    employeeId: leave.employeeId,
                    employeeName: applicantName,
                    employeeCode: leave.employee?.employeeCode,
                    leaveType: leave.type,
                    startDate: sStr,
                    endDate: eStr,
                    days: leave.days,
                    reason: leave.reason,
                    route: '/leaves',
                    tab: 'approvals',
                    subCategory: 'leaves',
                };
                approvalNotifs.push({
                    id: `pending-leave-${leave.id}`,
                    companyId,
                    userId: 'hr',
                    type: 'pending_approval_leave',
                    title: 'Leave Request Pending',
                    body: `${applicantName} requested ${leave.days || 1} day(s) ${leave.type?.toUpperCase()} from ${sStr} to ${eStr}`,
                    entityType: 'leave',
                    entityId: leave.id,
                    isRead: false,
                    createdAt: leave.createdAt,
                    metadata: meta,
                    data: meta,
                });
            }
            return approvalNotifs;
        }
        catch (err) {
            console.warn('[NotificationService] getPendingApprovalsForHR error:', err?.message);
            return [];
        }
    }
    static async getPendingApprovalsForManager(companyId, userId) {
        try {
            const user = await prisma.user.findUnique({
                where: { id: userId },
                include: { employee: true },
            });
            if (!user)
                return [];
            const callerEmpId = user.employee?.id;
            const callerCode = user.employee?.employeeCode;
            const callerName = user.name;
            const orConditions = [];
            if (callerEmpId) {
                const cleanEmpId = callerEmpId.replace(/^emp-cmk-|^emp-/, '');
                orConditions.push({ reportingManagerId: callerEmpId });
                orConditions.push({ reportingManagerId: cleanEmpId });
                orConditions.push({ reportingManagerId: `emp-cmk-${cleanEmpId}` });
                orConditions.push({ reportingManagerId: `emp-${cleanEmpId}` });
            }
            if (callerCode) {
                orConditions.push({ reportingManagerId: callerCode });
            }
            if (callerName) {
                orConditions.push({ reportingManagerName: callerName });
                orConditions.push({ reportingManagerName: { contains: callerName } });
            }
            if (orConditions.length === 0)
                return [];
            const directReports = await prisma.employee.findMany({
                where: {
                    companyId,
                    status: { notIn: ['terminated', 'resigned'] },
                    OR: orConditions,
                },
                select: { id: true },
            });
            const teamIds = directReports.map((d) => d.id);
            if (teamIds.length === 0)
                return [];
            const [pendingLeaves, pendingPermissions] = await Promise.all([
                prisma.leaveRequest.findMany({
                    where: {
                        companyId,
                        employeeId: { in: teamIds },
                        status: { in: ['pending', 'pending_manager'] },
                    },
                    include: { employee: { include: { user: true } } },
                    orderBy: { startDate: 'desc' },
                    take: 30,
                }),
                prisma.attendancePermission.findMany({
                    where: {
                        companyId,
                        employeeId: { in: teamIds },
                        status: { in: ['pending', 'pending_manager'] },
                    },
                    include: { employee: { include: { user: true } } },
                    orderBy: { date: 'desc' },
                    take: 30,
                }),
            ]);
            const approvalNotifs = [];
            for (const leave of pendingLeaves) {
                const applicantName = leave.employee?.user?.name || leave.employee?.employeeCode || 'Employee';
                const sStr = leave.startDate ? new Date(leave.startDate).toLocaleDateString('en-GB') : '';
                const eStr = leave.endDate ? new Date(leave.endDate).toLocaleDateString('en-GB') : '';
                approvalNotifs.push({
                    id: `pending-leave-${leave.id}`,
                    companyId,
                    userId,
                    type: 'pending_approval_leave',
                    title: 'Team Leave Request Pending',
                    body: `${applicantName} requested ${leave.days || 1} day(s) ${leave.type?.toUpperCase()} from ${sStr} to ${eStr}`,
                    entityType: 'leave',
                    entityId: leave.id,
                    isRead: false,
                    createdAt: leave.createdAt,
                    metadata: {
                        category: 'leave_request',
                        approvalId: leave.id,
                        leaveId: leave.id,
                        employeeId: leave.employeeId,
                        employeeName: applicantName,
                        employeeCode: leave.employee?.employeeCode,
                        leaveType: leave.type,
                        startDate: sStr,
                        endDate: eStr,
                        days: leave.days,
                        reason: leave.reason,
                        route: '/leaves',
                        tab: 'approvals',
                    },
                });
            }
            for (const perm of pendingPermissions) {
                const dStr = perm.date ? new Date(perm.date).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : '';
                approvalNotifs.push({
                    id: `pending-perm-${perm.id}`,
                    companyId,
                    userId,
                    type: 'pending_approval_permission',
                    title: 'Shift Permission Pending',
                    body: `${perm.employee?.user?.name || perm.employee?.employeeCode || 'Employee'} requested ${perm.type === 'early_going' ? 'Early Going (-1h)' : 'Late Coming (+1h)'} on ${dStr}`,
                    entityType: 'permission',
                    entityId: perm.id,
                    isRead: false,
                    createdAt: perm.createdAt,
                    metadata: {
                        category: 'shift_permission',
                        approvalId: perm.id,
                        permissionId: perm.id,
                        employeeId: perm.employeeId,
                        employeeName: perm.employee?.user?.name,
                        employeeCode: perm.employee?.employeeCode,
                        date: dStr,
                        expectedTime: perm.expectedTime,
                        durationMinutes: perm.durationMinutes,
                        reason: perm.reason,
                        route: '/overview',
                        tab: 'approvals',
                        subCategory: 'permission',
                    },
                });
            }
            return approvalNotifs;
        }
        catch (err) {
            console.warn('[NotificationService] getPendingApprovalsForManager error:', err?.message);
            return [];
        }
    }
    /**
     * Notify manager/approvers when shift permission (Late Coming / Early Going) is requested
     */
    static async notifyPermissionApplied(companyId, permission, applicantName, approverUserIds) {
        try {
            if (!approverUserIds || approverUserIds.length === 0)
                return;
            const typeLabel = permission.type === 'late_coming' ? 'Late Coming (+1h)' : 'Early Going (-1h)';
            const dStr = permission.date ? new Date(permission.date).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : '';
            const title = `${typeLabel} Permission Request`;
            const body = `${applicantName} requested ${typeLabel} for ${dStr}. Reason: ${permission.reason}`;
            await this.createForUsers(companyId, approverUserIds, {
                type: 'pending_approval_permission',
                title,
                body,
                entityType: 'permission',
                entityId: permission.id,
                actorName: applicantName,
                channelId: CHANNELS.attendance,
                data: {
                    category: 'shift_permission',
                    approvalId: permission.id,
                    permissionId: permission.id,
                    employeeId: permission.employeeId,
                    type: permission.type,
                    expectedTime: permission.expectedTime,
                    durationMinutes: permission.durationMinutes,
                },
            });
        }
        catch (err) {
            console.warn('[NotificationService] notifyPermissionApplied error:', err.message);
        }
    }
    static async getForUser(companyId, userId, opts = {}) {
        const todayIst = getIstToday();
        const shouldIncludeCelebrations = !opts.type || opts.type.startsWith('celebration');
        if (shouldIncludeCelebrations && (opts.page ?? 1) === 1) {
            await NotificationService.ensureTodayCelebrationsForCompany(companyId).catch(() => { });
        }
        const isElevated = ['hr_manager', 'super_admin', 'admin'].includes(opts.role || '');
        let pendingApprovals = [];
        if (isElevated && (!opts.type || opts.type.startsWith('pending_approval'))) {
            pendingApprovals = await NotificationService.getPendingApprovalsForHR(companyId);
        }
        else if (!opts.type || opts.type.startsWith('pending_approval')) {
            pendingApprovals = await NotificationService.getPendingApprovalsForManager(companyId, userId);
        }
        const where = { companyId, userId };
        if (opts.unreadOnly)
            where.isRead = false;
        if (opts.type)
            where.type = opts.type;
        const limit = opts.limit ?? 30;
        const page = Math.max(1, opts.page ?? 1);
        const skip = (page - 1) * limit;
        const [notifications, total, todayCelebrations] = await Promise.all([
            prisma.notification.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                take: limit,
                skip,
            }),
            prisma.notification.count({ where }),
            shouldIncludeCelebrations && page === 1
                ? prisma.notification.findMany({
                    where: {
                        companyId,
                        userId,
                        entityType: 'celebration',
                        entityId: { endsWith: `-${todayIst.dateStr}` },
                        ...(opts.unreadOnly ? { isRead: false } : {}),
                    },
                    orderBy: { createdAt: 'desc' },
                })
                : Promise.resolve([]),
        ]);
        // Build set of entity IDs already present in live pendingApprovals and today's pinned celebrations
        const pendingEntityIds = new Set(pendingApprovals.map((p) => p.entityId).filter(Boolean));
        const pinnedCelebrationIds = new Set(todayCelebrations.map((c) => c.id));
        // Deduplicate and filter out stale/already-resolved approval alerts
        const filteredNotifications = [];
        const staleApprovalNotifIds = [];
        for (const notif of notifications) {
            // Skip duplicate DB row when already pinned for today's celebrations on page 1
            if (pinnedCelebrationIds.has(notif.id)) {
                continue;
            }
            // 1. Skip duplicate DB notification if already displayed in live pendingApprovals
            if (notif.entityId && pendingEntityIds.has(notif.entityId)) {
                continue;
            }
            // 2. If it is an approval notification ('pending_approval_' or 'leave_applied' / 'leave_pending_hr')
            // but its entityId is not in pendingApprovals, the request has already been finalized or resolved.
            // Auto-mark it as read in DB so it doesn't linger in unread queue.
            const isApprovalType = notif.type?.startsWith('pending_approval_') ||
                notif.type === 'leave_applied' ||
                notif.type === 'leave_pending_hr';
            if (isApprovalType && notif.entityId && !pendingEntityIds.has(notif.entityId)) {
                staleApprovalNotifIds.push(notif.id);
                if (opts.unreadOnly)
                    continue;
                filteredNotifications.push({ ...notif, isRead: true });
                continue;
            }
            filteredNotifications.push(notif);
        }
        if (staleApprovalNotifIds.length > 0) {
            prisma.notification.updateMany({
                where: { id: { in: staleApprovalNotifIds } },
                data: { isRead: true, readAt: new Date() },
            }).catch(() => { });
        }
        // On the first page, prepend live pending approval alerts and today's whole-day celebration alerts
        const combinedNotifications = page === 1
            ? [...pendingApprovals, ...todayCelebrations, ...filteredNotifications]
            : filteredNotifications;
        const grandTotal = total + pendingApprovals.length;
        return {
            notifications: combinedNotifications,
            total: grandTotal,
            page,
            limit,
            totalPages: Math.ceil(grandTotal / limit),
        };
    }
    static async getUnreadCount(companyId, userId, role) {
        NotificationService.ensureTodayCelebrationsForCompany(companyId).catch(() => { });
        const isElevated = ['hr_manager', 'super_admin', 'admin'].includes(role || '');
        let pendingCount = 0;
        let pendingApprovals = [];
        if (isElevated) {
            pendingApprovals = await NotificationService.getPendingApprovalsForHR(companyId);
        }
        else {
            pendingApprovals = await NotificationService.getPendingApprovalsForManager(companyId, userId);
        }
        pendingCount = pendingApprovals.length;
        const pendingEntityIds = pendingApprovals.map((p) => p.entityId).filter(Boolean);
        const whereNot = [];
        if (pendingEntityIds.length > 0) {
            whereNot.push({ entityId: { in: pendingEntityIds } });
            whereNot.push({ type: { startsWith: 'pending_approval_' }, entityId: { notIn: pendingEntityIds } });
        }
        else {
            whereNot.push({ type: { startsWith: 'pending_approval_' } });
        }
        const dbCount = await prisma.notification.count({
            where: {
                companyId,
                userId,
                isRead: false,
                ...(whereNot.length > 0 ? { NOT: whereNot } : {}),
            },
        });
        return dbCount + pendingCount;
    }
    static async markRead(companyId, userId, id) {
        const now = new Date();
        if (id.startsWith('pending-')) {
            const entityId = id.replace(/^pending-(reg|exp|perm|leave)-/, '');
            await prisma.notification.updateMany({
                where: { companyId, entityId, isRead: false },
                data: { isRead: true, readAt: now },
            });
            return { id, isRead: true, readAt: now };
        }
        await prisma.notification.updateMany({
            where: { id, companyId, userId },
            data: { isRead: true, readAt: now },
        });
        return { id, isRead: true, readAt: now };
    }
    static async markAllRead(companyId, userId) {
        const now = new Date();
        await prisma.notification.updateMany({
            where: { companyId, userId, isRead: false },
            data: { isRead: true, readAt: now },
        });
        return { success: true, readAt: now };
    }
    static async deleteNotification(companyId, userId, id) {
        if (id.startsWith('pending-')) {
            const entityId = id.replace(/^pending-(reg|exp|perm|leave)-/, '');
            await prisma.notification.deleteMany({
                where: { companyId, entityId },
            });
            return { id, deleted: true };
        }
        await prisma.notification.deleteMany({
            where: { id, companyId, userId },
        });
        return { id, deleted: true };
    }
    /**
     * Send notification to employee when new payslip is generated
     */
    static async notifyPayslipGenerated(employeeId, month, year, netSalary) {
        try {
            const emp = await prisma.employee.findUnique({
                where: { id: employeeId },
                include: { user: true },
            });
            if (!emp?.user)
                return;
            await this.createForUsers(emp.companyId, [emp.userId], {
                type: 'payslip_generated',
                title: 'Payslip Available 💼',
                body: `Your payslip for ${month} ${year} of ₹${netSalary.toLocaleString('en-IN')} has been generated.`,
                entityType: 'payslip',
                entityId: `${month}-${year}`,
                channelId: CHANNELS.leave,
                data: { month, year, employeeId },
            });
        }
        catch (err) {
            console.warn('[NotificationService] notifyPayslipGenerated error:', err.message);
        }
    }
    /**
     * Scan for tasks due within 24h and create task_due_soon notifications
     */
    static async runDeadlineReminders() {
        const now = new Date();
        const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
        const dedupeSince = new Date(now.getTime() - 20 * 60 * 60 * 1000);
        const tasks = await prisma.task.findMany({
            where: {
                isDeleted: false,
                status: { notIn: ['completed', 'closed'] },
                deadline: { gte: now, lte: in24h },
            },
            include: { assignees: { select: { employeeId: true } } },
        });
        let notified = 0;
        for (const task of tasks) {
            const existing = await prisma.notification.findFirst({
                where: {
                    entityId: task.id,
                    type: 'task_due_soon',
                    createdAt: { gte: dedupeSince },
                },
                select: { id: true },
            });
            if (existing)
                continue;
            const employeeIds = new Set();
            if (task.assignedToId)
                employeeIds.add(task.assignedToId);
            (task.assignees || []).forEach((a) => employeeIds.add(a.employeeId));
            const employees = employeeIds.size
                ? await prisma.employee.findMany({
                    where: { id: { in: Array.from(employeeIds) } },
                    select: { userId: true },
                })
                : [];
            const userIds = employees.map((e) => e.userId);
            if (task.createdById)
                userIds.push(task.createdById);
            const dueStr = task.deadline ? new Date(task.deadline).toLocaleDateString('en-GB') : 'soon';
            await this.createForUsers(task.companyId, userIds, {
                type: 'task_due_soon',
                title: 'Task due within 24 hours ⏰',
                body: `"${task.title}" is due ${dueStr}.`,
                entityType: 'task',
                entityId: task.id,
                channelId: CHANNELS.leave,
            });
            notified += 1;
        }
        return notified;
    }
    /**
     * Clears the in-process cooldown for a company so mid-day profile date updates
     * (birthday, joining date, marriage anniversary) dispatch immediately.
     */
    static invalidateCelebrationCache(companyId) {
        if (!companyId) {
            lastCelebrationEnsureAt.clear();
            return;
        }
        const todayIst = getIstToday();
        lastCelebrationEnsureAt.delete(`${companyId}:${todayIst.dateStr}`);
    }
    /**
     * Ensures today's celebrations (Birthdays, Work Anniversaries, Marriage Anniversaries)
     * have been dispatched to all active company users, using a short cooldown + in-flight dedupe.
     */
    static async ensureTodayCelebrationsForCompany(companyId, force = false) {
        if (!companyId)
            return 0;
        const todayIst = getIstToday();
        const key = `${companyId}:${todayIst.dateStr}`;
        const lastRun = lastCelebrationEnsureAt.get(key) || 0;
        if (!force && Date.now() - lastRun < CELEBRATION_ENSURE_COOLDOWN_MS) {
            return 0;
        }
        const existingPromise = inFlightCelebrationRuns.get(key);
        if (existingPromise) {
            return existingPromise;
        }
        const runPromise = (async () => {
            try {
                return await NotificationService.dispatchTodayCelebrationsForCompany(companyId, todayIst);
            }
            finally {
                lastCelebrationEnsureAt.set(key, Date.now());
                inFlightCelebrationRuns.delete(key);
            }
        })();
        inFlightCelebrationRuns.set(key, runPromise);
        return runPromise;
    }
    /**
     * Scan all active companies (or a single company) and dispatch whole-day in-app,
     * real-time WebSocket, and Expo Push notifications for today's Birthdays, Work Anniversaries,
     * and Marriage Anniversaries. Idempotent per (companyId, celebration.entityId).
     */
    static async runDailyCelebrationNotifications(companyIdOverride, force = false) {
        if (companyIdOverride) {
            return NotificationService.ensureTodayCelebrationsForCompany(companyIdOverride, force);
        }
        const companies = await prisma.company.findMany({
            where: { status: 'active' },
            select: { id: true },
        });
        let totalDispatched = 0;
        for (const company of companies) {
            try {
                totalDispatched += await NotificationService.ensureTodayCelebrationsForCompany(company.id, force);
            }
            catch (err) {
                console.warn(`[NotificationService] Celebration dispatch error for ${company.id}:`, err?.message);
            }
        }
        return totalDispatched;
    }
    static async dispatchTodayCelebrationsForCompany(companyId, todayIst = getIstToday()) {
        const [employees, activeUsers] = await Promise.all([
            prisma.employee.findMany({
                where: { companyId, status: 'active' },
                select: {
                    id: true,
                    userId: true,
                    employeeCode: true,
                    department: true,
                    designation: true,
                    branch: true,
                    joiningDate: true,
                    user: {
                        select: { id: true, name: true, status: true },
                    },
                    master: {
                        select: {
                            dateOfBirth: true,
                            maritalStatus: true,
                            marriageDate: true,
                        },
                    },
                },
            }),
            prisma.user.findMany({
                where: { companyId, status: 'active' },
                select: { id: true },
            }),
        ]);
        const todayCelebrations = getTodayCelebrations(employees, todayIst);
        if (todayCelebrations.length === 0 || activeUsers.length === 0) {
            return 0;
        }
        const activeUserIds = activeUsers.map((u) => u.id);
        const activeUserSet = new Set(activeUserIds);
        let dispatchedCount = 0;
        for (const celebration of todayCelebrations) {
            const [alreadyAudited, alreadyNotified] = await Promise.all([
                prisma.auditLog.findFirst({
                    where: {
                        companyId,
                        event: 'celebration.dispatched',
                        targetId: celebration.entityId,
                    },
                    select: { id: true },
                }),
                prisma.notification.findFirst({
                    where: {
                        companyId,
                        entityType: 'celebration',
                        entityId: celebration.entityId,
                    },
                    select: { id: true },
                }),
            ]);
            if (alreadyAudited || alreadyNotified) {
                continue;
            }
            const celebrantUserId = celebration.employeeUserId && activeUserSet.has(celebration.employeeUserId)
                ? celebration.employeeUserId
                : null;
            const colleagueUserIds = celebrantUserId
                ? activeUserIds.filter((uid) => uid !== celebrantUserId)
                : activeUserIds;
            const sharedData = {
                category: 'celebration',
                celebrationType: celebration.kind,
                employeeId: celebration.employeeId,
                employeeCode: celebration.employeeCode,
                employeeName: celebration.employeeName,
                department: celebration.department,
                dateStr: todayIst.dateStr,
                years: celebration.years,
                route: '/upcoming-events',
            };
            if (colleagueUserIds.length > 0) {
                const colleagueCopy = buildCelebrationNotificationCopy(celebration, false);
                await this.createForUsers(companyId, colleagueUserIds, {
                    type: celebration.notifType,
                    title: colleagueCopy.title,
                    body: colleagueCopy.body,
                    entityType: 'celebration',
                    entityId: celebration.entityId,
                    actorName: celebration.employeeName,
                    channelId: CHANNELS.leave,
                    data: sharedData,
                });
            }
            if (celebrantUserId) {
                const selfCopy = buildCelebrationNotificationCopy(celebration, true);
                await this.createForUsers(companyId, [celebrantUserId], {
                    type: celebration.notifType,
                    title: selfCopy.title,
                    body: selfCopy.body,
                    entityType: 'celebration',
                    entityId: celebration.entityId,
                    actorName: celebration.employeeName,
                    channelId: CHANNELS.leave,
                    data: { ...sharedData, isSelf: true },
                });
            }
            await AuditService.record({
                companyId,
                event: 'celebration.dispatched',
                category: 'system',
                action: 'create',
                targetType: 'celebration',
                targetId: celebration.entityId,
                targetName: celebration.employeeName,
                summary: `Dispatched ${celebration.kind} notification for ${celebration.employeeName} (${todayIst.dateStr})`,
                result: 'success',
                source: 'cron',
                payload: sharedData,
            }).catch(() => { });
            dispatchedCount += 1;
        }
        return dispatchedCount;
    }
}
