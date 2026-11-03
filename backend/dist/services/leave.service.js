import { prisma } from '../config/prisma.js';
import { AuditService } from './audit.service.js';
import { assertBalanceInvariant } from '../utils/balanceInvariant.js';
import { validateLeaveRequest, toISODateStr, addDaysStr, isLeaveWithoutPay, } from '../utils/leaveValidator.js';
import { isHolidayForEmployee, getISTDateString } from '../utils/attendanceResolver.js';
import { isWeeklyOffForEmployee } from '../utils/weeklyOff.js';
export class LeaveService {
    /**
     * Get leave balance using stored counters as the single source of truth.
     * Invariant: remaining = allocated - used - pending.
     * Also computes usedThisMonth (limit: 3) and nextCredit info.
     */
    static async getBalances(companyId, employeeId) {
        const employee = await prisma.employee.findFirst({
            where: {
                companyId,
                OR: [{ id: employeeId }, { employeeCode: employeeId }],
            },
            select: {
                id: true,
                userId: true,
                employeeCode: true,
                confirmationStatus: true,
                confirmedAt: true,
                probationEndDate: true,
                branchId: true,
                branch: true,
            },
        });
        const isProbation = employee?.confirmationStatus === 'probation';
        const targetEmpId = employee?.id || employeeId;
        const currentYear = new Date().getFullYear();
        const balance = await prisma.leaveBalance.findFirst({
            where: { companyId, employeeId: targetEmpId, year: currentYear },
            orderBy: { createdAt: 'desc' },
        });
        const allocated = balance?.allocated ?? 0;
        const used = balance?.used ?? 0;
        const pending = balance?.pending ?? 0;
        const remaining = balance?.remaining ?? Math.max(0, allocated - used - pending);
        // Compute used and pending leaves in the current calendar month
        const nowIST = getISTDateString();
        const currentMonthKey = nowIST.substring(0, 7); // 'YYYY-MM'
        // Get next credit date info (1st of next month, +1.5)
        const [yNum, mNum] = currentMonthKey.split('-').map(Number);
        const nextMonthDate = new Date(yNum, mNum, 1);
        const nextMonthAbbr = nextMonthDate.toLocaleString('en-US', { month: 'short' });
        const nextCreditDate = `1 ${nextMonthAbbr}`;
        const nextCreditAmount = isProbation ? 0 : 1.5;
        // Calculate leaves in current calendar month
        const activeLeaves = await prisma.leaveRequest.findMany({
            where: {
                companyId,
                employeeId: targetEmpId,
                status: { in: ['pending_manager', 'pending_hr', 'approved'] },
            },
            select: {
                startDate: true,
                endDate: true,
                days: true,
                session: true,
                status: true,
                type: true,
            },
        });
        const holidays = await prisma.holiday.findMany({ where: { companyId } });
        const isOffDay = (dateStr) => {
            if (isWeeklyOffForEmployee(dateStr, employee))
                return true;
            return holidays.some((h) => toISODateStr(h.date) === dateStr &&
                isHolidayForEmployee(h, employee || { branchId: null, branch: null }));
        };
        let usedThisMonth = 0;
        let pendingThisMonth = 0;
        for (const req of activeLeaves) {
            const isOd = (req.type || '').toLowerCase().includes('outdoor') ||
                (req.type || '').trim().toUpperCase() === 'OD';
            const isLwp = isLeaveWithoutPay(req.type);
            if (isOd || isLwp)
                continue;
            let d = toISODateStr(req.startDate);
            const reqEnd = toISODateStr(req.endDate);
            const dayFactor = req.days === 0.5 || req.session === 'first_half' || req.session === 'second_half' ? 0.5 : 1.0;
            while (d <= reqEnd) {
                if (d.startsWith(currentMonthKey) && !isOffDay(d)) {
                    if (req.status === 'approved') {
                        usedThisMonth += dayFactor;
                    }
                    else {
                        pendingThisMonth += dayFactor;
                    }
                }
                d = addDaysStr(d, 1);
            }
        }
        usedThisMonth = Math.round(usedThisMonth * 10) / 10;
        pendingThisMonth = Math.round(pendingThisMonth * 10) / 10;
        if (isProbation) {
            return [
                {
                    type: 'LEAVE',
                    name: 'Monthly Leave (1.5 Days/Mo)',
                    allocated: 0,
                    accruedYTD: 0,
                    monthlyAccrual: 0,
                    used,
                    pending,
                    remaining: 0,
                    isProbation: true,
                    probationEndDate: employee?.probationEndDate?.toISOString().split('T')[0] || null,
                    usedThisMonth: 0,
                    pendingThisMonth: 0,
                    monthlyLimit: 3,
                    nextCreditDate,
                    nextCreditAmount: 0,
                    rolloverNotice: 'Employees on probation are not eligible for paid leave. Accrual begins upon confirmation.',
                },
            ];
        }
        return [
            {
                type: 'LEAVE',
                name: 'Monthly Leave (1.5 Days/Mo)',
                allocated,
                accruedYTD: allocated,
                monthlyAccrual: 1.5,
                used,
                pending,
                remaining,
                isProbation: false,
                confirmedAt: employee?.confirmedAt?.toISOString().split('T')[0] || null,
                usedThisMonth,
                pendingThisMonth,
                monthlyLimit: 3,
                nextCreditDate,
                nextCreditAmount,
                rolloverNotice: '1.5 days accrued monthly on the 1st. Max 3 days per calendar month.',
            },
        ];
    }
    /**
     * Dry-run validate leave request without persisting anything.
     */
    static async validateLeave(companyId, employeeId, payload) {
        const employee = await prisma.employee.findFirst({
            where: {
                companyId,
                OR: [{ id: employeeId }, { employeeCode: employeeId }],
            },
            select: {
                id: true,
                userId: true,
                employeeCode: true,
                confirmationStatus: true,
                probationEndDate: true,
                confirmedAt: true,
                branchId: true,
                branch: true,
            },
        });
        if (!employee) {
            throw new Error('EMPLOYEE_NOT_FOUND: Employee record not found');
        }
        const currentYear = new Date().getFullYear();
        const balance = await prisma.leaveBalance.findFirst({
            where: { companyId, employeeId: employee.id, year: currentYear },
            orderBy: { createdAt: 'desc' },
        });
        const holidays = await prisma.holiday.findMany({ where: { companyId } });
        const existingLeaves = await prisma.leaveRequest.findMany({
            where: {
                companyId,
                employeeId: employee.id,
                status: { in: ['pending_manager', 'pending_hr', 'approved'] },
            },
        });
        return validateLeaveRequest({
            companyId,
            employee,
            type: payload.type,
            startDate: payload.startDate,
            endDate: payload.endDate,
            session: payload.session,
            reason: payload.reason,
            existingLeaves,
            holidays,
            balance: balance
                ? {
                    allocated: balance.allocated,
                    used: balance.used,
                    pending: balance.pending,
                    remaining: balance.remaining,
                }
                : null,
            sandwichPolicy: process.env.SANDWICH_POLICY || 'block',
        });
    }
    static async getRequests(companyId, employeeIds, filters) {
        const where = { companyId };
        if (employeeIds !== undefined) {
            where.employeeId = { in: employeeIds };
        }
        if (filters?.status && filters.status !== 'all') {
            where.status = filters.status;
        }
        if (filters?.startDate || filters?.endDate) {
            where.startDate = {};
            if (filters.startDate)
                where.startDate.gte = new Date(filters.startDate);
            if (filters.endDate)
                where.startDate.lte = new Date(filters.endDate);
        }
        if (filters?.search && filters.search.trim()) {
            const q = filters.search.trim();
            where.OR = [
                { reason: { contains: q } },
                { type: { contains: q } },
                { employee: { employeeCode: { contains: q } } },
                { employee: { user: { name: { contains: q } } } },
            ];
        }
        const isPaginated = filters?.paginated === true || filters?.paginated === 'true' || filters?.page !== undefined;
        const pageNum = isPaginated ? Math.max(Number(filters?.page) || 1, 1) : 1;
        const take = isPaginated ? Math.min(Math.max(Number(filters?.limit) || 20, 1), 200) : undefined;
        const skip = isPaginated ? (pageNum - 1) * take : undefined;
        const [requests, total] = await Promise.all([
            prisma.leaveRequest.findMany({
                where,
                include: {
                    employee: {
                        select: {
                            id: true,
                            employeeCode: true,
                            department: true,
                            phone: true,
                            reportingManagerName: true,
                            reportingManagerId: true,
                            user: {
                                select: {
                                    id: true,
                                    name: true,
                                    avatar: true,
                                    phone: true,
                                },
                            },
                        },
                    },
                },
                orderBy: { appliedOn: 'desc' },
                ...(isPaginated ? { skip, take } : {}),
            }),
            isPaginated ? prisma.leaveRequest.count({ where }) : Promise.resolve(0),
        ]);
        const formattedRequests = requests.map((r) => ({
            id: r.id,
            employeeId: r.employee.employeeCode || r.employeeId,
            employeeName: r.employee.user?.name || 'Staff Member',
            avatar: r.employee.user?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
            phone: r.employee.phone || r.employee.user?.phone || null,
            department: r.employee.department,
            reportingManager: r.employee.reportingManagerName || 'Executive Team',
            reportingManagerId: r.employee.reportingManagerId || null,
            reporting_manager: r.employee.reportingManagerName || 'Executive Team',
            reporting_manager_id: r.employee.reportingManagerId || null,
            type: r.type,
            startDate: r.startDate.toISOString().split('T')[0],
            endDate: r.endDate.toISOString().split('T')[0],
            days: r.days,
            session: r.session || 'full',
            reason: r.reason,
            status: r.status,
            managerApprovalStatus: r.managerApprovalStatus || (r.status === 'approved' ? 'approved' : 'pending'),
            managerApprovedAt: r.managerApprovedAt?.toISOString() || null,
            managerApprovedById: r.managerApprovedById || null,
            hrApprovalStatus: r.hrApprovalStatus || (r.status === 'approved' ? 'approved' : 'pending'),
            hrApprovedAt: r.hrApprovedAt?.toISOString() || null,
            hrApprovedById: r.hrApprovedById || null,
            stage: r.status === 'pending_manager' ? 'manager' : r.status === 'pending_hr' ? 'hr' : 'completed',
            appliedOn: r.appliedOn.toISOString().split('T')[0],
            rejectionReason: r.rejectionReason,
        }));
        if (isPaginated) {
            return {
                data: formattedRequests,
                requests: formattedRequests,
                total,
                page: pageNum,
                limit: take,
                totalPages: Math.ceil(total / take) || 1,
            };
        }
        return formattedRequests;
    }
    /**
     * Apply leave with complete server-side validation against client policy.
     * Atomic deduction from remaining balance to pending balance.
     */
    static async applyLeave(companyId, employeeId, payload) {
        const employee = await prisma.employee.findFirst({
            where: {
                companyId,
                OR: [{ id: employeeId }, { employeeCode: employeeId }],
            },
            select: {
                id: true,
                userId: true,
                employeeCode: true,
                confirmationStatus: true,
                probationEndDate: true,
                confirmedAt: true,
                branchId: true,
                branch: true,
            },
        });
        if (!employee) {
            throw new Error('EMPLOYEE_NOT_FOUND: Employee does not exist');
        }
        const currentYear = new Date().getFullYear();
        const balance = await prisma.leaveBalance.findFirst({
            where: { companyId, employeeId: employee.id, year: currentYear },
            orderBy: { createdAt: 'desc' },
        });
        const holidays = await prisma.holiday.findMany({ where: { companyId } });
        const existingLeaves = await prisma.leaveRequest.findMany({
            where: {
                companyId,
                employeeId: employee.id,
                status: { in: ['pending_manager', 'pending_hr', 'approved'] },
            },
        });
        // Validate request
        const validation = validateLeaveRequest({
            companyId,
            employee,
            type: payload.type,
            startDate: payload.startDate,
            endDate: payload.endDate,
            session: payload.session,
            reason: payload.reason,
            existingLeaves,
            holidays,
            balance: balance
                ? {
                    allocated: balance.allocated,
                    used: balance.used,
                    pending: balance.pending,
                    remaining: balance.remaining,
                }
                : null,
            sandwichPolicy: process.env.SANDWICH_POLICY || 'block',
        });
        if (!validation.valid) {
            throw new Error(validation.errorMessage || validation.errorCode || 'LEAVE_VALIDATION_FAILED');
        }
        const chargedDays = validation.computedDays;
        const isOutdoorDuty = validation.isOutdoorDuty;
        const isLwp = validation.isLwp;
        // Execute atomic creation & balance hold
        const result = await prisma.$transaction(async (tx) => {
            const newLeave = await tx.leaveRequest.create({
                data: {
                    companyId,
                    employeeId: employee.id,
                    type: payload.type || (isLwp ? 'Leave Without Pay (LWP)' : 'Paid Leave (PL)'),
                    startDate: new Date(payload.startDate),
                    endDate: new Date(payload.endDate),
                    days: chargedDays,
                    session: payload.session || 'full',
                    reason: payload.reason,
                    status: 'pending_manager',
                    managerApprovalStatus: 'pending',
                    hrApprovalStatus: 'pending',
                },
            });
            // Regular paid leaves hold pending balance and decrement remaining.
            // Outdoor Duty and Leave Without Pay (LWP) do NOT hold or deduct paid leave balances.
            if (!isOutdoorDuty && !isLwp && balance) {
                const updatedBal = await tx.leaveBalance.update({
                    where: { id: balance.id },
                    data: {
                        pending: { increment: chargedDays },
                        remaining: { decrement: chargedDays },
                    },
                });
                assertBalanceInvariant(updatedBal, `Leave Application Hold ${newLeave.id}`);
            }
            return newLeave;
        });
        await AuditService.record({
            companyId,
            actor: { id: employee.userId },
            event: 'LEAVE_APPLIED',
            category: 'leave',
            action: 'create',
            targetType: 'leave_request',
            targetId: result.id,
            targetName: `${result.type} (${result.days}d)`,
            summary: `Leave applied by ${employee.employeeCode}: ${result.type} for ${result.days} day(s) from ${toISODateStr(result.startDate)} to ${toISODateStr(result.endDate)}`,
            result: 'success',
            source: 'ui',
            payload: {
                leaveId: result.id,
                employeeId: employee.id,
                type: result.type,
                days: result.days,
                startDate: result.startDate,
                endDate: result.endDate,
            },
        }).catch(() => { });
        return result;
    }
    /**
     * Two-stage workflow:
     * 1. Manager approval: status -> 'pending_hr', managerApprovalStatus -> 'approved'
     * 2. HR approval: status -> 'approved', hrApprovalStatus -> 'approved', final balance deducted
     * 3. Rejection / Cancellation: pending released back to remaining
     * 4. Revocation of approved leave: used restored to remaining
     */
    static async updateStatus(companyId, leaveId, status, approverId, approverRole, rejectionReason) {
        const existing = await prisma.leaveRequest.findUnique({
            where: { id: leaveId },
        });
        if (!existing) {
            throw new Error('LEAVE_REQUEST_NOT_FOUND');
        }
        const isOutdoorDuty = (existing.type || '').toLowerCase().includes('outdoor') ||
            (existing.type || '').trim().toUpperCase() === 'OD';
        const isLwp = isLeaveWithoutPay(existing.type);
        const updateData = {};
        // Determine workflow step based on role or status
        if (status === 'pending_hr' || (status === 'approved' && approverRole === 'department_manager')) {
            // Step 1: Department Manager approval -> forwards to HR
            updateData.status = 'pending_hr';
            updateData.managerApprovalStatus = 'approved';
            updateData.managerApprovedAt = new Date();
            updateData.managerApprovedById = approverId;
        }
        else if (status === 'approved') {
            // Step 2: HR Manager final approval or Super Admin direct approval -> approved!
            updateData.status = 'approved';
            if (approverRole === 'super_admin') {
                updateData.managerApprovalStatus = 'approved';
                updateData.managerApprovedAt = existing.managerApprovedAt || new Date();
                updateData.managerApprovedById = existing.managerApprovedById || approverId;
            }
            updateData.hrApprovalStatus = 'approved';
            updateData.hrApprovedAt = new Date();
            updateData.hrApprovedById = approverId;
            updateData.approvedById = approverId;
            // Finalize leave balance: transfer from pending to used (remaining was already decremented upon application).
            // Outdoor Duty and LWP do not consume or alter paid leave balances.
            if (!isOutdoorDuty && !isLwp) {
                const balance = await prisma.leaveBalance.findFirst({
                    where: {
                        companyId: existing.companyId,
                        employeeId: existing.employeeId,
                    },
                    orderBy: { createdAt: 'desc' },
                });
                if (balance) {
                    const updatedBal = await prisma.leaveBalance.update({
                        where: { id: balance.id },
                        data: {
                            used: { increment: existing.days },
                            pending: { decrement: Math.min(balance.pending, existing.days) },
                        },
                    });
                    assertBalanceInvariant(updatedBal, `Leave Approval Finalize ${existing.id}`);
                }
            }
            // Synchronize approved dates into attendance table
            const curDate = new Date(existing.startDate);
            const endDate = new Date(existing.endDate);
            while (curDate <= endDate) {
                const istDate = new Date(Date.UTC(curDate.getUTCFullYear(), curDate.getUTCMonth(), curDate.getUTCDate()));
                if (isOutdoorDuty) {
                    await prisma.attendance.upsert({
                        where: {
                            employeeId_date: {
                                employeeId: existing.employeeId,
                                date: istDate,
                            },
                        },
                        update: {
                            status: 'present',
                            workingHours: '8 hrs 30 mins',
                            punchIn: '09:30',
                            punchOut: '18:00',
                            location: 'Gone for Outdoor Duty',
                            geofenceValid: true,
                            regularizationStatus: 'approved',
                            regularizationReason: `Outdoor Duty: ${existing.reason}`,
                        },
                        create: {
                            companyId: existing.companyId,
                            employeeId: existing.employeeId,
                            date: istDate,
                            status: 'present',
                            workingHours: '8 hrs 30 mins',
                            punchIn: '09:30',
                            punchOut: '18:00',
                            location: 'Gone for Outdoor Duty',
                            geofenceValid: true,
                            regularizationStatus: 'approved',
                            regularizationReason: `Outdoor Duty: ${existing.reason}`,
                        },
                    }).catch(() => { });
                }
                else {
                    await prisma.attendance.upsert({
                        where: {
                            employeeId_date: {
                                employeeId: existing.employeeId,
                                date: istDate,
                            },
                        },
                        update: {
                            status: 'on_leave',
                            workingHours: '0 hrs',
                            regularizationStatus: 'approved',
                            regularizationReason: `${existing.type}: ${existing.reason}`,
                        },
                        create: {
                            companyId: existing.companyId,
                            employeeId: existing.employeeId,
                            date: istDate,
                            status: 'on_leave',
                            workingHours: '0 hrs',
                            location: isLwp ? 'Approved Leave (LWP)' : 'Approved Leave',
                            geofenceValid: true,
                            regularizationStatus: 'approved',
                            regularizationReason: `${existing.type}: ${existing.reason}`,
                        },
                    }).catch(() => { });
                }
                curDate.setUTCDate(curDate.getUTCDate() + 1);
            }
        }
        else if (status === 'rejected' || status === 'cancelled') {
            updateData.status = status;
            updateData.rejectionReason = rejectionReason || (status === 'cancelled' ? 'Request cancelled/revoked' : 'Request declined');
            if (approverRole === 'department_manager') {
                updateData.managerApprovalStatus = 'rejected';
            }
            else {
                updateData.hrApprovalStatus = 'rejected';
            }
            // Release pending hold or revoke used balance for regular paid leaves.
            // Outdoor Duty and LWP do not alter paid leave balances.
            if (!isOutdoorDuty && !isLwp) {
                const balance = await prisma.leaveBalance.findFirst({
                    where: {
                        companyId: existing.companyId,
                        employeeId: existing.employeeId,
                    },
                    orderBy: { createdAt: 'desc' },
                });
                if (balance) {
                    if (existing.status === 'approved') {
                        // Revoke approved leave: restore used balance back to remaining
                        const updatedBal = await prisma.leaveBalance.update({
                            where: { id: balance.id },
                            data: {
                                used: { decrement: Math.min(balance.used, existing.days) },
                                remaining: { increment: existing.days },
                            },
                        });
                        assertBalanceInvariant(updatedBal, `Leave Revoke Approved ${existing.id}`);
                        // Revert attendance status from 'on_leave'
                        try {
                            const start = new Date(existing.startDate);
                            const end = new Date(existing.endDate);
                            for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
                                const dateStr = d.toISOString().split('T')[0];
                                const attDate = new Date(`${dateStr}T00:00:00.000Z`);
                                await prisma.attendance.updateMany({
                                    where: {
                                        companyId: existing.companyId,
                                        employeeId: existing.employeeId,
                                        date: attDate,
                                        status: 'on_leave',
                                    },
                                    data: {
                                        status: 'absent',
                                        regularizationReason: 'Revoked Leave',
                                    },
                                }).catch(() => { });
                            }
                        }
                        catch (e) { }
                    }
                    else {
                        // Release pending hold back to remaining
                        const updatedBal = await prisma.leaveBalance.update({
                            where: { id: balance.id },
                            data: {
                                pending: { decrement: Math.min(balance.pending, existing.days) },
                                remaining: { increment: existing.days },
                            },
                        });
                        assertBalanceInvariant(updatedBal, `Leave Reject Pending Hold ${existing.id}`);
                    }
                }
            }
            else if (existing.status === 'approved') {
                // Revert approved Outdoor Duty attendance
                try {
                    const start = new Date(existing.startDate);
                    const end = new Date(existing.endDate);
                    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
                        const dateStr = d.toISOString().split('T')[0];
                        const attDate = new Date(`${dateStr}T00:00:00.000Z`);
                        await prisma.attendance.updateMany({
                            where: {
                                companyId: existing.companyId,
                                employeeId: existing.employeeId,
                                date: attDate,
                                location: 'Gone for Outdoor Duty',
                            },
                            data: {
                                status: 'absent',
                                regularizationReason: 'Revoked Outdoor Duty',
                            },
                        }).catch(() => { });
                    }
                }
                catch (e) { }
            }
        }
        const updated = await prisma.leaveRequest.update({
            where: { id: leaveId },
            data: updateData,
        });
        await AuditService.record({
            companyId,
            actor: { id: approverId },
            actorRole: approverRole,
            event: `LEAVE_${(status || 'updated').toUpperCase()}`,
            category: 'leave',
            action: status === 'approved' ? 'approve' : (status === 'rejected' ? 'reject' : 'status_change'),
            targetType: 'leave_request',
            targetId: updated.id,
            targetName: `${updated.type} (${updated.days}d)`,
            summary: `Leave request ${updated.id} status updated to '${status}' by ${approverRole || 'approver'}`,
            previousState: {
                status: existing.status,
                managerApprovalStatus: existing.managerApprovalStatus,
                hrApprovalStatus: existing.hrApprovalStatus,
            },
            newState: {
                status: updated.status,
                managerApprovalStatus: updated.managerApprovalStatus,
                hrApprovalStatus: updated.hrApprovalStatus,
                rejectionReason: updated.rejectionReason,
            },
            result: 'success',
            source: 'ui',
            payload: {
                leaveId: updated.id,
                employeeId: updated.employeeId,
                status: updated.status,
                approverId,
                approverRole,
                rejectionReason,
            },
        }).catch(() => { });
        return updated;
    }
}
