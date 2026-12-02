import { prisma } from '../config/prisma.js';
import { AuditService } from './audit.service.js';
import { CompanyPolicyService, isSchemaNotPatchedError } from './companyPolicy.service.js';
import { SalaryStructureMonthService } from './salaryStructureMonth.service.js';
import { reconcileLoanRepaymentForPayslip } from './payrollLoan.helper.js';
import { calculateDailyWagePay, doesDesignationMatchWorkerRoles, formatPeriodKeyToMonthLabel, getCurrentISTPeriodKey, getNextPeriodKey, getPreviousPeriodKey, MAX_DAILY_WAGE_RATE, resolveEffectivePayTypeForMonth, } from '../utils/workerPolicy.js';
import { getEmploymentWindowForMonth, isEmployedInMonth, resolvePayrollEligibility } from '../utils/employmentWindow.js';
import { getISTDateString } from '../utils/attendanceResolver.js';
import { isWeeklyOffForEmployee } from '../utils/weeklyOff.js';
export class DailyWagePayrollService {
    /**
     * Dry run (default) or apply pay-type sync for existing employees whose Employee.designation
     * currently matches WORKER_JOB_ROLES. Refuses applying into months that already contain paid payslips
     * unless effectiveMonth is strictly later than those paid payslip months.
     */
    static async syncWorkersPayType(companyId, params, actor) {
        const policy = await CompanyPolicyService.getWorkerPolicy(companyId);
        const apply = Boolean(params.apply);
        const targetMonth = params.effectiveMonth && /^\d{4}-\d{2}$/.test(params.effectiveMonth)
            ? params.effectiveMonth
            : getCurrentISTPeriodKey();
        if (apply && !params.confirm) {
            throw new Error('CONFIRMATION_REQUIRED: Explicit confirmation is required to switch employee pay types.');
        }
        const employees = await prisma.employee.findMany({
            where: {
                companyId,
                status: { in: ['active', 'probation', 'on_leave'] },
            },
            include: {
                user: { select: { name: true } },
                payslips: {
                    orderBy: [{ year: 'desc' }, { createdAt: 'desc' }],
                    take: 10,
                    select: { id: true, month: true, year: true, periodKey: true, status: true },
                },
                payTypeHistories: {
                    orderBy: [{ effectiveFromMonth: 'desc' }, { createdAt: 'desc' }],
                    take: 5,
                },
            },
            orderBy: { employeeCode: 'asc' },
        });
        const candidates = [];
        let hasPaidConflict = false;
        let maxPaidPeriod = '';
        for (const emp of employees) {
            if (!doesDesignationMatchWorkerRoles(emp.designation, policy.WORKER_JOB_ROLES)) {
                continue;
            }
            if (emp.payType === 'daily_wage') {
                continue;
            }
            let latestSlipPeriod = null;
            let latestSlipMonth = null;
            let latestSlipStatus = null;
            let empPaidConflict = false;
            if (emp.payslips.length > 0) {
                const mapped = emp.payslips.map((p) => {
                    const norm = SalaryStructureMonthService.normalizePeriod(p.periodKey || p.month, p.year);
                    return { ...p, normalizedPeriod: norm.periodKey };
                });
                mapped.sort((a, b) => b.normalizedPeriod.localeCompare(a.normalizedPeriod));
                latestSlipPeriod = mapped[0].normalizedPeriod;
                latestSlipMonth = mapped[0].month;
                latestSlipStatus = mapped[0].status;
                for (const sl of mapped) {
                    if (sl.status === 'paid' && sl.normalizedPeriod >= targetMonth) {
                        empPaidConflict = true;
                        hasPaidConflict = true;
                        if (!maxPaidPeriod || sl.normalizedPeriod > maxPaidPeriod) {
                            maxPaidPeriod = sl.normalizedPeriod;
                        }
                    }
                }
            }
            candidates.push({
                employeeId: emp.id,
                employeeCode: emp.employeeCode,
                name: emp.user?.name || emp.employeeCode,
                designation: emp.designation,
                department: emp.department,
                currentPayType: emp.payType || 'monthly',
                payTypeSource: emp.payTypeSource || 'auto',
                lastPayslipMonth: latestSlipMonth,
                lastPayslipPeriodKey: latestSlipPeriod,
                lastPayslipStatus: latestSlipStatus,
                paidBlockingEffectiveMonth: empPaidConflict,
            });
        }
        const suggestedNextMonth = maxPaidPeriod ? getNextPeriodKey(maxPaidPeriod) : targetMonth;
        if (!apply) {
            return {
                dryRun: true,
                effectiveMonth: targetMonth,
                suggestedEffectiveMonth: suggestedNextMonth,
                matchedRolePatterns: policy.WORKER_JOB_ROLES,
                candidateCount: candidates.length,
                hasPaidConflict,
                candidates,
            };
        }
        if (hasPaidConflict) {
            throw new Error(`PAID_PAYSLIPS_CONFLICT: Cannot switch effective from ${targetMonth} because paid payslips exist on or after ${targetMonth}. Choose ${suggestedNextMonth} or later.`);
        }
        if (candidates.length === 0) {
            return {
                dryRun: false,
                effectiveMonth: targetMonth,
                switchedCount: 0,
                candidates: [],
            };
        }
        await prisma.$transaction(async (tx) => {
            for (const c of candidates) {
                await tx.employee.update({
                    where: { id: c.employeeId },
                    data: {
                        payType: 'daily_wage',
                        payTypeSource: 'auto',
                    },
                });
                await tx.employeePayTypeHistory.create({
                    data: {
                        companyId,
                        employeeId: c.employeeId,
                        payType: 'daily_wage',
                        payTypeSource: 'auto',
                        effectiveFromMonth: targetMonth,
                        changedById: actor?.id || null,
                        reason: `Batch pay-type sync for role "${c.designation}"`,
                    },
                });
            }
            await AuditService.record({
                tx,
                companyId,
                actor: actor ? { id: actor.id, email: actor.email || '' } : undefined,
                event: 'payroll.workers_pay_type_synced',
                category: 'payroll',
                action: 'bulk_sync',
                summary: `Switched ${candidates.length} worker(s) to daily_wage pay effective ${targetMonth}`,
                result: 'success',
                source: 'ui',
                payload: {
                    effectiveMonth: targetMonth,
                    switchedCount: candidates.length,
                    employeeIds: candidates.map((c) => c.employeeId),
                },
            });
        });
        return {
            dryRun: false,
            effectiveMonth: targetMonth,
            switchedCount: candidates.length,
            candidates,
        };
    }
    /**
     * Live preview of all daily-wage workers for a YYYY-MM month using read-only attendance queries
     * and the single pure calculateDailyWagePay function. Never creates attendance or salary rows.
     */
    static async getDailyWagePreview(companyId, periodInput, filters) {
        const normalized = SalaryStructureMonthService.normalizePeriod(periodInput || getCurrentISTPeriodKey());
        const { periodKey, monthIdx, year, monthName } = normalized;
        const formattedMonth = `${monthName} ${year}`;
        const clock = filters?.clock || new Date();
        const policy = await CompanyPolicyService.getWorkerPolicy(companyId);
        const startOfMonth = new Date(Date.UTC(year, monthIdx, 1, 0, 0, 0, 0));
        const endOfMonth = new Date(Date.UTC(year, monthIdx + 1, 0, 23, 59, 59, 999));
        let allEmployees = [];
        try {
            allEmployees = await prisma.employee.findMany({
                where: {
                    companyId,
                    OR: [
                        { status: { in: ['active', 'probation', 'on_leave'] } },
                        { status: { in: ['resigned', 'terminated'] } },
                    ],
                },
                include: {
                    user: { select: { name: true, email: true, avatar: true } },
                    branchRel: true,
                    master: true,
                    shiftRel: true,
                    lifecycleEvents: true,
                    salaryStructure: true,
                    payTypeHistories: {
                        orderBy: [{ effectiveFromMonth: 'desc' }, { createdAt: 'desc' }],
                    },
                },
                orderBy: { employeeCode: 'asc' },
            });
        }
        catch (err) {
            if (isSchemaNotPatchedError(err)) {
                return {
                    periodKey,
                    monthLabel: formattedMonth,
                    isMonthInProgress: periodKey === getCurrentISTPeriodKey(clock),
                    policy,
                    summary: {
                        workerCount: 0,
                        missingWageCount: 0,
                        blockedCount: 0,
                        totalPaidDays: 0,
                        totalEarned: 0,
                        totalPf: 0,
                        totalEsic: 0,
                        totalPt: 0,
                        totalLoanEmi: 0,
                        totalDeductions: 0,
                        totalNet: 0,
                        totalLateMarks: 0,
                        totalLatePenaltyDays: 0,
                        totalMissedPunchOuts: 0,
                    },
                    workers: [],
                    schemaNotPatched: true,
                };
            }
            throw err;
        }
        const dailyWorkers = allEmployees.filter((e) => isEmployedInMonth(e, monthIdx, year) &&
            resolvePayrollEligibility(e, monthIdx, year).isEligibleForRegularPayroll &&
            resolveEffectivePayTypeForMonth(e, periodKey) === 'daily_wage');
        const workerIds = dailyWorkers.map((w) => w.id);
        if (workerIds.length === 0) {
            return {
                periodKey,
                monthLabel: formattedMonth,
                isMonthInProgress: periodKey === getCurrentISTPeriodKey(clock),
                policy,
                summary: {
                    workerCount: 0,
                    missingWageCount: 0,
                    blockedCount: 0,
                    totalPaidDays: 0,
                    totalEarned: 0,
                    totalPf: 0,
                    totalEsic: 0,
                    totalPt: 0,
                    totalLoanEmi: 0,
                    totalDeductions: 0,
                    totalNet: 0,
                    totalLateMarks: 0,
                    totalLatePenaltyDays: 0,
                    totalMissedPunchOuts: 0,
                },
                workers: [],
            };
        }
        const [ratesForAndBeforeMonth, optionsForMonth, attendances, leaves, permissions, holidays, loans, existingPayslips,] = await Promise.all([
            prisma.dailyWageRate.findMany({
                where: {
                    companyId,
                    employeeId: { in: workerIds },
                    periodKey: { lte: periodKey },
                },
                orderBy: [{ periodKey: 'desc' }, { updatedAt: 'desc' }],
            }).catch(() => []),
            prisma.workerPayrollOptions.findMany({
                where: { companyId, periodKey, employeeId: { in: workerIds } },
            }).catch(() => []),
            prisma.attendance.findMany({
                where: {
                    companyId,
                    employeeId: { in: workerIds },
                    date: { gte: startOfMonth, lte: endOfMonth },
                },
            }),
            prisma.leaveRequest.findMany({
                where: {
                    companyId,
                    employeeId: { in: workerIds },
                    status: 'approved',
                    OR: [
                        { startDate: { gte: startOfMonth, lte: endOfMonth } },
                        { endDate: { gte: startOfMonth, lte: endOfMonth } },
                        { AND: [{ startDate: { lte: startOfMonth } }, { endDate: { gte: endOfMonth } }] },
                    ],
                },
            }),
            prisma.attendancePermission.findMany({
                where: {
                    companyId,
                    employeeId: { in: workerIds },
                    status: 'approved',
                    date: { gte: startOfMonth, lte: endOfMonth },
                },
            }).catch(() => []),
            prisma.holiday.findMany({
                where: {
                    companyId,
                    status: 'active',
                    date: { gte: startOfMonth, lte: endOfMonth },
                },
            }),
            prisma.loan.findMany({
                where: {
                    companyId,
                    employeeId: { in: workerIds },
                    OR: [
                        { status: 'active', balanceAmount: { gt: 0 } },
                        {
                            repayments: {
                                some: {
                                    OR: [{ periodKey }, { deductedMonth: formattedMonth }],
                                },
                            },
                        },
                    ],
                },
                include: {
                    repayments: {
                        where: {
                            OR: [{ periodKey }, { deductedMonth: formattedMonth }],
                        },
                    },
                },
            }),
            prisma.payslip.findMany({
                where: {
                    companyId,
                    employeeId: { in: workerIds },
                    year,
                    OR: [{ periodKey }, { month: formattedMonth }],
                },
            }),
        ]);
        // Group maps cleanly
        const currentRateByEmp = new Map();
        const lastKnownRateByEmp = new Map();
        for (const r of ratesForAndBeforeMonth) {
            if (r.periodKey === periodKey) {
                currentRateByEmp.set(r.employeeId, r.ratePerDay);
            }
            else if (!lastKnownRateByEmp.has(r.employeeId)) {
                lastKnownRateByEmp.set(r.employeeId, { ratePerDay: r.ratePerDay, periodKey: r.periodKey });
            }
        }
        const optsByEmp = new Map(optionsForMonth.map((o) => [o.employeeId, o]));
        const payslipByEmp = new Map(existingPayslips.map((p) => [p.employeeId, p]));
        const attByEmp = new Map();
        for (const a of attendances) {
            const list = attByEmp.get(a.employeeId) || [];
            list.push(a);
            attByEmp.set(a.employeeId, list);
        }
        const leavesByEmp = new Map();
        for (const l of leaves) {
            const list = leavesByEmp.get(l.employeeId) || [];
            list.push(l);
            leavesByEmp.set(l.employeeId, list);
        }
        const permsByEmp = new Map();
        for (const p of permissions) {
            const list = permsByEmp.get(p.employeeId) || [];
            list.push(p);
            permsByEmp.set(p.employeeId, list);
        }
        const loansByEmp = new Map();
        const repaymentsByLoanId = new Map();
        for (const l of loans) {
            const list = loansByEmp.get(l.employeeId) || [];
            list.push(l);
            loansByEmp.set(l.employeeId, list);
            if (Array.isArray(l.repayments) && l.repayments.length > 0) {
                const rep = l.repayments[0];
                repaymentsByLoanId.set(l.id, {
                    id: rep.id,
                    amount: Number(rep.amount || 0),
                    status: rep.status || 'recovered',
                });
            }
        }
        let rows = dailyWorkers.map((emp) => {
            const opt = optsByEmp.get(emp.id);
            const slip = payslipByEmp.get(emp.id);
            const exactRate = currentRateByEmp.has(emp.id) ? currentRateByEmp.get(emp.id) : null;
            const lastKnown = lastKnownRateByEmp.get(emp.id) || null;
            const empLoans = loansByEmp.get(emp.id) || [];
            const calc = calculateDailyWagePay({
                employee: emp,
                periodKey,
                attendanceRows: attByEmp.get(emp.id) || [],
                holidays,
                approvedLeaves: leavesByEmp.get(emp.id) || [],
                approvedPermissions: permsByEmp.get(emp.id) || [],
                exitWindow: getEmploymentWindowForMonth(emp, monthIdx, year),
                ratePerDay: exactRate,
                policy,
                options: opt
                    ? {
                        applyPf: opt.applyPf,
                        applyEsic: opt.applyEsic,
                        applyPt: opt.applyPt,
                        recoverLoanEmi: opt.recoverLoanEmi,
                        lateHandling: opt.lateHandling || 'company_default',
                    }
                    : null,
                loans: empLoans,
                existingLoanRepaymentsByLoanId: repaymentsByLoanId,
                statutoryFlags: emp.salaryStructure
                    ? {
                        pfApplicable: emp.salaryStructure.pfApplicable,
                        esicApplicable: emp.salaryStructure.esicApplicable,
                        ptApplicable: emp.salaryStructure.ptApplicable,
                        diwaliBonusApplicable: emp.salaryStructure.diwaliBonusApplicable,
                    }
                    : undefined,
                clock,
            });
            const activeLoansOnly = empLoans.filter((l) => l.status === 'active' || (repaymentsByLoanId.get(l.id)?.status === 'recovered'));
            const totalLoanBal = activeLoansOnly.reduce((s, l) => s + Number(l.balanceAmount || 0), 0);
            const totalLoanEmi = activeLoansOnly.reduce((s, l) => s + Number(l.monthlyEmi || 0), 0);
            const applyPfEff = opt?.applyPf ?? policy.WORKER_DEFAULT_APPLY_PF;
            const applyEsicEff = opt?.applyEsic ?? policy.WORKER_DEFAULT_APPLY_ESIC;
            const applyPtEff = opt?.applyPt ?? policy.WORKER_DEFAULT_APPLY_PT;
            return {
                employeeId: emp.id,
                employeeCode: emp.employeeCode,
                name: emp.user?.name || emp.employeeCode,
                department: emp.department,
                designation: emp.designation,
                branch: emp.branch || 'Head Office',
                workingSite: emp.workingSite || 'Office',
                weeklyOffDay: isWeeklyOffForEmployee(new Date(Date.UTC(year, monthIdx, 1)), emp)
                    ? 'Custom'
                    : (emp.weeklyOff || (emp.workingSite?.toLowerCase().includes('plant') ? 'Wednesday' : 'Sunday')),
                periodKey,
                ratePerDay: exactRate,
                lastKnownRate: lastKnown?.ratePerDay ?? null,
                lastKnownRatePeriod: lastKnown?.periodKey ?? null,
                wageMissing: calc.wageMissing,
                canGenerate: calc.canGenerate,
                payslipId: slip?.id || null,
                payslipStatus: slip?.status || null,
                isPaidLocked: slip?.status === 'paid',
                options: {
                    applyPf: Boolean(applyPfEff),
                    applyEsic: Boolean(applyEsicEff),
                    applyPt: Boolean(applyPtEff),
                    applyPfOverride: opt?.applyPf ?? null,
                    applyEsicOverride: opt?.applyEsic ?? null,
                    applyPtOverride: opt?.applyPt ?? null,
                    recoverLoanEmi: opt?.recoverLoanEmi ?? true,
                    lateHandling: opt?.lateHandling || 'company_default',
                    notes: opt?.notes ?? null,
                },
                hasActiveLoan: activeLoansOnly.length > 0 && (totalLoanBal > 0 || calc.loanEmi > 0),
                activeLoanBalance: totalLoanBal,
                activeLoanMonthlyEmi: totalLoanEmi,
                calculation: calc,
            };
        });
        if (filters?.department && filters.department !== 'all') {
            const dept = filters.department.trim().toLowerCase();
            rows = rows.filter((r) => r.department.trim().toLowerCase() === dept);
        }
        if (filters?.search && filters.search.trim()) {
            const q = filters.search.trim().toLowerCase();
            rows = rows.filter((r) => r.name.toLowerCase().includes(q) ||
                r.employeeCode.toLowerCase().includes(q) ||
                r.designation.toLowerCase().includes(q) ||
                r.department.toLowerCase().includes(q));
        }
        if (filters?.missingWageOnly) {
            rows = rows.filter((r) => r.wageMissing);
        }
        const summary = {
            workerCount: rows.length,
            missingWageCount: rows.filter((r) => r.wageMissing).length,
            blockedCount: rows.filter((r) => !r.canGenerate).length,
            totalPaidDays: Math.round(rows.reduce((s, r) => s + r.calculation.paidDays, 0) * 100) / 100,
            totalEarned: rows.reduce((s, r) => s + r.calculation.earned, 0),
            totalPf: rows.reduce((s, r) => s + r.calculation.pf, 0),
            totalEsic: rows.reduce((s, r) => s + r.calculation.esic, 0),
            totalPt: rows.reduce((s, r) => s + r.calculation.pt, 0),
            totalLoanEmi: rows.reduce((s, r) => s + r.calculation.loanEmi, 0),
            totalDeductions: rows.reduce((s, r) => s + r.calculation.totalDeductions, 0),
            totalNet: rows.reduce((s, r) => s + r.calculation.net, 0),
            totalLateMarks: rows.reduce((s, r) => s + r.calculation.breakdown.lateMarks, 0),
            totalLatePenaltyDays: Math.round(rows.reduce((s, r) => s + r.calculation.breakdown.latePenaltyDays, 0) * 100) / 100,
            totalMissedPunchOuts: rows.reduce((s, r) => s + r.calculation.breakdown.missedPunchOut, 0),
        };
        return {
            periodKey,
            monthLabel: formattedMonth,
            isMonthInProgress: periodKey === getCurrentISTPeriodKey(clock),
            policy,
            summary,
            workers: rows,
        };
    }
    /**
     * Upserts a single worker's daily wage for YYYY-MM with strict range checks (>0, <=100000),
     * paid-payslip immutability check, DailyWageAdjustment history, and AuditLog.
     */
    static async setWorkerWageRate(companyId, employeeId, payload, actor) {
        const { periodKey } = SalaryStructureMonthService.normalizePeriod(payload.periodKey);
        const rate = Number(payload.ratePerDay);
        if (!Number.isFinite(rate) || rate <= 0 || rate > MAX_DAILY_WAGE_RATE) {
            throw new Error(`INVALID_WAGE_RATE: Daily wage must be greater than ₹0 and at most ₹${MAX_DAILY_WAGE_RATE.toLocaleString('en-IN')}.`);
        }
        const emp = await prisma.employee.findFirst({
            where: { companyId, id: employeeId },
            include: { user: { select: { name: true } }, payTypeHistories: true },
        });
        if (!emp)
            throw new Error('EMPLOYEE_NOT_FOUND');
        if (resolveEffectivePayTypeForMonth(emp, periodKey) !== 'daily_wage') {
            throw new Error('NOT_DAILY_WAGE_WORKER: Daily wage rates apply only to daily-wage workers.');
        }
        const monthLabel = formatPeriodKeyToMonthLabel(periodKey);
        const paidSlip = await prisma.payslip.findFirst({
            where: {
                companyId,
                employeeId: emp.id,
                status: 'paid',
                OR: [{ periodKey }, { month: monthLabel }],
            },
        });
        if (paidSlip) {
            throw new Error(`PAYSLIP_ALREADY_PAID: Cannot change wage for ${monthLabel} because payslip is already paid.`);
        }
        const existingRate = await prisma.dailyWageRate.findUnique({
            where: { employeeId_periodKey: { employeeId: emp.id, periodKey } },
        });
        const beforeRate = existingRate?.ratePerDay ?? null;
        const saved = await prisma.$transaction(async (tx) => {
            const rateRow = await tx.dailyWageRate.upsert({
                where: { employeeId_periodKey: { employeeId: emp.id, periodKey } },
                create: {
                    companyId,
                    employeeId: emp.id,
                    periodKey,
                    ratePerDay: rate,
                    setById: actor?.id || null,
                },
                update: {
                    ratePerDay: rate,
                    setById: actor?.id || null,
                },
            });
            await tx.dailyWageAdjustment.create({
                data: {
                    companyId,
                    employeeId: emp.id,
                    periodKey,
                    source: 'manual',
                    beforeRate,
                    afterRate: rate,
                    reason: payload.reason || `Manual daily wage update for ${monthLabel}`,
                    changedById: actor?.id || null,
                },
            });
            await AuditService.record({
                tx,
                companyId,
                actor: actor ? { id: actor.id, email: actor.email || '' } : undefined,
                event: 'daily_wage.rate_updated',
                category: 'payroll',
                action: 'update',
                targetType: 'employee',
                targetId: emp.id,
                targetName: `${emp.user?.name || emp.employeeCode} (${emp.employeeCode})`,
                summary: `Set daily wage for ${emp.user?.name || emp.employeeCode} (${emp.employeeCode}) in ${periodKey}: ${beforeRate ?? 'unset'} -> ₹${rate}`,
                previousState: { periodKey, ratePerDay: beforeRate },
                newState: { periodKey, ratePerDay: rate },
                result: 'success',
                source: 'ui',
            });
            return rateRow;
        });
        return saved;
    }
    /**
     * Bulk sets one daily wage rate across selected daily-wage workers for YYYY-MM.
     */
    static async bulkSetWorkerWageRate(companyId, payload, actor) {
        const { periodKey } = SalaryStructureMonthService.normalizePeriod(payload.periodKey);
        const rate = Number(payload.ratePerDay);
        if (!Number.isFinite(rate) || rate <= 0 || rate > MAX_DAILY_WAGE_RATE) {
            throw new Error(`INVALID_WAGE_RATE: Daily wage must be greater than ₹0 and at most ₹${MAX_DAILY_WAGE_RATE.toLocaleString('en-IN')}.`);
        }
        const ids = Array.from(new Set(payload.employeeIds || [])).filter(Boolean);
        if (ids.length === 0)
            throw new Error('NO_EMPLOYEES_SELECTED');
        let updated = 0;
        let skippedPaid = 0;
        for (const empId of ids) {
            try {
                await this.setWorkerWageRate(companyId, empId, { periodKey, ratePerDay: rate, reason: payload.reason || 'Bulk apply wage to selected workers' }, actor);
                updated++;
            }
            catch (err) {
                if (String(err?.message || '').startsWith('PAYSLIP_ALREADY_PAID')) {
                    skippedPaid++;
                }
                else {
                    throw err;
                }
            }
        }
        return { periodKey, ratePerDay: rate, updatedCount: updated, skippedPaidCount: skippedPaid };
    }
    /**
     * Copies daily wages from the previous calendar month when explicitly requested by HR.
     * Does not seed or infer anything automatically.
     */
    static async copyPreviousMonthWages(companyId, payload, actor) {
        const { periodKey } = SalaryStructureMonthService.normalizePeriod(payload.periodKey);
        const prevKey = getPreviousPeriodKey(periodKey);
        const monthLabel = formatPeriodKeyToMonthLabel(periodKey);
        const employees = await prisma.employee.findMany({
            where: {
                companyId,
                ...(payload.employeeIds?.length ? { id: { in: payload.employeeIds } } : {}),
                status: { in: ['active', 'probation', 'on_leave'] },
            },
            include: { payTypeHistories: true },
        });
        const workers = employees.filter((e) => resolveEffectivePayTypeForMonth(e, periodKey) === 'daily_wage');
        const workerIds = workers.map((w) => w.id);
        if (workerIds.length === 0) {
            return { periodKey, sourcePeriodKey: prevKey, copiedCount: 0, skippedMissingPrevious: 0, skippedExisting: 0, skippedPaid: 0 };
        }
        const [prevRates, curRates, paidSlips] = await Promise.all([
            prisma.dailyWageRate.findMany({ where: { companyId, periodKey: prevKey, employeeId: { in: workerIds } } }),
            prisma.dailyWageRate.findMany({ where: { companyId, periodKey, employeeId: { in: workerIds } } }),
            prisma.payslip.findMany({
                where: { companyId, employeeId: { in: workerIds }, status: 'paid', OR: [{ periodKey }, { month: monthLabel }] },
                select: { employeeId: true },
            }),
        ]);
        const prevMap = new Map(prevRates.map((r) => [r.employeeId, r.ratePerDay]));
        const curMap = new Map(curRates.map((r) => [r.employeeId, r.ratePerDay]));
        const paidSet = new Set(paidSlips.map((p) => p.employeeId));
        let copiedCount = 0;
        let skippedMissingPrevious = 0;
        let skippedExisting = 0;
        let skippedPaid = 0;
        await prisma.$transaction(async (tx) => {
            for (const w of workers) {
                if (paidSet.has(w.id)) {
                    skippedPaid++;
                    continue;
                }
                const prevRate = prevMap.get(w.id);
                if (!prevRate || prevRate <= 0) {
                    skippedMissingPrevious++;
                    continue;
                }
                const existingCur = curMap.get(w.id) ?? null;
                if (existingCur !== null && !payload.overwriteExisting) {
                    skippedExisting++;
                    continue;
                }
                await tx.dailyWageRate.upsert({
                    where: { employeeId_periodKey: { employeeId: w.id, periodKey } },
                    create: { companyId, employeeId: w.id, periodKey, ratePerDay: prevRate, setById: actor?.id || null },
                    update: { ratePerDay: prevRate, setById: actor?.id || null },
                });
                await tx.dailyWageAdjustment.create({
                    data: {
                        companyId,
                        employeeId: w.id,
                        periodKey,
                        source: 'copy_previous',
                        beforeRate: existingCur,
                        afterRate: prevRate,
                        reason: `Copied wage from ${prevKey}`,
                        changedById: actor?.id || null,
                    },
                });
                copiedCount++;
            }
            if (copiedCount > 0) {
                await AuditService.record({
                    tx,
                    companyId,
                    actor: actor ? { id: actor.id, email: actor.email || '' } : undefined,
                    event: 'daily_wage.copied_previous_month',
                    category: 'payroll',
                    action: 'copy_wages',
                    summary: `Copied ${copiedCount} daily wage rate(s) from ${prevKey} to ${periodKey}`,
                    result: 'success',
                    source: 'ui',
                    payload: { sourcePeriodKey: prevKey, periodKey, copiedCount },
                });
            }
        });
        return {
            periodKey,
            sourcePeriodKey: prevKey,
            copiedCount,
            skippedMissingPrevious,
            skippedExisting,
            skippedPaid,
        };
    }
    /**
     * Updates per-worker per-month WorkerPayrollOptions (PF/ESIC/PT/Loan EMI/Late Handling) and AuditLogs changes.
     */
    static async updateWorkerOptions(companyId, employeeId, periodInput, patch, actor) {
        const { periodKey } = SalaryStructureMonthService.normalizePeriod(periodInput);
        const monthLabel = formatPeriodKeyToMonthLabel(periodKey);
        const emp = await prisma.employee.findFirst({
            where: { companyId, id: employeeId },
            include: { user: { select: { name: true } }, payTypeHistories: true },
        });
        if (!emp)
            throw new Error('EMPLOYEE_NOT_FOUND');
        const paidSlip = await prisma.payslip.findFirst({
            where: { companyId, employeeId: emp.id, status: 'paid', OR: [{ periodKey }, { month: monthLabel }] },
        });
        if (paidSlip) {
            throw new Error(`PAYSLIP_ALREADY_PAID: Cannot alter options for ${monthLabel} because payslip is already paid.`);
        }
        const existing = await prisma.workerPayrollOptions.findUnique({
            where: { employeeId_periodKey: { employeeId: emp.id, periodKey } },
        });
        const normalizedLate = patch.lateHandling === 'company_default' ? null : patch.lateHandling;
        const saved = await prisma.workerPayrollOptions.upsert({
            where: { employeeId_periodKey: { employeeId: emp.id, periodKey } },
            create: {
                companyId,
                employeeId: emp.id,
                periodKey,
                applyPf: patch.applyPf !== undefined ? patch.applyPf : null,
                applyEsic: patch.applyEsic !== undefined ? patch.applyEsic : null,
                applyPt: patch.applyPt !== undefined ? patch.applyPt : null,
                recoverLoanEmi: patch.recoverLoanEmi !== undefined ? Boolean(patch.recoverLoanEmi) : true,
                lateHandling: normalizedLate ?? null,
                notes: patch.notes ?? null,
                updatedById: actor?.id || null,
            },
            update: {
                ...(patch.applyPf !== undefined ? { applyPf: patch.applyPf } : {}),
                ...(patch.applyEsic !== undefined ? { applyEsic: patch.applyEsic } : {}),
                ...(patch.applyPt !== undefined ? { applyPt: patch.applyPt } : {}),
                ...(patch.recoverLoanEmi !== undefined ? { recoverLoanEmi: Boolean(patch.recoverLoanEmi) } : {}),
                ...(patch.lateHandling !== undefined ? { lateHandling: normalizedLate ?? null } : {}),
                ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
                updatedById: actor?.id || null,
            },
        });
        await AuditService.record({
            companyId,
            actor: actor ? { id: actor.id, email: actor.email || '' } : undefined,
            event: 'daily_wage.options_updated',
            category: 'payroll',
            action: 'update',
            targetType: 'employee',
            targetId: emp.id,
            targetName: `${emp.user?.name || emp.employeeCode} (${emp.employeeCode})`,
            summary: `Updated deduction/late options for worker ${emp.employeeCode} in ${periodKey}`,
            previousState: existing || null,
            newState: saved,
            result: 'success',
            source: 'ui',
        }).catch(() => { });
        return saved;
    }
    /**
     * Transactional daily-wage payslip generator invoked inside PayrollService.generateMonthlyPayroll
     * (or directly for daily-wage batches). Enforces missing-wage blocking, in-progress confirmation,
     * paid-payslip immutability, additive Payslip compatibility fields, and idempotent LoanRepayment reconciliation.
     */
    static async generateDailyWagePayslipsTx(params) {
        const { tx, companyId, workerRows, periodKey, formattedMonth, year, disburseNow = false, confirmInProgress = false, employeeIds, } = params;
        const targetRows = employeeIds && employeeIds.length > 0
            ? workerRows.filter((r) => employeeIds.includes(r.employeeId))
            : workerRows;
        if (targetRows.length === 0) {
            return { payslips: [], loanDeductionsProcessed: [], skippedPaidCount: 0 };
        }
        // Block generation if ANY non-paid target worker has a missing or invalid wage
        const unpaidRows = targetRows.filter((r) => !r.isPaidLocked);
        const missingWageRows = unpaidRows.filter((r) => !r.canGenerate);
        if (missingWageRows.length > 0) {
            const codes = missingWageRows.slice(0, 10).map((r) => r.employeeCode).join(', ');
            throw new Error(`MISSING_WORKER_WAGE: ${missingWageRows.length} daily-wage worker(s) do not have a valid wage rate entered for ${formattedMonth} (${codes}${missingWageRows.length > 10 ? ', ...' : ''}).`);
        }
        const isMonthInProgress = targetRows.some((r) => r.calculation.isMonthInProgress);
        if (isMonthInProgress && !confirmInProgress && !disburseNow) {
            throw new Error(`CONFIRM_IN_PROGRESS: ${formattedMonth} is still in progress. Explicit confirmation is required before generating payslips.`);
        }
        const existingSlips = await tx.payslip.findMany({
            where: {
                companyId,
                employeeId: { in: targetRows.map((r) => r.employeeId) },
                year,
                OR: [{ periodKey }, { month: formattedMonth }],
            },
        });
        const existingByEmp = new Map(existingSlips.map((s) => [s.employeeId, s]));
        // Fetch live loan objects inside transaction for accurate balance tracking
        const loanIds = Array.from(new Set(targetRows.flatMap((r) => r.calculation.plannedLoanRecoveries.map((p) => p.loanId))));
        const txLoans = loanIds.length > 0
            ? await tx.loan.findMany({ where: { companyId, id: { in: loanIds } } })
            : [];
        const txLoanMap = new Map(txLoans.map((l) => [l.id, l]));
        const generatedPayslips = [];
        const loanDeductionsProcessed = [];
        let skippedPaidCount = 0;
        for (const row of targetRows) {
            const existing = existingByEmp.get(row.employeeId);
            // Hard rule: paid payslips are immutable! Never overwrite!
            if (existing && existing.status === 'paid') {
                skippedPaidCount++;
                generatedPayslips.push(existing);
                continue;
            }
            const calc = row.calculation;
            const bd = calc.breakdown;
            const remarksParts = [
                `Daily wage ₹${calc.ratePerDay}/day × ${calc.paidDays} paid days`,
                `(${bd.present} Present`,
                bd.halfDays > 0 ? `, ${bd.halfDays} Half-Day` : '',
                bd.lateMarks > 0 ? `, ${bd.lateMarks} Late (-${bd.latePenaltyDays}d cut)` : '',
                bd.workedOnHoliday > 0 ? `, ${bd.workedOnHoliday} Worked Holiday` : '',
                bd.holidays > 0 ? `, ${bd.holidays} Holiday unpaid` : '',
                bd.weeklyOffs > 0 ? `, ${bd.weeklyOffs} W/O unpaid` : '',
                bd.leave > 0 ? `, ${bd.leave} Leave` : '',
                bd.absent > 0 ? `, ${bd.absent} Absent` : '',
                `).`,
            ].join('');
            const finalRemarks = calc.isMonthInProgress
                ? `[Generated before month end] ${remarksParts}`
                : remarksParts;
            const payslipData = {
                companyId,
                employeeId: row.employeeId,
                month: formattedMonth,
                year,
                periodKey,
                payType: 'daily_wage',
                dailyWageRate: calc.ratePerDay,
                paidDays: calc.paidDays,
                payBreakdown: {
                    ...bd,
                    deductions: calc.deductions,
                    warnings: calc.warnings,
                    loanStatus: calc.loanStatus,
                },
                // Additive backward-compatible fields for legacy clients & reports
                grossSalary: calc.earned,
                basicSalary: calc.earned,
                hra: 0,
                conveyance: 0,
                specialAllowance: 0,
                advanceBonus: 0,
                overtimePay: 0,
                diwaliBonusPayout: 0,
                totalEarnings: calc.earned,
                pf: calc.pf,
                employerPf: 0,
                esic: calc.esic,
                employerEsic: 0,
                pt: calc.pt,
                tds: 0,
                loanEmi: calc.loanEmi,
                diwaliBonusDeduction: calc.diwaliBonusDeduction,
                bonusProvision: 0,
                lopDeduction: 0,
                gratuity: 0,
                totalDeductions: calc.totalDeductions,
                netSalary: calc.net,
                monthlyCtc: null,
                workingDays: bd.employedDays || bd.totalDaysInMonth,
                unpaidDays: Math.round(bd.absent + bd.latePenaltyDays),
                remarks: finalRemarks,
                status: disburseNow ? 'paid' : 'processed',
                paidOn: disburseNow ? getISTDateString() : null,
            };
            let payslip;
            if (existing) {
                payslip = await tx.payslip.update({
                    where: { id: existing.id },
                    data: payslipData,
                });
            }
            else {
                payslip = await tx.payslip.create({ data: payslipData });
            }
            // Reconcile loan instalments inside the same transaction
            for (const plan of calc.plannedLoanRecoveries) {
                const liveLoan = txLoanMap.get(plan.loanId);
                if (!liveLoan)
                    continue;
                const desiredAction = plan.status === 'recovered'
                    ? 'recover'
                    : plan.status === 'deferred'
                        ? 'defer'
                        : 'skip_zero_earned';
                const outcome = await reconcileLoanRepaymentForPayslip({
                    tx,
                    loan: liveLoan,
                    payslipId: payslip.id,
                    periodKey,
                    formattedMonth,
                    desiredAction,
                    desiredAmount: plan.recoveredAmount,
                });
                // Keep txLoanMap coherent if an employee somehow has multiple plans cleanly
                liveLoan.balanceAmount = outcome.newBalance;
                if (outcome.recoveredAmount > 0) {
                    loanDeductionsProcessed.push({
                        employeeCode: row.employeeCode,
                        employeeName: row.name,
                        loanId: liveLoan.id,
                        deductedEmi: outcome.recoveredAmount,
                        remainingBalance: outcome.newBalance,
                    });
                }
            }
            generatedPayslips.push(payslip);
        }
        return { payslips: generatedPayslips, loanDeductionsProcessed, skippedPaidCount };
    }
}
