import { prisma } from '../config/prisma.js';
export class LeaveService {
    /**
     * Calculate leave balance with 1.5 days/month accrual for confirmed employees.
     * Probation employees receive 0 leave until confirmation.
     * If confirmed, accrual begins from the confirmedAt month in the current calendar year.
     */
    static async getBalances(companyId, employeeId) {
        const employee = await prisma.employee.findFirst({
            where: {
                companyId,
                OR: [{ id: employeeId }, { employeeCode: employeeId }],
            },
            select: { id: true, confirmationStatus: true, confirmedAt: true, probationEndDate: true },
        });
        const isProbation = employee?.confirmationStatus === 'probation';
        const targetEmpId = employee?.id || employeeId;
        const balance = await prisma.leaveBalance.findFirst({
            where: { companyId, employeeId: targetEmpId },
        });
        const used = balance?.used ?? 0;
        const pending = balance?.pending ?? 0;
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
                    rolloverNotice: 'Employees on probation are not eligible for paid leave. Accrual begins upon confirmation.',
                },
            ];
        }
        const now = new Date();
        const currentMonth = now.getMonth() + 1; // 1-12
        const currentYear = now.getFullYear();
        let startMonth = 1;
        if (employee?.confirmedAt) {
            const confDate = new Date(employee.confirmedAt);
            if (confDate.getFullYear() === currentYear) {
                startMonth = confDate.getMonth() + 1;
            }
            else if (confDate.getFullYear() > currentYear) {
                startMonth = currentMonth + 1; // Future confirmation
            }
        }
        const eligibleMonths = Math.max(0, currentMonth - startMonth + 1);
        const earnedYTD = Math.round(eligibleMonths * 1.5 * 10) / 10;
        const remaining = Math.max(0, earnedYTD - used - pending);
        return [
            {
                type: 'LEAVE',
                name: 'Monthly Leave (1.5 Days/Mo)',
                allocated: 18,
                accruedYTD: earnedYTD,
                monthlyAccrual: 1.5,
                used,
                pending,
                remaining,
                isProbation: false,
                confirmedAt: employee?.confirmedAt?.toISOString().split('T')[0] || null,
                rolloverNotice: '1.5 days accrued monthly. Unused quota accumulates and rolls over.',
            },
        ];
    }
    static async getRequests(companyId, employeeIds) {
        const where = { companyId };
        if (employeeIds !== undefined) {
            where.employeeId = { in: employeeIds };
        }
        const requests = await prisma.leaveRequest.findMany({
            where,
            include: {
                employee: {
                    include: { user: true },
                },
            },
            orderBy: { appliedOn: 'desc' },
        });
        return requests.map((r) => ({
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
    }
    static async applyLeave(companyId, employeeId, payload) {
        const isOutdoorDuty = (payload.type || '').toLowerCase().includes('outdoor') ||
            (payload.type || '').trim().toUpperCase() === 'OD';
        const employee = await prisma.employee.findFirst({
            where: {
                companyId,
                OR: [{ id: employeeId }, { employeeCode: employeeId }],
            },
            select: { confirmationStatus: true, probationEndDate: true },
        });
        if (employee?.confirmationStatus === 'probation' && !isOutdoorDuty) {
            const endDateStr = employee.probationEndDate
                ? new Date(employee.probationEndDate).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                })
                : 'end of probation period';
            throw new Error(`PROBATION_NO_LEAVE: Employees on probation are not eligible for paid leave until probation ends on ${endDateStr}. Outdoor Duty (OD) is permitted.`);
        }
        if (!isOutdoorDuty && payload.days > 3) {
            throw new Error('MAX_LEAVE_LIMIT_EXCEEDED: Employees can take a maximum of 3 leaves per application, even if total quota is higher.');
        }
        // Overlap detection: check for existing pending/approved leaves that overlap the requested dates
        const overlapping = await prisma.leaveRequest.findFirst({
            where: {
                companyId,
                employeeId,
                status: { in: ['pending_manager', 'pending_hr', 'approved'] },
                startDate: { lte: new Date(payload.endDate) },
                endDate: { gte: new Date(payload.startDate) },
            },
        });
        if (overlapping) {
            const overlapStart = overlapping.startDate.toISOString().split('T')[0];
            const overlapEnd = overlapping.endDate.toISOString().split('T')[0];
            throw new Error(`OVERLAPPING_LEAVE: You already have a ${overlapping.status.replace('_', ' ')} leave request from ${overlapStart} to ${overlapEnd}. Cancel or wait for it to be resolved before applying again for overlapping dates.`);
        }
        const newLeave = await prisma.leaveRequest.create({
            data: {
                companyId,
                employeeId,
                type: payload.type || 'Monthly Leave (1.5 Days/Mo)',
                startDate: new Date(payload.startDate),
                endDate: new Date(payload.endDate),
                days: payload.days,
                session: payload.session || 'full',
                reason: payload.reason,
                status: 'pending_manager',
                managerApprovalStatus: 'pending',
                hrApprovalStatus: 'pending',
            },
        });
        // Mark pending in single leave balance ONLY for regular leaves. Outdoor Duty does NOT cut leave balance.
        if (!isOutdoorDuty) {
            await prisma.leaveBalance.updateMany({
                where: { companyId, employeeId },
                data: { pending: { increment: payload.days } },
            }).catch(() => { });
        }
        return newLeave;
    }
    /**
     * Two-stage workflow:
     * 1. Manager approval: status -> 'pending_hr', managerApprovalStatus -> 'approved'
     * 2. HR approval: status -> 'approved', hrApprovalStatus -> 'approved', final balance deducted (unless Outdoor Duty)
     * 3. Rejection at any stage: status -> 'rejected'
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
            // Finalize leave balance deduction ONLY for standard leaves. Outdoor Duty does NOT reduce leave balance.
            if (!isOutdoorDuty) {
                const balance = await prisma.leaveBalance.findFirst({
                    where: {
                        companyId: existing.companyId,
                        employeeId: existing.employeeId,
                    },
                });
                if (balance) {
                    await prisma.leaveBalance.update({
                        where: { id: balance.id },
                        data: {
                            used: { increment: existing.days },
                            pending: { decrement: Math.min(balance.pending, existing.days) },
                            remaining: { decrement: existing.days },
                        },
                    });
                }
            }
            // Synchronize approved dates into attendance table
            // Outdoor Duty: marked as 'present' with location 'Gone for Outdoor Duty'
            // Standard Leave: marked as 'on_leave' with '0 hrs'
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
                            location: 'Approved Leave',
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
            if (!isOutdoorDuty) {
                const balance = await prisma.leaveBalance.findFirst({
                    where: {
                        companyId: existing.companyId,
                        employeeId: existing.employeeId,
                    },
                });
                if (balance) {
                    if (existing.status === 'approved') {
                        // Revoke approved leave: restore used balance
                        await prisma.leaveBalance.update({
                            where: { id: balance.id },
                            data: {
                                used: { decrement: Math.min(balance.used, existing.days) },
                                remaining: { increment: existing.days },
                            },
                        });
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
                    else if (balance.pending >= existing.days) {
                        // Release pending hold
                        await prisma.leaveBalance.update({
                            where: { id: balance.id },
                            data: {
                                pending: { decrement: existing.days },
                            },
                        });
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
        return updated;
    }
}
