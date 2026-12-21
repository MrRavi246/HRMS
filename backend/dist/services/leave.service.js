import { prisma } from '../config/prisma.js';
import { AuditService } from './audit.service.js';
import { NotificationService } from './notification.service.js';
import { SocketService } from './socket.service.js';
import { assertBalanceInvariant } from '../utils/balanceInvariant.js';
import { validateLeaveRequest, toISODateStr, addDaysStr, isLeaveWithoutPay, } from '../utils/leaveValidator.js';
import { isHolidayForEmployee, getISTDateString } from '../utils/attendanceResolver.js';
import { isWeeklyOffForEmployee } from '../utils/weeklyOff.js';
import { computeProbationEndDate, isEmployeeOnProbation } from '../utils/probation.js';
import { getLeaveApproversFor, normalizeDepartment } from '../utils/leaveApprovers.js';
import { getLeaveSettings, isLeaveTypeExemptFromSubstitute } from '../utils/leaveSettings.js';
import { validateSubstitute } from '../utils/substituteValidator.js';
import { transitionLeaveWorkflow, } from '../utils/leaveWorkflow.js';
import { getExitDate } from '../utils/employmentWindow.js';
import { sanitizeAvatarUrl } from '../utils/avatar.js';
export function computePendingWithLabel(status, substituteName, managerName, rejectedStage) {
    switch (status) {
        case 'pending_substitute':
            return `Waiting for substitute ${substituteName || 'colleague'}`;
        case 'substitute_declined':
            return 'Substitute declined - waiting for new nomination';
        case 'pending_manager':
        case 'pending':
            return `Waiting for reporting manager ${managerName ? `(${managerName})` : ''} or a department manager`.trim();
        case 'pending_hr':
            return 'Waiting for HR Manager or Super Admin';
        case 'approved':
            return 'Approved & Finalized';
        case 'rejected':
            return `Declined at ${rejectedStage || 'approval'} stage`;
        case 'cancelled':
            return 'Withdrawn by employee';
        default:
            return status;
    }
}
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
                joiningDate: true,
                confirmationStatus: true,
                confirmedAt: true,
                probationEndDate: true,
                branchId: true,
                branch: true,
                department: true,
                weeklyOff: true,
                workingSite: true,
                branchRel: { select: { id: true, name: true, weeklyOff: true } },
                master: { select: { weeklyOff: true, workMode: true } },
            },
        });
        const isProbation = isEmployeeOnProbation(employee);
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
                status: { in: ['pending_substitute', 'pending_manager', 'pending_hr', 'approved'] },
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
            const reqWorkingDates = [];
            while (d <= reqEnd) {
                if (!isOffDay(d)) {
                    reqWorkingDates.push(d);
                }
                d = addDaysStr(d, 1);
            }
            const isSingleHalf = reqWorkingDates.length <= 1 &&
                (req.days === 0.5 || req.session === 'first_half' || req.session === 'second_half');
            const hasStartHalf = reqWorkingDates.length >= 2 &&
                (req.session === 'start_half' || req.session === 'both_half');
            const hasEndHalf = reqWorkingDates.length >= 2 &&
                (req.session === 'end_half' || req.session === 'both_half');
            reqWorkingDates.forEach((wD, wIdx) => {
                if (!wD.startsWith(currentMonthKey))
                    return;
                let factor = 1.0;
                if (isSingleHalf) {
                    factor = 0.5;
                }
                else if (reqWorkingDates.length >= 2) {
                    if ((wIdx === 0 && hasStartHalf) || (wIdx === reqWorkingDates.length - 1 && hasEndHalf)) {
                        factor = 0.5;
                    }
                }
                if (req.status === 'approved') {
                    usedThisMonth += factor;
                }
                else {
                    pendingThisMonth += factor;
                }
            });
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
                    probationEndDate: (employee?.probationEndDate || (employee?.joiningDate ? computeProbationEndDate(employee.joiningDate) : null))?.toISOString().split('T')[0] || null,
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
                joiningDate: true,
                confirmationStatus: true,
                probationEndDate: true,
                confirmedAt: true,
                branchId: true,
                branch: true,
                department: true,
                weeklyOff: true,
                workingSite: true,
                branchRel: { select: { id: true, name: true, weeklyOff: true } },
                master: { select: { weeklyOff: true, workMode: true } },
                reportingManagerId: true,
                reportingManagerName: true,
            },
        });
        if (!employee) {
            throw new Error('EMPLOYEE_NOT_FOUND: Employee record not found');
        }
        const reqYear = payload.startDate ? new Date(payload.startDate).getFullYear() : new Date().getFullYear();
        const currentYear = new Date().getFullYear();
        let balance = await prisma.leaveBalance.findFirst({
            where: { companyId, employeeId: employee.id, year: reqYear },
            orderBy: { createdAt: 'desc' },
        });
        if (!balance && reqYear !== currentYear) {
            balance = await prisma.leaveBalance.findFirst({
                where: { companyId, employeeId: employee.id, year: currentYear },
                orderBy: { createdAt: 'desc' },
            });
        }
        const holidays = await prisma.holiday.findMany({ where: { companyId } });
        const existingLeaves = await prisma.leaveRequest.findMany({
            where: {
                companyId,
                employeeId: employee.id,
                status: { in: ['pending_substitute', 'pending_manager', 'pending_hr', 'approved'] },
            },
        });
        // Check applicant's own accepted coverages
        const acceptedCoverages = await prisma.leaveRequest.findMany({
            where: {
                companyId,
                substituteEmployeeId: employee.id,
                substituteApprovalStatus: 'approved',
                status: { in: ['pending_manager', 'pending_hr', 'approved'] },
            },
            include: {
                employee: { select: { user: { select: { name: true } } } },
            },
        });
        const mappedCoverages = acceptedCoverages.map((c) => ({
            id: c.id,
            startDate: c.startDate,
            endDate: c.endDate,
            applicantName: c.employee.user?.name || undefined,
        }));
        const validation = validateLeaveRequest({
            companyId,
            employee,
            type: payload.type,
            startDate: payload.startDate,
            endDate: payload.endDate,
            session: payload.session,
            startSession: payload.startSession,
            endSession: payload.endSession,
            reason: payload.reason,
            existingLeaves,
            holidays,
            acceptedCoverages: mappedCoverages,
            monthlyAccrual: balance?.monthlyAccrual ?? 1.5,
            balance: balance
                ? {
                    allocated: balance.allocated,
                    used: balance.used,
                    pending: balance.pending,
                    remaining: balance.remaining,
                    monthlyAccrual: balance.monthlyAccrual ?? 1.5,
                }
                : null,
            sandwichPolicy: process.env.SANDWICH_POLICY || 'block',
        });
        const settings = await getLeaveSettings(companyId);
        const isExemptFromSubstitute = isLeaveTypeExemptFromSubstitute(payload.type, settings.exemptTypes);
        const substituteRequired = settings.enforcement === 'required' && !isExemptFromSubstitute;
        // If substitute candidate is provided in validation payload, validate it too
        let substituteValidation = null;
        if (payload.substituteEmployeeId) {
            substituteValidation = await validateSubstitute(companyId, employee.id, payload.substituteEmployeeId, payload.startDate, payload.endDate, { allowMultiple: settings.allowMultiple });
        }
        // Determine approver routing information for the UI
        const approvers = await getLeaveApproversFor(companyId, employee.id);
        return {
            ...validation,
            substituteRequired,
            substituteValidation,
            approvers: {
                names: approvers.approverNames,
                skipManagerStage: approvers.skipManagerStage,
                skipToSuperAdmin: approvers.skipToSuperAdmin,
                skipReason: approvers.skipReason,
            },
        };
    }
    /**
     * Search and list substitute candidates eligible to cover for an applicant
     */
    static async getCandidates(companyId, applicantEmployeeId, query) {
        const applicant = await prisma.employee.findFirst({
            where: {
                companyId,
                OR: [{ id: applicantEmployeeId }, { employeeCode: applicantEmployeeId }],
            },
            select: { id: true, department: true },
        });
        if (!applicant) {
            throw new Error('APPLICANT_NOT_FOUND: Applicant employee not found');
        }
        const { startDate, endDate } = query;
        if (!startDate || !endDate) {
            throw new Error('START_AND_END_DATE_REQUIRED: Please specify start and end dates.');
        }
        const reqStart = new Date(startDate);
        const reqEnd = new Date(endDate);
        const settings = await getLeaveSettings(companyId);
        // Fetch all active employees in this company (excluding the applicant)
        const candidates = await prisma.employee.findMany({
            where: {
                companyId,
                id: { not: applicant.id },
                status: 'active',
            },
            select: {
                id: true,
                employeeCode: true,
                department: true,
                designation: true,
                status: true,
                user: {
                    select: {
                        id: true,
                        name: true,
                        avatar: true,
                        status: true,
                    },
                },
                lifecycleEvents: true,
            },
        });
        // Fetch overlapping active leaves for candidates
        const activeLeaves = await prisma.leaveRequest.findMany({
            where: {
                companyId,
                status: { in: ['pending_substitute', 'pending_manager', 'pending_hr', 'approved'] },
                startDate: { lte: reqEnd },
                endDate: { gte: reqStart },
            },
            select: { employeeId: true },
        });
        const onLeaveEmployeeIds = new Set(activeLeaves.map((l) => l.employeeId));
        // Fetch active accepted coverages for candidates
        const activeCoverages = await prisma.leaveRequest.findMany({
            where: {
                companyId,
                substituteApprovalStatus: 'approved',
                status: { in: ['pending_manager', 'pending_hr', 'approved'] },
                startDate: { lte: reqEnd },
                endDate: { gte: reqStart },
                substituteEmployeeId: { not: null },
            },
            select: { substituteEmployeeId: true },
        });
        const coveringEmployeeIds = new Set(activeCoverages.map((c) => c.substituteEmployeeId));
        const applicantNormDept = normalizeDepartment(applicant.department);
        const mapped = candidates.map((emp) => {
            let available = true;
            let reason = undefined;
            // Check exit
            const exitDate = getExitDate(emp, emp.lifecycleEvents);
            if (exitDate && toISODateStr(exitDate) <= endDate) {
                available = false;
                reason = 'Scheduled to exit company';
            }
            else if (onLeaveEmployeeIds.has(emp.id)) {
                available = false;
                reason = 'On leave (or pending approval)';
            }
            else if (!settings.allowMultiple && coveringEmployeeIds.has(emp.id)) {
                available = false;
                reason = 'Already covering another colleague';
            }
            const isSameDept = normalizeDepartment(emp.department) === applicantNormDept;
            return {
                id: emp.id,
                name: emp.user?.name || emp.employeeCode,
                employeeCode: emp.employeeCode,
                department: emp.department,
                designation: emp.designation,
                avatar: sanitizeAvatarUrl(emp.user?.avatar, emp.id),
                isSameDepartment: isSameDept,
                available,
                reason,
            };
        });
        // Sort: Same department first, then alphabetical by name
        mapped.sort((a, b) => {
            if (a.isSameDepartment && !b.isSameDepartment)
                return -1;
            if (!a.isSameDepartment && b.isSameDepartment)
                return 1;
            if (a.available && !b.available)
                return -1;
            if (!a.available && b.available)
                return 1;
            return a.name.localeCompare(b.name);
        });
        return mapped;
    }
    static async getRequests(companyId, employeeIds, filters) {
        const where = { companyId };
        const andConditions = [];
        if (employeeIds !== undefined && filters?.includeCoveringForEmpId) {
            const cleanEmpId = filters.includeCoveringForEmpId.replace(/^emp-cmk-|^emp-/, '');
            const covIds = Array.from(new Set([
                filters.includeCoveringForEmpId,
                cleanEmpId,
                `emp-cmk-${cleanEmpId}`,
                `emp-${cleanEmpId}`,
            ]));
            andConditions.push({
                OR: [
                    { employeeId: { in: employeeIds } },
                    { substituteEmployeeId: { in: covIds } },
                ],
            });
        }
        else if (employeeIds !== undefined) {
            where.employeeId = { in: employeeIds };
        }
        if (filters?.substituteEmployeeId) {
            where.substituteEmployeeId = filters.substituteEmployeeId;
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
            andConditions.push({
                OR: [
                    { reason: { contains: q } },
                    { type: { contains: q } },
                    { employee: { employeeCode: { contains: q } } },
                    { employee: { user: { name: { contains: q } } } },
                    { substituteEmployee: { employeeCode: { contains: q } } },
                    { substituteEmployee: { user: { name: { contains: q } } } },
                ],
            });
        }
        if (andConditions.length > 0) {
            where.AND = andConditions;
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
                    substituteEmployee: {
                        select: {
                            id: true,
                            employeeCode: true,
                            department: true,
                            designation: true,
                            user: {
                                select: {
                                    id: true,
                                    name: true,
                                    avatar: true,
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
        const formattedRequests = requests.map((r) => {
            const substituteName = r.substituteEmployee?.user?.name || null;
            const mgrName = r.employee.reportingManagerName || null;
            const pendingWith = computePendingWithLabel(r.status, substituteName, mgrName, r.rejectedStage);
            return {
                id: r.id,
                employeeId: r.employee.employeeCode || r.employeeId,
                rawEmployeeId: r.employeeId,
                employeeName: r.employee.user?.name || 'Staff Member',
                avatar: sanitizeAvatarUrl(r.employee.user?.avatar, r.employeeId, 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'),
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
                substituteEmployeeId: r.substituteEmployeeId || null,
                substituteName,
                substituteCode: r.substituteEmployee?.employeeCode || null,
                substituteDepartment: r.substituteEmployee?.department || null,
                substituteAvatar: sanitizeAvatarUrl(r.substituteEmployee?.user?.avatar, r.substituteEmployeeId),
                substituteApprovalStatus: r.substituteApprovalStatus || 'not_required',
                substituteRequestedAt: r.substituteRequestedAt?.toISOString() || null,
                substituteRespondedAt: r.substituteRespondedAt?.toISOString() || null,
                substituteRemarks: r.substituteRemarks || null,
                handoverNotes: r.handoverNotes || null,
                currentStage: r.currentStage || r.status,
                rejectedStage: r.rejectedStage || null,
                pendingWith,
                managerApprovalStatus: r.managerApprovalStatus || (r.status === 'approved' ? 'approved' : 'pending'),
                managerApprovedAt: r.managerApprovedAt?.toISOString() || null,
                managerApprovedById: r.managerApprovedById || null,
                hrApprovalStatus: r.hrApprovalStatus || (r.status === 'approved' ? 'approved' : 'pending'),
                hrApprovedAt: r.hrApprovedAt?.toISOString() || null,
                hrApprovedById: r.hrApprovedById || null,
                stage: r.status === 'pending_substitute'
                    ? 'substitute'
                    : r.status === 'pending_manager'
                        ? 'manager'
                        : r.status === 'pending_hr'
                            ? 'hr'
                            : 'completed',
                appliedOn: r.appliedOn.toISOString().split('T')[0],
                rejectionReason: r.rejectionReason,
            };
        });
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
     * Apply leave with substitute employee assignment & server-side validation.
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
                department: true,
                designation: true,
                joiningDate: true,
                confirmationStatus: true,
                probationEndDate: true,
                confirmedAt: true,
                branchId: true,
                branch: true,
                weeklyOff: true,
                workingSite: true,
                branchRel: { select: { id: true, name: true, weeklyOff: true } },
                master: { select: { weeklyOff: true, workMode: true } },
                user: { select: { id: true, name: true, role: true } },
            },
        });
        if (!employee) {
            throw new Error('EMPLOYEE_NOT_FOUND: Employee does not exist');
        }
        const settings = await getLeaveSettings(companyId);
        const isExempt = isLeaveTypeExemptFromSubstitute(payload.type, settings.exemptTypes);
        // 1. Substitute Enforcement Verification
        let chosenSubstituteId = null;
        let validatedSubstitute = null;
        if (settings.enforcement === 'required' && !isExempt) {
            if (!payload.substituteEmployeeId) {
                throw new Error('SUBSTITUTE_REQUIRED: A colleague covering substitute is required for this leave type.');
            }
        }
        if (payload.substituteEmployeeId && settings.enforcement !== 'off') {
            const subVal = await validateSubstitute(companyId, employee.id, payload.substituteEmployeeId, payload.startDate, payload.endDate, { allowMultiple: settings.allowMultiple });
            if (!subVal.valid) {
                throw new Error(`${subVal.errorCode}: ${subVal.errorMessage}`);
            }
            chosenSubstituteId = subVal.substitute.id;
            validatedSubstitute = subVal.substitute;
        }
        // 2. Fetch existing balances, holidays, and active leaves
        const reqYear = payload.startDate ? new Date(payload.startDate).getFullYear() : new Date().getFullYear();
        const currentYear = new Date().getFullYear();
        let balance = await prisma.leaveBalance.findFirst({
            where: { companyId, employeeId: employee.id, year: reqYear },
            orderBy: { createdAt: 'desc' },
        });
        if (!balance && reqYear !== currentYear) {
            balance = await prisma.leaveBalance.findFirst({
                where: { companyId, employeeId: employee.id, year: currentYear },
                orderBy: { createdAt: 'desc' },
            });
        }
        const holidays = await prisma.holiday.findMany({ where: { companyId } });
        const existingLeaves = await prisma.leaveRequest.findMany({
            where: {
                companyId,
                employeeId: employee.id,
                status: { in: ['pending_substitute', 'pending_manager', 'pending_hr', 'approved'] },
            },
        });
        // Check applicant's own accepted coverages
        const acceptedCoverages = await prisma.leaveRequest.findMany({
            where: {
                companyId,
                substituteEmployeeId: employee.id,
                substituteApprovalStatus: 'approved',
                status: { in: ['pending_manager', 'pending_hr', 'approved'] },
            },
            include: {
                employee: { select: { user: { select: { name: true } } } },
            },
        });
        const mappedCoverages = acceptedCoverages.map((c) => ({
            id: c.id,
            startDate: c.startDate,
            endDate: c.endDate,
            applicantName: c.employee.user?.name || undefined,
        }));
        // 3. Run validation against all statutory and company rules
        const validation = validateLeaveRequest({
            companyId,
            employee,
            type: payload.type,
            startDate: payload.startDate,
            endDate: payload.endDate,
            session: payload.session,
            startSession: payload.startSession,
            endSession: payload.endSession,
            reason: payload.reason,
            existingLeaves,
            holidays,
            acceptedCoverages: mappedCoverages,
            monthlyAccrual: balance?.monthlyAccrual ?? 1.5,
            balance: balance
                ? {
                    allocated: balance.allocated,
                    used: balance.used,
                    pending: balance.pending,
                    remaining: balance.remaining,
                    monthlyAccrual: balance.monthlyAccrual ?? 1.5,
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
        const isSingleDay = validation.workingDates.length <= 1;
        let storedSession = payload.session || 'full';
        if (isSingleDay) {
            if (storedSession === 'full') {
                if (payload.startSession && payload.startSession !== 'full')
                    storedSession = payload.startSession;
                else if (payload.endSession && payload.endSession !== 'full')
                    storedSession = payload.endSession;
            }
        }
        else {
            const startHalf = payload.session === 'start_half' ||
                payload.session === 'both_half' ||
                Boolean(payload.startSession && payload.startSession !== 'full');
            const endHalf = payload.session === 'end_half' ||
                payload.session === 'both_half' ||
                Boolean(payload.endSession && payload.endSession !== 'full');
            storedSession =
                startHalf && endHalf ? 'both_half' : startHalf ? 'start_half' : endHalf ? 'end_half' : 'full';
        }
        // 4. Initial Status and Stage Determination
        let initialStatus = 'pending_manager';
        let currentStage = 'manager';
        let subApprovalStatus = 'not_required';
        let subRequestedAt = null;
        if (chosenSubstituteId) {
            initialStatus = 'pending_substitute';
            currentStage = 'substitute';
            subApprovalStatus = 'pending';
            subRequestedAt = new Date();
        }
        else {
            // Check skip rules if starting directly without a substitute
            const approvers = await getLeaveApproversFor(companyId, employee.id);
            if (approvers.skipManagerStage) {
                initialStatus = 'pending_hr';
                currentStage = 'hr';
            }
        }
        const applicantRoleName = typeof employee.user?.role === 'string'
            ? employee.user.role
            : employee.user?.role?.name || 'employee';
        // 5. Atomic Transaction: Create Leave, Timeline Step & Balance Hold
        const result = await prisma.$transaction(async (tx) => {
            const newLeave = await tx.leaveRequest.create({
                data: {
                    companyId,
                    employeeId: employee.id,
                    substituteEmployeeId: chosenSubstituteId,
                    substituteApprovalStatus: subApprovalStatus,
                    substituteRequestedAt: subRequestedAt,
                    handoverNotes: payload.handoverNotes || null,
                    currentStage,
                    type: payload.type || (isLwp ? 'Leave Without Pay (LWP)' : 'Paid Leave (PL)'),
                    startDate: new Date(payload.startDate),
                    endDate: new Date(payload.endDate),
                    days: chargedDays,
                    session: storedSession,
                    reason: payload.reason,
                    status: initialStatus,
                    managerApprovalStatus: 'pending',
                    hrApprovalStatus: 'pending',
                },
            });
            // Insert Initial Approval Step (stage: 'applied')
            await tx.leaveApprovalStep.create({
                data: {
                    companyId,
                    leaveRequestId: newLeave.id,
                    stage: 'applied',
                    action: 'submitted',
                    actorUserId: employee.userId,
                    actorEmployeeId: employee.id,
                    actorName: employee.user?.name || employee.employeeCode,
                    actorRole: applicantRoleName,
                    remarks: payload.reason,
                    fromStatus: null,
                    toStatus: initialStatus,
                },
            });
            // Regular paid leaves hold pending balance and decrement remaining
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
        // 6. Record AuditLog with Complete Snapshot Details
        const applicantSnapshot = {
            employeeId: employee.id,
            name: employee.user?.name || employee.employeeCode,
            code: employee.employeeCode,
        };
        const actorSnapshot = {
            userId: employee.userId,
            name: employee.user?.name || employee.employeeCode,
            role: applicantRoleName,
        };
        await AuditService.record({
            companyId,
            actor: { id: employee.userId, name: actorSnapshot.name, role: actorSnapshot.role },
            event: 'leave.applied',
            category: 'leave',
            action: 'apply',
            targetType: 'leave_request',
            targetId: result.id,
            targetName: `${result.type} (${result.days}d)`,
            summary: `${actorSnapshot.name} (${actorSnapshot.role}) applied for ${result.days} day(s) of ${result.type} from ${payload.startDate} to ${payload.endDate}`,
            result: 'success',
            source: 'ui',
            payload: {
                details: {
                    leaveRequestId: result.id,
                    applicant: applicantSnapshot,
                    actor: actorSnapshot,
                    stage: 'applied',
                    action: 'submitted',
                    fromStatus: null,
                    toStatus: initialStatus,
                    days: result.days,
                    startDate: payload.startDate,
                    endDate: payload.endDate,
                    type: result.type,
                    substitute: validatedSubstitute ? { name: validatedSubstitute.name } : null,
                    remarks: payload.reason,
                },
            },
        }).catch(() => { });
        // 7. Dispatch Notifications
        if (initialStatus === 'pending_substitute' && validatedSubstitute?.userId) {
            NotificationService.notifySubstituteRequested(companyId, result, applicantSnapshot.name, validatedSubstitute.userId).catch(() => { });
        }
        else if (initialStatus === 'pending_manager') {
            NotificationService.notifyLeaveApplied(companyId, result).catch(() => { });
        }
        return result;
    }
    /**
     * Reassign a new substitute employee for a pending or declined leave request.
     */
    static async reassignSubstitute(companyId, leaveId, newSubstituteEmployeeId, actor, handoverNotes, remarks) {
        const existing = await prisma.leaveRequest.findUnique({
            where: { id: leaveId },
            include: {
                employee: { include: { user: { include: { role: true } } } },
                substituteEmployee: { include: { user: true } },
            },
        });
        if (!existing || existing.companyId !== companyId) {
            throw new Error('LEAVE_REQUEST_NOT_FOUND: Request not found');
        }
        const isApplicant = actor.employeeId && actor.employeeId === existing.employeeId;
        const isHR = actor.role === 'hr_manager' || actor.role === 'super_admin';
        if (!isApplicant && !isHR) {
            throw new Error('FORBIDDEN_REASSIGN: Only the applicant or HR/Super Admin can reassign the substitute.');
        }
        if (existing.status !== 'pending_substitute' && existing.status !== 'substitute_declined') {
            throw new Error(`INVALID_STATE: Cannot reassign substitute when request is in '${existing.status}' status.`);
        }
        const settings = await getLeaveSettings(companyId);
        const startDateStr = toISODateStr(existing.startDate);
        const endDateStr = toISODateStr(existing.endDate);
        const subVal = await validateSubstitute(companyId, existing.employeeId, newSubstituteEmployeeId, startDateStr, endDateStr, { allowMultiple: settings.allowMultiple });
        if (!subVal.valid) {
            throw new Error(`${subVal.errorCode}: ${subVal.errorMessage}`);
        }
        const oldSubstituteUserId = existing.substituteEmployee?.user?.id || null;
        const newSubstitute = subVal.substitute;
        const updated = await prisma.$transaction(async (tx) => {
            const up = await tx.leaveRequest.update({
                where: { id: leaveId },
                data: {
                    substituteEmployeeId: newSubstitute.id,
                    substituteApprovalStatus: 'pending',
                    substituteRequestedAt: new Date(),
                    substituteRespondedAt: null,
                    substituteRemarks: remarks || null,
                    handoverNotes: handoverNotes || existing.handoverNotes,
                    status: 'pending_substitute',
                    currentStage: 'substitute',
                },
            });
            await tx.leaveApprovalStep.create({
                data: {
                    companyId,
                    leaveRequestId: leaveId,
                    stage: 'substitute',
                    action: 'reassigned',
                    actorUserId: actor.userId,
                    actorEmployeeId: actor.employeeId || null,
                    actorName: actor.name,
                    actorRole: actor.role,
                    remarks: remarks || `Reassigned covering substitute to ${newSubstitute.name}`,
                    fromStatus: existing.status,
                    toStatus: 'pending_substitute',
                },
            });
            return up;
        });
        // Notify previous substitute that coverage was reassigned
        if (oldSubstituteUserId) {
            NotificationService.notifySubstituteReassigned(companyId, existing, existing.employee.user?.name || existing.employee.employeeCode, oldSubstituteUserId).catch(() => { });
        }
        // Notify new substitute of coverage request
        if (newSubstitute.userId) {
            NotificationService.notifySubstituteRequested(companyId, updated, existing.employee.user?.name || existing.employee.employeeCode, newSubstitute.userId).catch(() => { });
        }
        // Audit Log
        await AuditService.record({
            companyId,
            actor: { id: actor.userId, name: actor.name, role: actor.role },
            event: 'leave.substitute_reassigned',
            category: 'leave',
            action: 'update',
            targetType: 'leave_request',
            targetId: updated.id,
            summary: `${actor.name} (${actor.role}) reassigned substitute to ${newSubstitute.name} for leave of ${existing.employee.user?.name || existing.employee.employeeCode}`,
            result: 'success',
            source: 'ui',
            payload: {
                details: {
                    leaveRequestId: updated.id,
                    applicant: {
                        employeeId: existing.employeeId,
                        name: existing.employee.user?.name || existing.employee.employeeCode,
                        code: existing.employee.employeeCode,
                    },
                    actor: { userId: actor.userId, name: actor.name, role: actor.role },
                    stage: 'substitute',
                    action: 'reassigned',
                    fromStatus: existing.status,
                    toStatus: 'pending_substitute',
                    substitute: { name: newSubstitute.name },
                    remarks,
                },
            },
        }).catch(() => { });
        SocketService.emitLeaveStatusChange(companyId, existing.employee.userId, {
            ...updated,
            substituteUserId: newSubstitute.userId,
            pendingWith: `Waiting for substitute ${newSubstitute.name}`,
        });
        return updated;
    }
    /**
     * Multi-stage leave approval, decline, rejection, and cancellation with atomic concurrency guard.
     */
    static async updateStatus(companyId, leaveId, status, approverId, approverRole, rejectionReason, action, remarks, actorName, newSubstituteEmployeeId) {
        const existing = await prisma.leaveRequest.findUnique({
            where: { id: leaveId },
            include: {
                employee: {
                    include: {
                        user: { include: { role: true } },
                        lifecycleEvents: true,
                    },
                },
                substituteEmployee: {
                    include: {
                        user: { include: { role: true } },
                        lifecycleEvents: true,
                    },
                },
            },
        });
        if (!existing || existing.companyId !== companyId) {
            throw new Error('LEAVE_REQUEST_NOT_FOUND: Leave request does not exist');
        }
        // Resolve Actor Details
        let actorUser = null;
        if (approverId) {
            actorUser = await prisma.user.findUnique({
                where: { id: approverId },
                include: { role: true, employee: true },
            });
        }
        const actorResolvedName = actorName ||
            actorUser?.name ||
            'Administrator';
        const actorResolvedRole = approverRole ||
            (typeof actorUser?.role === 'string' ? actorUser.role : actorUser?.role?.name) ||
            'employee';
        const actorEmployeeId = actorUser?.employee?.id || null;
        const actor = {
            userId: approverId || '',
            employeeId: actorEmployeeId,
            employeeCode: actorUser?.employee?.employeeCode || null,
            name: actorResolvedName,
            role: actorResolvedRole,
        };
        // Attach substitute identifiers if populated for workflow checks
        existing.substituteUserId =
            existing.substituteEmployee?.userId || existing.substituteEmployee?.user?.id || null;
        existing.substituteEmployeeCode = existing.substituteEmployee?.employeeCode || null;
        // Derive Eligible Approvers
        const approvers = await getLeaveApproversFor(companyId, existing.employeeId);
        // Re-validate policy conditions at EACH stage
        const startDateStr = toISODateStr(existing.startDate);
        const endDateStr = toISODateStr(existing.endDate);
        // 1. Check if applicant has since exited
        const applicantExit = getExitDate(existing.employee, existing.employee.lifecycleEvents);
        if (applicantExit && toISODateStr(applicantExit) <= endDateStr) {
            throw new Error('APPLICANT_EXITED: Applicant has separated/exited from the organization.');
        }
        // 2. If at substitute stage, verify substitute is still active and not exited
        if (existing.status === 'pending_substitute' && existing.substituteEmployee) {
            if (existing.substituteEmployee.status !== 'active') {
                throw new Error('SUBSTITUTE_INACTIVE: Substitute colleague is no longer active.');
            }
            const subExit = getExitDate(existing.substituteEmployee, existing.substituteEmployee.lifecycleEvents);
            if (subExit && toISODateStr(subExit) <= endDateStr) {
                throw new Error('SUBSTITUTE_EXITED: Substitute colleague has an exit date overlapping this leave.');
            }
        }
        // 3. Execute Pure Workflow Transition
        const workflowResult = transitionLeaveWorkflow({
            currentStatus: existing.status,
            action,
            status,
            actor,
            approvers,
            request: existing,
            remarks: rejectionReason || remarks,
            newSubstituteEmployeeId,
        });
        if (!workflowResult.allowed) {
            const err = new Error(workflowResult.errorMessage || 'Workflow transition not allowed');
            err.errorCode = workflowResult.errorCode;
            err.statusCode = workflowResult.statusCode || 400;
            throw err;
        }
        const isOutdoorDuty = (existing.type || '').toLowerCase().includes('outdoor') ||
            (existing.type || '').trim().toUpperCase() === 'OD';
        const isLwp = isLeaveWithoutPay(existing.type);
        // Prepare DB Update Data
        const updateData = {
            status: workflowResult.nextStatus,
            currentStage: workflowResult.currentStage,
        };
        if (workflowResult.rejectedStage) {
            updateData.rejectedStage = workflowResult.rejectedStage;
            updateData.rejectionReason = rejectionReason || remarks || 'Request declined';
        }
        if (workflowResult.substituteApprovalStatus) {
            updateData.substituteApprovalStatus = workflowResult.substituteApprovalStatus;
            updateData.substituteRespondedAt = new Date();
            if (remarks)
                updateData.substituteRemarks = remarks;
        }
        if (workflowResult.nextStatus === 'pending_hr') {
            updateData.managerApprovalStatus = 'approved';
            updateData.managerApprovedAt = new Date();
            updateData.managerApprovedById = approverId;
        }
        else if (workflowResult.nextStatus === 'approved') {
            updateData.managerApprovalStatus = 'approved';
            updateData.managerApprovedAt = existing.managerApprovedAt || new Date();
            updateData.managerApprovedById = existing.managerApprovedById || approverId;
            updateData.hrApprovalStatus = 'approved';
            updateData.hrApprovedAt = new Date();
            updateData.hrApprovedById = approverId;
            updateData.approvedById = approverId;
        }
        else if (workflowResult.nextStatus === 'rejected') {
            if (existing.status === 'pending_substitute') {
                updateData.substituteApprovalStatus = 'rejected';
            }
            else if (existing.status === 'pending_manager') {
                updateData.managerApprovalStatus = 'rejected';
            }
            else {
                updateData.hrApprovalStatus = 'rejected';
            }
        }
        // Atomic Execution with 409 Concurrency Protection (First Decision Wins)
        const updated = await prisma.$transaction(async (tx) => {
            const updateResult = await tx.leaveRequest.updateMany({
                where: {
                    id: leaveId,
                    status: existing.status, // Guard against concurrent decision
                },
                data: updateData,
            });
            if (updateResult.count === 0) {
                const conflictErr = new Error('CONFLICT: This leave request was already actioned by another approver (409).');
                conflictErr.statusCode = 409;
                throw conflictErr;
            }
            // Insert Timeline Step
            if (workflowResult.step) {
                await tx.leaveApprovalStep.create({
                    data: {
                        companyId,
                        leaveRequestId: leaveId,
                        stage: workflowResult.step.stage,
                        action: workflowResult.step.action,
                        actorUserId: workflowResult.step.actorUserId,
                        actorEmployeeId: workflowResult.step.actorEmployeeId,
                        actorName: workflowResult.step.actorName,
                        actorRole: workflowResult.step.actorRole,
                        remarks: workflowResult.step.remarks,
                        fromStatus: workflowResult.step.fromStatus,
                        toStatus: workflowResult.step.toStatus,
                    },
                });
            }
            // Finalize Balance or Release Hold
            if (!isOutdoorDuty && !isLwp) {
                const balance = await tx.leaveBalance.findFirst({
                    where: { companyId, employeeId: existing.employeeId },
                    orderBy: { createdAt: 'desc' },
                });
                if (balance) {
                    if (workflowResult.balanceAction === 'finalize') {
                        const updatedBal = await tx.leaveBalance.update({
                            where: { id: balance.id },
                            data: {
                                used: { increment: existing.days },
                                pending: { decrement: Math.min(balance.pending, existing.days) },
                            },
                        });
                        assertBalanceInvariant(updatedBal, `Leave Approval Finalize ${existing.id}`);
                    }
                    else if (workflowResult.balanceAction === 'release') {
                        if (existing.status === 'approved') {
                            // Revoke previously approved leave: restore used to remaining
                            const updatedBal = await tx.leaveBalance.update({
                                where: { id: balance.id },
                                data: {
                                    used: { decrement: Math.min(balance.used, existing.days) },
                                    remaining: { increment: existing.days },
                                },
                            });
                            assertBalanceInvariant(updatedBal, `Leave Revoke Approved ${existing.id}`);
                        }
                        else {
                            // Release pending hold back to remaining
                            const updatedBal = await tx.leaveBalance.update({
                                where: { id: balance.id },
                                data: {
                                    pending: { decrement: Math.min(balance.pending, existing.days) },
                                    remaining: { increment: existing.days },
                                },
                            });
                            assertBalanceInvariant(updatedBal, `Leave Release Hold ${existing.id}`);
                        }
                    }
                }
            }
            // Fetch refreshed row
            return await tx.leaveRequest.findUnique({
                where: { id: leaveId },
            });
        });
        if (!updated) {
            throw new Error('Failed to retrieve updated leave record');
        }
        // 4. Attendance Synchronization on Final Approval
        if (workflowResult.nextStatus === 'approved') {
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
        // 5. Audit Logging with Snapshot Details
        const applicantName = existing.employee.user?.name || existing.employee.employeeCode;
        const substituteName = existing.substituteEmployee?.user?.name || null;
        const actionLabel = workflowResult.step?.action || action || 'action';
        const auditEvent = `leave.${actionLabel === 'approved'
            ? workflowResult.nextStatus === 'approved'
                ? 'hr_approved'
                : workflowResult.currentStage === 'hr'
                    ? 'manager_approved'
                    : 'substitute_approved'
            : actionLabel === 'declined'
                ? 'substitute_declined'
                : actionLabel}`;
        const summaryStr = `${actor.name} (${actor.role}) ${actionLabel} leave of ${applicantName}, ${startDateStr} to ${endDateStr} (${existing.days}d)`;
        await AuditService.record({
            companyId,
            actor: { id: actor.userId, name: actor.name, role: actor.role },
            event: auditEvent,
            category: 'leave',
            action: actionLabel === 'approved' ? 'approve' : (actionLabel === 'declined' || actionLabel === 'rejected') ? 'reject' : 'update',
            targetType: 'leave_request',
            targetId: updated.id,
            targetName: `${updated.type} (${updated.days}d)`,
            summary: summaryStr,
            result: 'success',
            source: 'ui',
            payload: {
                details: {
                    leaveRequestId: updated.id,
                    applicant: {
                        employeeId: existing.employeeId,
                        name: applicantName,
                        code: existing.employee.employeeCode,
                    },
                    actor: { userId: actor.userId, name: actor.name, role: actor.role },
                    stage: workflowResult.step?.stage || workflowResult.currentStage,
                    action: actionLabel,
                    fromStatus: existing.status,
                    toStatus: updated.status,
                    days: updated.days,
                    startDate: startDateStr,
                    endDate: endDateStr,
                    type: updated.type,
                    substitute: substituteName ? { name: substituteName } : null,
                    remarks: rejectionReason || remarks || null,
                },
            },
        }).catch(() => { });
        // 6. Notifications & Socket Events
        const pendingWith = computePendingWithLabel(updated.status, substituteName, existing.employee.reportingManagerName, updated.rejectedStage);
        SocketService.emitLeaveStatusChange(companyId, existing.employee.userId, {
            ...updated,
            stage: workflowResult.currentStage,
            pendingWith,
            substituteUserId: existing.substituteEmployee?.user?.id,
        });
        NotificationService.notifyLeaveStatusChange(companyId, updated, updated.status, actor.name, rejectionReason || remarks).catch(() => { });
        if (['approved', 'rejected', 'cancelled'].includes(updated.status)) {
            NotificationService.markEntityResolved(companyId, 'leave', updated.id).catch(() => { });
        }
        return {
            ...updated,
            stage: workflowResult.currentStage,
            pendingWith,
        };
    }
    /**
     * Retrieves the ordered audit timeline steps for a leave request.
     */
    static async getTimeline(companyId, leaveId, viewerUserId) {
        const leave = await prisma.leaveRequest.findUnique({
            where: { id: leaveId },
            include: {
                employee: {
                    include: {
                        user: { select: { id: true, name: true, avatar: true } },
                    },
                },
                substituteEmployee: {
                    include: {
                        user: { select: { id: true, name: true, avatar: true } },
                    },
                },
            },
        });
        if (!leave || leave.companyId !== companyId) {
            throw new Error('LEAVE_REQUEST_NOT_FOUND: Request not found');
        }
        // Authorization check
        const approvers = await getLeaveApproversFor(companyId, leave.employeeId);
        const viewer = await prisma.user.findUnique({
            where: { id: viewerUserId },
            include: { role: true, employee: true },
        });
        const isApplicant = leave.employee.userId === viewerUserId;
        const isSubstitute = leave.substituteEmployee?.user?.id === viewerUserId;
        const isEligibleManager = approvers.allManagerUserIds.includes(viewerUserId);
        const isElevated = viewer?.role?.name === 'hr_manager' || viewer?.role?.name === 'super_admin';
        if (!isApplicant && !isSubstitute && !isEligibleManager && !isElevated) {
            throw new Error('ACCESS_DENIED: You are not authorized to view this leave timeline.');
        }
        const steps = await prisma.leaveApprovalStep.findMany({
            where: { leaveRequestId: leaveId },
            orderBy: { createdAt: 'asc' },
        });
        let timelineSteps = [];
        if (steps.length > 0) {
            timelineSteps = steps.map((s) => ({
                id: s.id,
                stage: s.stage,
                action: s.action,
                actorUserId: s.actorUserId,
                actorEmployeeId: s.actorEmployeeId,
                actorName: s.actorName,
                actorRole: s.actorRole,
                remarks: s.remarks,
                fromStatus: s.fromStatus,
                toStatus: s.toStatus,
                createdAt: s.createdAt.toISOString(),
                legacy: false,
            }));
        }
        else {
            // Legacy Request Timeline Synthesis
            const applicantName = leave.employee.user?.name || leave.employee.employeeCode;
            timelineSteps.push({
                id: `legacy-applied-${leave.id}`,
                stage: 'applied',
                action: 'submitted',
                actorUserId: leave.employee.userId,
                actorEmployeeId: leave.employeeId,
                actorName: applicantName,
                actorRole: 'Employee',
                remarks: leave.reason,
                fromStatus: null,
                toStatus: 'pending_manager',
                createdAt: leave.appliedOn.toISOString(),
                legacy: true,
            });
            if (leave.managerApprovalStatus === 'approved' && leave.managerApprovedAt) {
                let mgrName = 'Reporting Manager';
                if (leave.managerApprovedById) {
                    const mgrUser = await prisma.user.findUnique({
                        where: { id: leave.managerApprovedById },
                        select: { name: true },
                    });
                    if (mgrUser)
                        mgrName = mgrUser.name;
                }
                timelineSteps.push({
                    id: `legacy-mgr-${leave.id}`,
                    stage: 'manager',
                    action: 'approved',
                    actorUserId: leave.managerApprovedById,
                    actorEmployeeId: null,
                    actorName: mgrName,
                    actorRole: 'Reporting Manager',
                    remarks: 'Approved by reporting manager (legacy flow)',
                    fromStatus: 'pending_manager',
                    toStatus: 'pending_hr',
                    createdAt: leave.managerApprovedAt.toISOString(),
                    legacy: true,
                });
            }
            if (leave.hrApprovalStatus === 'approved' && leave.hrApprovedAt) {
                let hrName = 'HR Manager';
                if (leave.hrApprovedById) {
                    const hrUser = await prisma.user.findUnique({
                        where: { id: leave.hrApprovedById },
                        select: { name: true },
                    });
                    if (hrUser)
                        hrName = hrUser.name;
                }
                timelineSteps.push({
                    id: `legacy-hr-${leave.id}`,
                    stage: 'hr',
                    action: 'approved',
                    actorUserId: leave.hrApprovedById,
                    actorEmployeeId: null,
                    actorName: hrName,
                    actorRole: 'HR Manager',
                    remarks: 'Authorized and finalized by HR (legacy flow)',
                    fromStatus: 'pending_hr',
                    toStatus: 'approved',
                    createdAt: leave.hrApprovedAt.toISOString(),
                    legacy: true,
                });
            }
        }
        const substituteName = leave.substituteEmployee?.user?.name || null;
        const managerName = leave.employee.reportingManagerName || null;
        const pendingWith = computePendingWithLabel(leave.status, substituteName, managerName, leave.rejectedStage);
        return {
            leaveRequestId: leave.id,
            status: leave.status,
            currentStage: leave.currentStage || leave.status,
            pendingWith,
            applicant: {
                id: leave.employee.id,
                name: leave.employee.user?.name || leave.employee.employeeCode,
                avatar: sanitizeAvatarUrl(leave.employee.user?.avatar, leave.employee.id),
                department: leave.employee.department,
            },
            substitute: leave.substituteEmployee
                ? {
                    id: leave.substituteEmployee.id,
                    name: leave.substituteEmployee.user?.name || leave.substituteEmployee.employeeCode,
                    avatar: sanitizeAvatarUrl(leave.substituteEmployee.user?.avatar, leave.substituteEmployee.id),
                    status: leave.substituteApprovalStatus,
                }
                : null,
            steps: timelineSteps,
        };
    }
    /**
     * Pending inbox grouped by authorization stage for the current caller.
     */
    static async getPendingApprovals(companyId, viewerUserId) {
        const viewer = await prisma.user.findUnique({
            where: { id: viewerUserId },
            include: { role: true, employee: true },
        });
        if (!viewer) {
            throw new Error('USER_NOT_FOUND');
        }
        const callerEmpId = viewer.employee?.id;
        const roleName = typeof viewer.role === 'string' ? viewer.role : viewer.role?.name;
        const isSuperAdmin = roleName === 'super_admin';
        const isHR = roleName === 'hr_manager';
        // 1. Cover Requests: Requests waiting for this caller as named substitute
        let coverRequests = [];
        if (callerEmpId) {
            const cleanEmpId = callerEmpId.replace(/^emp-cmk-|^emp-/, '');
            const candidateSubIds = Array.from(new Set([
                callerEmpId,
                cleanEmpId,
                `emp-cmk-${cleanEmpId}`,
                `emp-${cleanEmpId}`,
                viewer.employee?.employeeCode,
                viewer.id,
            ].filter(Boolean)));
            coverRequests = await prisma.leaveRequest.findMany({
                where: {
                    companyId,
                    substituteEmployeeId: { in: candidateSubIds },
                    status: 'pending_substitute',
                },
                include: {
                    employee: {
                        include: { user: { select: { name: true, avatar: true } } },
                    },
                },
                orderBy: { appliedOn: 'desc' },
            });
        }
        // 2. Manager Approvals: Team requests waiting for manager review
        let managerRequests = [];
        if (isSuperAdmin) {
            // Super admin can see all manager-stage requests
            managerRequests = await prisma.leaveRequest.findMany({
                where: {
                    companyId,
                    status: { in: ['pending_manager', 'pending'] },
                    managerApprovalStatus: { not: 'approved' },
                },
                include: {
                    employee: {
                        include: { user: { select: { name: true, avatar: true } } },
                    },
                    substituteEmployee: {
                        include: { user: { select: { name: true } } },
                    },
                },
                orderBy: { appliedOn: 'desc' },
            });
        }
        else if (callerEmpId) {
            // Find employees for whom this caller is direct manager or dept manager
            const orConditions = [{ reportingManagerId: callerEmpId }];
            const cleanEmpId = callerEmpId.replace(/^emp-cmk-|^emp-/, '');
            orConditions.push({ reportingManagerId: cleanEmpId });
            orConditions.push({ reportingManagerId: `emp-cmk-${cleanEmpId}` });
            orConditions.push({ reportingManagerId: `emp-${cleanEmpId}` });
            if (viewer.id) {
                const cleanUserId = viewer.id.replace(/^usr-cmk-|^usr-/, '');
                orConditions.push({ reportingManagerId: viewer.id });
                orConditions.push({ reportingManagerId: cleanUserId });
            }
            if (viewer.employee?.employeeCode) {
                orConditions.push({ reportingManagerId: viewer.employee.employeeCode });
            }
            if (viewer.name) {
                orConditions.push({ reportingManagerName: viewer.name });
                orConditions.push({ reportingManagerName: { contains: viewer.name } });
            }
            const directReports = await prisma.employee.findMany({
                where: {
                    companyId,
                    status: { notIn: ['terminated', 'resigned'] },
                    OR: orConditions,
                },
                select: { id: true },
            });
            const callerDeptNorm = normalizeDepartment(viewer.employee?.department);
            let deptPeerReports = [];
            if (roleName === 'department_manager' && callerDeptNorm) {
                deptPeerReports = await prisma.employee.findMany({
                    where: {
                        companyId,
                        status: { notIn: ['terminated', 'resigned'] },
                        id: { not: callerEmpId }, // no self
                    },
                    select: { id: true, department: true },
                });
                deptPeerReports = deptPeerReports.filter((e) => normalizeDepartment(e.department) === callerDeptNorm);
            }
            const eligibleEmpIds = Array.from(new Set([...directReports.map((d) => d.id), ...deptPeerReports.map((d) => d.id)]));
            if (eligibleEmpIds.length > 0) {
                managerRequests = await prisma.leaveRequest.findMany({
                    where: {
                        companyId,
                        employeeId: { in: eligibleEmpIds },
                        status: { in: ['pending_manager', 'pending'] },
                        managerApprovalStatus: { not: 'approved' },
                    },
                    include: {
                        employee: {
                            include: { user: { select: { name: true, avatar: true } } },
                        },
                        substituteEmployee: {
                            include: { user: { select: { name: true } } },
                        },
                    },
                    orderBy: { appliedOn: 'desc' },
                });
            }
        }
        // 3. HR Queue: Requests at pending_hr stage
        let hrRequests = [];
        if (isHR || isSuperAdmin) {
            hrRequests = await prisma.leaveRequest.findMany({
                where: {
                    companyId,
                    status: 'pending_hr',
                },
                include: {
                    employee: {
                        include: { user: { select: { name: true, avatar: true } } },
                    },
                    substituteEmployee: {
                        include: { user: { select: { name: true } } },
                    },
                },
                orderBy: { appliedOn: 'desc' },
            });
        }
        const formatInboxItem = (r) => ({
            id: r.id,
            employeeId: r.employee.employeeCode || r.employeeId,
            employeeName: r.employee.user?.name || 'Staff Member',
            avatar: sanitizeAvatarUrl(r.employee.user?.avatar, r.employeeId),
            department: r.employee.department,
            type: r.type,
            startDate: r.startDate.toISOString().split('T')[0],
            endDate: r.endDate.toISOString().split('T')[0],
            days: r.days,
            session: r.session || 'full',
            reason: r.reason,
            status: r.status,
            currentStage: r.currentStage || r.status,
            substituteName: r.substituteEmployee?.user?.name || null,
            handoverNotes: r.handoverNotes || null,
            appliedOn: r.appliedOn.toISOString().split('T')[0],
        });
        return {
            cover_requests: coverRequests.map(formatInboxItem),
            manager: managerRequests.map(formatInboxItem),
            hr: hrRequests.map(formatInboxItem),
            counts: {
                cover_requests: coverRequests.length,
                manager: managerRequests.length,
                hr: hrRequests.length,
                total: coverRequests.length + managerRequests.length + hrRequests.length,
            },
        };
    }
    /**
     * 15-minute Housekeeping scanner (idempotent, IST):
     * 1. Remind pending substitute after 24 hours (once, logged to timeline).
     * 2. Auto-cancel substitute_declined requests whose start date has passed & release balance hold.
     * 3. Flag requests whose start date has passed while still pending.
     */
    static async runLeaveHousekeeping(companyId) {
        const whereCompany = companyId ? { companyId } : {};
        const now = new Date();
        const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        const todayIST = getISTDateString();
        const todayDate = new Date(`${todayIST}T00:00:00.000Z`);
        let remindedCount = 0;
        let autoCancelledCount = 0;
        let flaggedCount = 0;
        // 1. Remind pending substitutes after 24h
        const pendingSubs = await prisma.leaveRequest.findMany({
            where: {
                ...whereCompany,
                status: 'pending_substitute',
                substituteRequestedAt: { lte: twentyFourHoursAgo },
                substituteEmployeeId: { not: null },
            },
            include: {
                employee: { include: { user: true } },
                substituteEmployee: { include: { user: true } },
                approvalSteps: { where: { action: 'reminded' } },
            },
        });
        for (const req of pendingSubs) {
            // Send reminder only once
            if (req.approvalSteps.length === 0 && req.substituteEmployee?.user?.id) {
                await prisma.leaveApprovalStep.create({
                    data: {
                        companyId: req.companyId,
                        leaveRequestId: req.id,
                        stage: 'substitute',
                        action: 'reminded',
                        actorUserId: null,
                        actorEmployeeId: null,
                        actorName: 'System Automation',
                        actorRole: 'System',
                        remarks: 'Automated 24h reminder sent to substitute colleague',
                        fromStatus: 'pending_substitute',
                        toStatus: 'pending_substitute',
                    },
                });
                NotificationService.notifySubstituteReminder(req.companyId, req, req.employee.user?.name || req.employee.employeeCode, req.substituteEmployee.user.id).catch(() => { });
                remindedCount++;
            }
        }
        // 2. Auto-cancel substitute_declined requests whose start date has passed
        const passedDeclined = await prisma.leaveRequest.findMany({
            where: {
                ...whereCompany,
                status: 'substitute_declined',
                startDate: { lt: todayDate },
            },
            include: { employee: true },
        });
        for (const req of passedDeclined) {
            await prisma.$transaction(async (tx) => {
                await tx.leaveRequest.update({
                    where: { id: req.id },
                    data: {
                        status: 'cancelled',
                        currentStage: 'cancelled',
                        rejectionReason: 'Auto-cancelled by System: Leave start date has passed without replacement substitute.',
                    },
                });
                await tx.leaveApprovalStep.create({
                    data: {
                        companyId: req.companyId,
                        leaveRequestId: req.id,
                        stage: 'substitute',
                        action: 'cancelled',
                        actorUserId: null,
                        actorEmployeeId: null,
                        actorName: 'System Automation',
                        actorRole: 'System',
                        remarks: 'Auto-cancelled by System: Leave start date has passed without substitute coverage.',
                        fromStatus: 'substitute_declined',
                        toStatus: 'cancelled',
                    },
                });
                // Release pending hold
                const isOd = (req.type || '').toLowerCase().includes('outdoor') || (req.type || '').trim().toUpperCase() === 'OD';
                const isLwp = isLeaveWithoutPay(req.type);
                if (!isOd && !isLwp) {
                    const balance = await tx.leaveBalance.findFirst({
                        where: { companyId: req.companyId, employeeId: req.employeeId },
                        orderBy: { createdAt: 'desc' },
                    });
                    if (balance) {
                        const updatedBal = await tx.leaveBalance.update({
                            where: { id: balance.id },
                            data: {
                                pending: { decrement: Math.min(balance.pending, req.days) },
                                remaining: { increment: req.days },
                            },
                        });
                        assertBalanceInvariant(updatedBal, `Auto-Cancel Release Hold ${req.id}`);
                    }
                }
            });
            autoCancelledCount++;
        }
        // 3. Flag expired pending requests (never auto-approve!)
        const expiredPending = await prisma.leaveRequest.findMany({
            where: {
                ...whereCompany,
                status: { in: ['pending_substitute', 'pending_manager', 'pending_hr'] },
                startDate: { lt: todayDate },
            },
            include: {
                approvalSteps: { where: { remarks: { contains: 'Start date has passed while pending' } } },
            },
        });
        for (const req of expiredPending) {
            if (req.approvalSteps.length === 0) {
                await prisma.leaveApprovalStep.create({
                    data: {
                        companyId: req.companyId,
                        leaveRequestId: req.id,
                        stage: req.status === 'pending_substitute' ? 'substitute' : req.status === 'pending_manager' ? 'manager' : 'hr',
                        action: 'submitted',
                        actorUserId: null,
                        actorEmployeeId: null,
                        actorName: 'System Automation',
                        actorRole: 'System',
                        remarks: 'Flagged by System: Start date has passed while pending decision.',
                        fromStatus: req.status,
                        toStatus: req.status,
                    },
                });
                flaggedCount++;
            }
        }
        return { remindedCount, autoCancelledCount, flaggedCount };
    }
}
