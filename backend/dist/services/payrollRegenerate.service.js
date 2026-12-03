import { prisma } from '../config/prisma.js';
import { logger } from '../utils/logger.js';
import { SalaryStructureMonthService } from './salaryStructureMonth.service.js';
import { DailyWagePayrollService } from './dailyWagePayroll.service.js';
import { reconcileLoanRepaymentForPayslip } from './payrollLoan.helper.js';
import { resolvePayrollEligibility, getEmploymentWindowForMonth, } from '../utils/employmentWindow.js';
import { isAlwaysPresentEmployee } from '../utils/attendanceResolver.js';
import { isWeeklyOffForEmployee } from '../utils/weeklyOff.js';
import { isLeaveWithoutPay } from '../utils/leaveValidator.js';
import { resolveEffectivePayTypeForMonth } from '../utils/workerPolicy.js';
const activeRegenerationLocks = new Set();
export class PayrollRegenerateService {
    /**
     * Dry-run preview of regenerating payslips for a given month/year using latest
     * approved Spine overrides, SalaryStructure, Attendance, Loans, and F&F rules.
     * Performs ZERO database writes.
     */
    static async previewRegeneration(companyId, monthInput, yearInput) {
        const normalized = SalaryStructureMonthService.normalizePeriod(typeof monthInput === 'number'
            ? `${yearInput}-${String(monthInput).padStart(2, '0')}`
            : `${monthInput} ${yearInput}`);
        const { periodKey, monthIdx, year, monthName } = normalized;
        const formattedMonth = `${monthName} ${year}`;
        const totalDaysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
        const startOfMonth = new Date(Date.UTC(year, monthIdx, 1, 0, 0, 0, 0));
        const endOfMonth = new Date(Date.UTC(year, monthIdx + 1, 0, 23, 59, 59, 999));
        const [allEmployees, existingPayslips, periodOverrides, holidays, monthAttendances, monthLeaves, activeLoans, dwPreview,] = await Promise.all([
            prisma.employee.findMany({
                where: { companyId },
                include: {
                    user: { select: { name: true, email: true } },
                    salaryStructure: true,
                    lifecycleEvents: { orderBy: { createdAt: 'desc' } },
                    payTypeHistories: { orderBy: [{ effectiveFromMonth: 'desc' }, { createdAt: 'desc' }] },
                    dailyWageRates: { where: { periodKey } },
                    salaryStructureMonths: { where: { periodKey } },
                },
                orderBy: { employeeCode: 'asc' },
            }),
            prisma.payslip.findMany({
                where: { companyId, periodKey },
                orderBy: { createdAt: 'desc' },
            }),
            prisma.payrollPeriodOverride.findMany({
                where: { companyId, periodKey },
            }),
            prisma.holiday.findMany({
                where: { companyId, date: { gte: startOfMonth, lte: endOfMonth } },
            }),
            prisma.attendance.findMany({
                where: { companyId, date: { gte: startOfMonth, lte: endOfMonth } },
            }),
            prisma.leaveRequest.findMany({
                where: {
                    companyId,
                    status: 'approved',
                    startDate: { lte: endOfMonth },
                    endDate: { gte: startOfMonth },
                },
            }),
            prisma.loan.findMany({
                where: {
                    companyId,
                    OR: [
                        { status: 'active' },
                        { repayments: { some: { periodKey } } },
                    ],
                },
                include: { repayments: { where: { periodKey } } },
            }),
            DailyWagePayrollService.getDailyWagePreview(companyId, periodKey).catch(() => null),
        ]);
        const slipByEmp = new Map();
        for (const p of existingPayslips) {
            if (!slipByEmp.has(p.employeeId))
                slipByEmp.set(p.employeeId, p);
        }
        const ovByEmp = new Map(periodOverrides.map((o) => [o.employeeId, o]));
        const dwByEmp = new Map((dwPreview?.workers || []).map((w) => [w.employeeId, w]));
        const attByEmp = new Map();
        for (const a of monthAttendances) {
            const list = attByEmp.get(a.employeeId) || [];
            list.push(a);
            attByEmp.set(a.employeeId, list);
        }
        const leavesByEmp = new Map();
        for (const l of monthLeaves) {
            const list = leavesByEmp.get(l.employeeId) || [];
            list.push(l);
            leavesByEmp.set(l.employeeId, list);
        }
        const loansByEmp = new Map();
        for (const l of activeLoans) {
            const list = loansByEmp.get(l.employeeId) || [];
            list.push(l);
            loansByEmp.set(l.employeeId, list);
        }
        const holidayDateSet = new Set(holidays.map((h) => new Date(h.date).toISOString().slice(0, 10)));
        const rows = [];
        let eligibleCount = 0;
        let willRegenerateCount = 0;
        let newlyIncludedResignedCount = 0;
        let excludedCount = 0;
        let paidLockedSkippedCount = 0;
        let loanUpdatesCount = 0;
        let attendanceUpdatesCount = 0;
        let salaryUpdatesCount = 0;
        let missingSpineCount = 0;
        const oldTotals = { gross: 0, deductions: 0, net: 0 };
        const newTotals = { gross: 0, deductions: 0, net: 0 };
        for (const emp of allEmployees) {
            const name = emp.user?.name || emp.employeeCode;
            const effectivePayType = resolveEffectivePayTypeForMonth(emp, periodKey);
            const elig = resolvePayrollEligibility(emp, monthIdx, year);
            const empWindow = getEmploymentWindowForMonth(emp, monthIdx, year);
            const oldSlip = slipByEmp.get(emp.id) || null;
            const ov = ovByEmp.get(emp.id) || null;
            const oldGross = oldSlip ? Number(oldSlip.grossSalary || 0) : 0;
            const oldDeductions = oldSlip ? Number(oldSlip.totalDeductions || 0) : 0;
            const oldLoanEmi = oldSlip ? Number(oldSlip.loanEmi || 0) : 0;
            const oldSalaryAdvance = oldSlip ? Number(oldSlip.salaryAdvance || 0) : 0;
            const oldNet = oldSlip ? Number(oldSlip.netSalary || 0) : 0;
            if (oldSlip) {
                oldTotals.gross += oldGross;
                oldTotals.deductions += oldDeductions;
                oldTotals.net += oldNet;
            }
            // 1. Paid / Locked guard (never overwrite)
            if (oldSlip && oldSlip.status === 'paid') {
                paidLockedSkippedCount++;
                eligibleCount++;
                newTotals.gross += oldGross;
                newTotals.deductions += oldDeductions;
                newTotals.net += oldNet;
                rows.push({
                    employeeId: emp.id,
                    employeeCode: emp.employeeCode,
                    name,
                    payType: effectivePayType,
                    employeeStatus: emp.status,
                    lastWorkingDate: elig.lastWorkingDate,
                    spineReference: ov ? ((effectivePayType === 'daily_wage' ? ov.dailyWageRate : ov.grossSalary) ?? 0) : 0,
                    paidDays: Number(oldSlip.paidDays ?? 0),
                    absentDays: Number(oldSlip.unpaidDays || 0),
                    workingDays: Number(oldSlip.workingDays || totalDaysInMonth),
                    oldPayslipId: oldSlip.id,
                    oldStatus: oldSlip.status,
                    oldGross,
                    oldDeductions,
                    oldLoanEmi,
                    oldSalaryAdvance,
                    oldNet,
                    newGross: oldGross,
                    newBasic: Number(oldSlip.basicSalary || 0),
                    newHra: Number(oldSlip.hra || 0),
                    newAllowances: Number(oldSlip.conveyance || 0) + Number(oldSlip.specialAllowance || 0),
                    newPf: Number(oldSlip.pf || 0),
                    newEmployerPf: Number(oldSlip.employerPf || 0),
                    newEsic: Number(oldSlip.esic || 0),
                    newEmployerEsic: Number(oldSlip.employerEsic || 0),
                    newPt: Number(oldSlip.pt || 0),
                    newTds: Number(oldSlip.tds || 0),
                    newOtherDeductions: Number(oldSlip.otherDeductions || 0),
                    newLoanEmi: oldLoanEmi,
                    newSalaryAdvance: oldSalaryAdvance,
                    newLopDeduction: Number(oldSlip.lopDeduction || 0),
                    newDeductions: oldDeductions,
                    newNet: oldNet,
                    newStatus: oldSlip.status,
                    netDifference: 0,
                    grossDifference: 0,
                    status: 'Paid / Locked',
                    willUpdate: false,
                    reason: 'Payslip already paid/locked — preserved',
                    remarks: oldSlip.remarks || 'Paid payslip preserved',
                    plannedLoans: [],
                    structureSnapshot: {},
                });
                continue;
            }
            // 2. Eligibility check
            if (!elig.isEligibleForRegularPayroll || !empWindow.isEmployedInMonth || empWindow.employedDays <= 0) {
                excludedCount++;
                rows.push({
                    employeeId: emp.id,
                    employeeCode: emp.employeeCode,
                    name,
                    payType: effectivePayType,
                    employeeStatus: emp.status,
                    lastWorkingDate: elig.lastWorkingDate,
                    spineReference: 0,
                    paidDays: 0,
                    absentDays: 0,
                    workingDays: totalDaysInMonth,
                    oldPayslipId: oldSlip?.id || null,
                    oldStatus: oldSlip?.status || null,
                    oldGross,
                    oldDeductions,
                    oldLoanEmi,
                    oldSalaryAdvance,
                    oldNet,
                    newGross: 0,
                    newBasic: 0,
                    newHra: 0,
                    newAllowances: 0,
                    newPf: 0,
                    newEmployerPf: 0,
                    newEsic: 0,
                    newEmployerEsic: 0,
                    newPt: 0,
                    newTds: 0,
                    newOtherDeductions: 0,
                    newLoanEmi: 0,
                    newSalaryAdvance: 0,
                    newLopDeduction: 0,
                    newDeductions: 0,
                    newNet: 0,
                    newStatus: 'excluded',
                    netDifference: -oldNet,
                    grossDifference: -oldGross,
                    status: 'Not Eligible',
                    willUpdate: false,
                    reason: elig.reason,
                    remarks: elig.reason,
                    plannedLoans: [],
                    structureSnapshot: {},
                });
                continue;
            }
            eligibleCount++;
            const isFnfCase = !isAlwaysPresentEmployee(emp) &&
                (empWindow.isExitMonth || elig.category === 'resigned_during_period' || elig.category === 'pending_fnf');
            if (isFnfCase && (!oldSlip || oldSlip.netSalary === 0)) {
                newlyIncludedResignedCount++;
            }
            const empLoans = loansByEmp.get(emp.id) || [];
            // 3. Daily Wage Worker path
            if (effectivePayType === 'daily_wage') {
                const dw = dwByEmp.get(emp.id);
                const ratePerDay = ov?.dailyWageRate || dw?.ratePerDay || emp.dailyWageRates[0]?.ratePerDay || 0;
                if (!ratePerDay || ratePerDay <= 0 || dw?.wageMissing) {
                    missingSpineCount++;
                    rows.push({
                        employeeId: emp.id,
                        employeeCode: emp.employeeCode,
                        name,
                        payType: 'daily_wage',
                        employeeStatus: emp.status,
                        lastWorkingDate: elig.lastWorkingDate,
                        spineReference: 0,
                        paidDays: dw?.calculation?.paidDays || 0,
                        absentDays: dw?.calculation?.breakdown?.absent || 0,
                        workingDays: totalDaysInMonth,
                        oldPayslipId: oldSlip?.id || null,
                        oldStatus: oldSlip?.status || null,
                        oldGross,
                        oldDeductions,
                        oldLoanEmi,
                        oldSalaryAdvance,
                        oldNet,
                        newGross: oldGross,
                        newBasic: oldGross,
                        newHra: 0,
                        newAllowances: 0,
                        newPf: 0,
                        newEmployerPf: 0,
                        newEsic: 0,
                        newEmployerEsic: 0,
                        newPt: 0,
                        newTds: 0,
                        newOtherDeductions: 0,
                        newLoanEmi: oldLoanEmi,
                        newSalaryAdvance: oldSalaryAdvance,
                        newLopDeduction: 0,
                        newDeductions: oldDeductions,
                        newNet: oldNet,
                        newStatus: oldSlip?.status || 'wage_missing',
                        netDifference: 0,
                        grossDifference: 0,
                        status: 'Missing Spine Data',
                        willUpdate: false,
                        reason: 'Daily wage rate missing for November 2026',
                        remarks: 'Daily wage rate missing',
                        plannedLoans: [],
                        structureSnapshot: {},
                    });
                    continue;
                }
                const empAtts = attByEmp.get(emp.id) || [];
                const latestAttUpd = empAtts.reduce((m, a) => (a.updatedAt > m ? a.updatedAt : m), new Date(0));
                const attUpdatedAfterOv = Boolean(ov && latestAttUpd > ov.updatedAt);
                const paidDays = ov && !attUpdatedAfterOv ? ov.paidDays : (dw?.calculation?.paidDays ?? 0);
                const absentDays = ov && !attUpdatedAfterOv ? ov.absentDays : (dw?.calculation?.breakdown?.absent ?? 0);
                const newGross = ov && !attUpdatedAfterOv ? ov.grossSalary : Math.round(paidDays * ratePerDay);
                const newPf = ov ? ov.pf : (dw?.calculation?.pf || 0);
                const newEsic = ov ? ov.esic : (dw?.calculation?.esic || 0);
                const newPt = ov ? ov.pt : (dw?.calculation?.pt || 0);
                const newOtherDeductions = ov ? ov.otherDeductions : 0;
                const newSalaryAdvance = ov ? ov.salaryAdvance : 0;
                // Loan EMI: avoid double-deducting if Spine already put the loan amount into otherDeductions
                let newLoanEmi = ov ? ov.loanEmi : 0;
                const plannedLoans = [];
                let remainingDisposable = Math.max(0, newGross - (newPf + newEsic + newPt + newOtherDeductions + newSalaryAdvance));
                for (const l of empLoans) {
                    const existingRep = l.repayments[0];
                    const prevRec = existingRep && existingRep.status === 'recovered' ? Number(existingRep.amount || 0) : 0;
                    const effBal = Math.max(0, Number(l.balanceAmount || 0) + prevRec);
                    const alreadyInSpineOther = Boolean(ov && ov.loanEmi === 0 && (ov.otherDeductions + ov.salaryAdvance) >= l.monthlyEmi && l.monthlyEmi > 0);
                    if (effBal > 0 && remainingDisposable > 0 && !alreadyInSpineOther) {
                        const emi = Math.min(l.monthlyEmi, effBal, remainingDisposable);
                        if (newLoanEmi === 0 || !ov) {
                            newLoanEmi += emi;
                        }
                        remainingDisposable = Math.max(0, remainingDisposable - emi);
                        plannedLoans.push({ loanId: l.id, emi });
                    }
                    else if (alreadyInSpineOther) {
                        // Track repayment reconciliation if Spine captured it in otherDeductions
                        plannedLoans.push({ loanId: l.id, emi: Math.min(l.monthlyEmi, effBal) });
                    }
                }
                const newDeductions = newPf + newEsic + newPt + newOtherDeductions + newSalaryAdvance + newLoanEmi;
                const newNet = Math.max(0, Math.round(newGross - newDeductions));
                if (newGross === 0 && !oldSlip) {
                    excludedCount++;
                    rows.push({
                        employeeId: emp.id,
                        employeeCode: emp.employeeCode,
                        name,
                        payType: 'daily_wage',
                        employeeStatus: emp.status,
                        lastWorkingDate: elig.lastWorkingDate,
                        spineReference: ratePerDay,
                        paidDays,
                        absentDays,
                        workingDays: totalDaysInMonth,
                        oldPayslipId: null,
                        oldStatus: null,
                        oldGross: 0,
                        oldDeductions: 0,
                        oldLoanEmi: 0,
                        oldSalaryAdvance: 0,
                        oldNet: 0,
                        newGross: 0,
                        newBasic: 0,
                        newHra: 0,
                        newAllowances: 0,
                        newPf: 0,
                        newEmployerPf: 0,
                        newEsic: 0,
                        newEmployerEsic: 0,
                        newPt: 0,
                        newTds: 0,
                        newOtherDeductions: 0,
                        newLoanEmi: 0,
                        newSalaryAdvance: 0,
                        newLopDeduction: 0,
                        newDeductions: 0,
                        newNet: 0,
                        newStatus: 'skipped',
                        netDifference: 0,
                        grossDifference: 0,
                        status: 'Not Eligible',
                        willUpdate: false,
                        reason: '0 earned days in November 2026 — avoiding ₹0 payslip',
                        remarks: '0 earned days',
                        plannedLoans: [],
                        structureSnapshot: {},
                    });
                    continue;
                }
                const loanChanged = newLoanEmi !== oldLoanEmi || (plannedLoans.length > 0 && empLoans.some((l) => l.repayments.length === 0));
                const attChanged = Boolean(oldSlip && Math.abs(paidDays - Number(oldSlip.paidDays ?? paidDays)) > 0.01);
                const hasDiff = !oldSlip ||
                    Math.abs(newGross - oldGross) > 0.5 ||
                    Math.abs(newDeductions - oldDeductions) > 0.5 ||
                    Math.abs(newNet - oldNet) > 0.5 ||
                    loanChanged ||
                    attChanged;
                let rowStatus = 'Ready to Regenerate';
                if (isFnfCase)
                    rowStatus = 'Full & Final Pending';
                else if (loanChanged)
                    rowStatus = 'Loan Updated';
                else if (attChanged)
                    rowStatus = 'Attendance Updated';
                if (loanChanged)
                    loanUpdatesCount++;
                if (attChanged)
                    attendanceUpdatesCount++;
                if (hasDiff)
                    willRegenerateCount++;
                newTotals.gross += newGross;
                newTotals.deductions += newDeductions;
                newTotals.net += newNet;
                rows.push({
                    employeeId: emp.id,
                    employeeCode: emp.employeeCode,
                    name,
                    payType: 'daily_wage',
                    employeeStatus: emp.status,
                    lastWorkingDate: elig.lastWorkingDate,
                    spineReference: ratePerDay,
                    paidDays,
                    absentDays,
                    workingDays: totalDaysInMonth,
                    oldPayslipId: oldSlip?.id || null,
                    oldStatus: oldSlip?.status || null,
                    oldGross,
                    oldDeductions,
                    oldLoanEmi,
                    oldSalaryAdvance,
                    oldNet,
                    newGross,
                    newBasic: newGross,
                    newHra: 0,
                    newAllowances: 0,
                    newPf,
                    newEmployerPf: 0,
                    newEsic,
                    newEmployerEsic: 0,
                    newPt,
                    newTds: 0,
                    newOtherDeductions,
                    newLoanEmi,
                    newSalaryAdvance,
                    newLopDeduction: 0,
                    newDeductions,
                    newNet,
                    newStatus: isFnfCase ? 'fnf_pending' : 'processed',
                    netDifference: newNet - oldNet,
                    grossDifference: newGross - oldGross,
                    status: rowStatus,
                    willUpdate: hasDiff,
                    reason: hasDiff
                        ? `${!oldSlip ? 'New payslip' : 'Recalculated'}${loanChanged ? ' (loan reconciled)' : ''}${attChanged ? ' (attendance updated)' : ''}`
                        : 'No changes detected',
                    remarks: `Daily wage ₹${ratePerDay}/day × ${paidDays} paid days`,
                    plannedLoans,
                    structureSnapshot: { payType: 'daily_wage', dailyWageRate: ratePerDay },
                });
                continue;
            }
            // 4. Monthly Staff path
            const ss = emp.salaryStructure;
            const ms = emp.salaryStructureMonths[0] || null;
            const empAtts = attByEmp.get(emp.id) || [];
            const empLeaves = leavesByEmp.get(emp.id) || [];
            const latestAttUpd = empAtts.reduce((m, a) => (a.updatedAt > m ? a.updatedAt : m), new Date(0));
            const ssUpdMs = ss?.updatedAt ? new Date(ss.updatedAt).getTime() : 0;
            const msUpdMs = ms?.updatedAt ? new Date(ms.updatedAt).getTime() : 0;
            const ovUpdMs = ov?.updatedAt ? new Date(ov.updatedAt).getTime() : 0;
            const isZeroFnfOverride = Boolean(ov && ov.isFnf && ov.grossSalary === 0 && ov.netSalary === 0 && ov.paidDays === 0);
            const salaryUpdatedAfterOv = Boolean(ov && (ssUpdMs > ovUpdMs || msUpdMs > ovUpdMs));
            const attUpdatedAfterOv = Boolean(ov && latestAttUpd.getTime() > ovUpdMs);
            const useOverrideDirect = Boolean(ov && !isZeroFnfOverride && !salaryUpdatedAfterOv && !attUpdatedAfterOv && !isFnfCase);
            const isExec = isAlwaysPresentEmployee(emp);
            const scheduledDays = empWindow.employedDays;
            const empEffectiveStart = new Date(Date.UTC(year, monthIdx, empWindow.firstPaidDay, 0, 0, 0, 0));
            const empEffectiveEnd = new Date(Date.UTC(year, monthIdx, empWindow.lastPaidDay, 23, 59, 59, 999));
            // Compute attendance within employment window
            let presentDays = 0;
            let lateDays = 0;
            let halfDays = 0;
            let holidayAttDays = 0;
            let absentAttDays = 0;
            const attendedDates = new Set();
            const paidOnLeaveAttDates = new Set();
            for (const a of empAtts) {
                const d = new Date(a.date);
                if (d < empEffectiveStart || d > empEffectiveEnd)
                    continue;
                const dStr = d.toISOString().slice(0, 10);
                const isPendingReg = a.regularizationStatus === 'pending';
                if ((a.status === 'present' || a.status === 'late' || a.status === 'half_day' || a.status === 'holiday') && !isPendingReg) {
                    attendedDates.add(dStr);
                }
                if (a.status === 'present' && !isPendingReg)
                    presentDays++;
                else if (a.status === 'late' && !isPendingReg)
                    lateDays++;
                else if (a.status === 'half_day')
                    halfDays++;
                else if (a.status === 'holiday')
                    holidayAttDays++;
                else if (a.status === 'absent')
                    absentAttDays++;
                else if (a.status === 'on_leave' && !isPendingReg) {
                    const loc = (a.location || '').toLowerCase();
                    if (!isLeaveWithoutPay(a.regularizationReason) && !loc.includes('lwp')) {
                        paidOnLeaveAttDates.add(dStr);
                    }
                }
            }
            let paidLeaveDays = 0;
            const countedPaidLeaveDates = new Set();
            for (const l of empLeaves) {
                if (isLeaveWithoutPay(l.type))
                    continue;
                const cur = new Date(Math.max(new Date(l.startDate).getTime(), empEffectiveStart.getTime()));
                const end = new Date(Math.min(new Date(l.endDate).getTime(), empEffectiveEnd.getTime()));
                while (cur <= end) {
                    const dStr = cur.toISOString().slice(0, 10);
                    if (!isWeeklyOffForEmployee(cur, emp) && !holidayDateSet.has(dStr) && !attendedDates.has(dStr)) {
                        paidLeaveDays += typeof l.days === 'number' && l.days < 1 ? l.days : 1;
                        countedPaidLeaveDates.add(dStr);
                    }
                    cur.setUTCDate(cur.getUTCDate() + 1);
                }
            }
            for (const dStr of paidOnLeaveAttDates) {
                const dt = new Date(`${dStr}T00:00:00Z`);
                if (!countedPaidLeaveDates.has(dStr) && !isWeeklyOffForEmployee(dt, emp) && !holidayDateSet.has(dStr) && !attendedDates.has(dStr)) {
                    paidLeaveDays++;
                }
            }
            let applicableHolidays = 0;
            for (const hStr of holidayDateSet) {
                const hDate = new Date(`${hStr}T00:00:00Z`);
                if (hDate >= empEffectiveStart && hDate <= empEffectiveEnd && !attendedDates.has(hStr) && !isWeeklyOffForEmployee(hDate, emp)) {
                    applicableHolidays++;
                }
            }
            let applicableWeeklyOffs = 0;
            for (let d = empWindow.firstPaidDay; d <= empWindow.lastPaidDay; d++) {
                const dt = new Date(Date.UTC(year, monthIdx, d));
                if (isWeeklyOffForEmployee(dt, emp))
                    applicableWeeklyOffs++;
            }
            let paidDays;
            let unpaidDays;
            if (isExec) {
                paidDays = totalDaysInMonth;
                unpaidDays = 0;
            }
            else if (useOverrideDirect && ov) {
                paidDays = ov.paidDays;
                unpaidDays = Math.max(0, ov.absentDays + ov.unpaidLeaveDays);
            }
            else if (empAtts.length > 0) {
                const dutyCredits = presentDays + lateDays + halfDays * 0.5 + holidayAttDays + applicableHolidays + paidLeaveDays + applicableWeeklyOffs;
                paidDays = Math.max(0, Math.min(scheduledDays, Math.round(dutyCredits * 10) / 10));
                unpaidDays = Math.max(0, Math.round((scheduledDays - paidDays) * 10) / 10);
            }
            else {
                paidDays = scheduledDays;
                unpaidDays = 0;
            }
            if (useOverrideDirect && ov) {
                // Reconcile loans even when using Spine override
                let newLoanEmi = ov.loanEmi;
                const plannedLoans = [];
                for (const l of empLoans) {
                    const existingRep = l.repayments[0];
                    const prevRec = existingRep && existingRep.status === 'recovered' ? Number(existingRep.amount || 0) : 0;
                    const effBal = Math.max(0, Number(l.balanceAmount || 0) + prevRec);
                    if (effBal > 0) {
                        const emi = Math.min(l.monthlyEmi, effBal);
                        if (ov.loanEmi === 0) {
                            newLoanEmi += emi;
                        }
                        plannedLoans.push({ loanId: l.id, emi });
                    }
                }
                const extraLoanDelta = newLoanEmi - ov.loanEmi;
                const newDeductions = ov.totalDeductions + extraLoanDelta;
                const newNet = Math.max(0, Math.round(ov.netSalary - extraLoanDelta));
                const loanChanged = newLoanEmi !== oldLoanEmi || (plannedLoans.length > 0 && empLoans.some((l) => l.repayments.length === 0));
                const hasDiff = !oldSlip ||
                    Math.abs(ov.grossSalary - oldGross) > 0.5 ||
                    Math.abs(newDeductions - oldDeductions) > 0.5 ||
                    Math.abs(newNet - oldNet) > 0.5 ||
                    loanChanged;
                if (loanChanged)
                    loanUpdatesCount++;
                if (hasDiff)
                    willRegenerateCount++;
                newTotals.gross += ov.grossSalary;
                newTotals.deductions += newDeductions;
                newTotals.net += newNet;
                rows.push({
                    employeeId: emp.id,
                    employeeCode: emp.employeeCode,
                    name,
                    payType: 'monthly',
                    employeeStatus: emp.status,
                    lastWorkingDate: elig.lastWorkingDate,
                    spineReference: ov.grossSalary,
                    paidDays: ov.paidDays,
                    absentDays: ov.absentDays,
                    workingDays: Math.round(ov.workingDays || totalDaysInMonth),
                    oldPayslipId: oldSlip?.id || null,
                    oldStatus: oldSlip?.status || null,
                    oldGross,
                    oldDeductions,
                    oldLoanEmi,
                    oldSalaryAdvance,
                    oldNet,
                    newGross: ov.grossSalary,
                    newBasic: ov.basicSalary,
                    newHra: ov.hra,
                    newAllowances: ov.otherAllowance,
                    newPf: ov.pf,
                    newEmployerPf: ov.employerPf,
                    newEsic: ov.esic,
                    newEmployerEsic: ov.employerEsic,
                    newPt: ov.pt,
                    newTds: ov.tds,
                    newOtherDeductions: ov.otherDeductions,
                    newLoanEmi,
                    newSalaryAdvance: ov.salaryAdvance,
                    newLopDeduction: 0,
                    newDeductions,
                    newNet,
                    newStatus: 'processed',
                    netDifference: newNet - oldNet,
                    grossDifference: ov.grossSalary - oldGross,
                    status: loanChanged ? 'Loan Updated' : 'Ready to Regenerate',
                    willUpdate: hasDiff,
                    reason: hasDiff ? (loanChanged ? 'Loan repayment schedule reconciled' : 'Matches approved Staff Spine') : 'Up to date with Staff Spine',
                    remarks: `Reconciled from Staff Salary Spine (${ov.paidDays} paid days)`,
                    plannedLoans,
                    structureSnapshot: { source: 'staff_spine' },
                });
                continue;
            }
            // Live recalculation from SalaryStructure / MonthStructure + Attendance + Loans + F&F
            if (!ss && !ms) {
                missingSpineCount++;
                rows.push({
                    employeeId: emp.id,
                    employeeCode: emp.employeeCode,
                    name,
                    payType: 'monthly',
                    employeeStatus: emp.status,
                    lastWorkingDate: elig.lastWorkingDate,
                    spineReference: 0,
                    paidDays,
                    absentDays: unpaidDays,
                    workingDays: totalDaysInMonth,
                    oldPayslipId: oldSlip?.id || null,
                    oldStatus: oldSlip?.status || null,
                    oldGross,
                    oldDeductions,
                    oldLoanEmi,
                    oldSalaryAdvance,
                    oldNet,
                    newGross: oldGross,
                    newBasic: 0,
                    newHra: 0,
                    newAllowances: 0,
                    newPf: 0,
                    newEmployerPf: 0,
                    newEsic: 0,
                    newEmployerEsic: 0,
                    newPt: 0,
                    newTds: 0,
                    newOtherDeductions: 0,
                    newLoanEmi: oldLoanEmi,
                    newSalaryAdvance: oldSalaryAdvance,
                    newLopDeduction: 0,
                    newDeductions: oldDeductions,
                    newNet: oldNet,
                    newStatus: 'missing_structure',
                    netDifference: 0,
                    grossDifference: 0,
                    status: 'Missing Spine Data',
                    willUpdate: false,
                    reason: 'No SalaryStructure or Spine override found',
                    remarks: 'Missing salary structure',
                    plannedLoans: [],
                    structureSnapshot: {},
                });
                continue;
            }
            const resolvedStruct = await SalaryStructureMonthService.getStructureForMonth(companyId, emp.id, periodKey).catch(() => null);
            const rawGross = Number(ss?.grossSalary ?? resolvedStruct?.grossSalary ?? ms?.grossSalary ?? 0);
            const rawBasic = Number(ss?.basicSalary ?? resolvedStruct?.basicDa ?? ms?.basicDa ?? 0);
            const rawHra = Number(ss?.hra ?? resolvedStruct?.hra ?? ms?.hra ?? 0);
            const rawConv = Number(ss?.conveyance ?? resolvedStruct?.conveyance ?? ms?.conveyance ?? 0);
            const rawSpec = Number(ss?.specialAllowance ?? resolvedStruct?.specialAllowance ?? ms?.specialAllowance ?? 0);
            const ratio = totalDaysInMonth > 0 ? Math.max(0, Math.min(1, paidDays / totalDaysInMonth)) : 0;
            const joinDeductionRatio = empWindow.isJoinMonth && !isFnfCase && !isExec && scheduledDays < totalDaysInMonth && totalDaysInMonth > 0
                ? scheduledDays / totalDaysInMonth
                : 1;
            const exitDeductionRatio = isFnfCase && !isExec && scheduledDays < totalDaysInMonth && totalDaysInMonth > 0
                ? scheduledDays / totalDaysInMonth
                : 1;
            const statDeductionRatio = joinDeductionRatio * exitDeductionRatio;
            const newBasic = isFnfCase ? Math.round(rawBasic * ratio) : rawBasic;
            const newHra = isFnfCase ? Math.round(rawHra * ratio) : rawHra;
            const newAllowances = isFnfCase ? Math.round((rawConv + rawSpec) * ratio) : (rawConv + rawSpec);
            const newGross = isFnfCase ? Math.round(rawGross * ratio) : rawGross;
            const perDayWage = rawGross / totalDaysInMonth;
            const unworkedNonEmployed = isExec ? 0 : totalDaysInMonth - scheduledDays;
            const newLopDeduction = isExec || isFnfCase ? 0 : Math.round(perDayWage * (unpaidDays + unworkedNonEmployed));
            const basePf = ss?.pfApplicable === false ? 0 : Number(resolvedStruct?.pfEmployee ?? ms?.pfEmployee ?? (ss?.pfType === 'percentage' ? Math.round((rawBasic * Number(ss?.pfValue || 0)) / 100) : ss?.pfValue) ?? 0);
            const baseEmployerPf = ss?.employerPfApplicable === false ? 0 : Number(resolvedStruct?.pfEmployer ?? ms?.pfEmployer ?? (ss?.employerPfType === 'percentage' ? Math.round((rawBasic * Number(ss?.employerPfValue || 0)) / 100) : ss?.employerPfValue) ?? 0);
            const baseEsic = ss?.esicApplicable === false ? 0 : Number(resolvedStruct?.employeeEsic ?? ms?.employeeEsic ?? 0);
            const baseEmployerEsic = ss?.esicApplicable === false || ss?.employerEsicApplicable === false ? 0 : Number(resolvedStruct?.employerEsic ?? ms?.employerEsic ?? 0);
            const newPf = Math.round(basePf * statDeductionRatio);
            const newEmployerPf = Math.round(baseEmployerPf * statDeductionRatio);
            const newEsic = Math.round(baseEsic * statDeductionRatio);
            const newEmployerEsic = Math.round(baseEmployerEsic * statDeductionRatio);
            const newPt = ss?.ptApplicable === false ? 0 : Number(resolvedStruct?.pt ?? ss?.ptAmount ?? ms?.pt ?? 0);
            const newTds = Number(resolvedStruct?.tdsMonthly ?? ss?.tdsMonthly ?? ms?.tdsMonthly ?? 0);
            const newOtherDeductions = Number(resolvedStruct?.otherDeductions ?? ss?.otherDeductions ?? ms?.otherDeductions ?? 0);
            const newBonusCut = ss?.diwaliBonusApplicable === false ? 0 : Number(resolvedStruct?.bonusMonthly ?? ss?.diwaliBonusMonthlyDeduction ?? ms?.bonusMonthly ?? 0);
            const statTotal = isFnfCase
                ? newPf + newEmployerPf + newEsic + newEmployerEsic + newPt + newTds + newOtherDeductions + newBonusCut
                : newPf + newEmployerPf + newEsic + newEmployerEsic + newPt + newTds + newOtherDeductions + newBonusCut + newLopDeduction;
            let newLoanEmi = 0;
            let remainingDisposable = Math.max(0, newGross - statTotal);
            const plannedLoans = [];
            for (const l of empLoans) {
                const existingRep = l.repayments[0];
                const prevRec = existingRep && existingRep.status === 'recovered' ? Number(existingRep.amount || 0) : 0;
                const effBal = Math.max(0, Number(l.balanceAmount || 0) + prevRec);
                if (effBal > 0 && remainingDisposable > 0) {
                    const emi = Math.min(l.monthlyEmi, effBal, remainingDisposable);
                    newLoanEmi += emi;
                    remainingDisposable = Math.max(0, remainingDisposable - emi);
                    plannedLoans.push({ loanId: l.id, emi });
                }
            }
            const newDeductions = statTotal + newLoanEmi;
            const newNet = Math.max(0, Math.round(newGross - newDeductions));
            let rowStatus = 'Ready to Regenerate';
            if (isFnfCase)
                rowStatus = 'Full & Final Pending';
            else if (salaryUpdatedAfterOv)
                rowStatus = 'Salary Updated';
            else if (attUpdatedAfterOv)
                rowStatus = 'Attendance Updated';
            if (salaryUpdatedAfterOv)
                salaryUpdatesCount++;
            if (attUpdatedAfterOv)
                attendanceUpdatesCount++;
            const hasDiff = !oldSlip ||
                Math.abs(newGross - oldGross) > 0.5 ||
                Math.abs(newDeductions - oldDeductions) > 0.5 ||
                Math.abs(newNet - oldNet) > 0.5 ||
                (isFnfCase && oldSlip.status !== 'fnf_pending');
            if (hasDiff)
                willRegenerateCount++;
            newTotals.gross += newGross;
            newTotals.deductions += newDeductions;
            newTotals.net += newNet;
            rows.push({
                employeeId: emp.id,
                employeeCode: emp.employeeCode,
                name,
                payType: 'monthly',
                employeeStatus: emp.status,
                lastWorkingDate: elig.lastWorkingDate,
                spineReference: rawGross,
                paidDays,
                absentDays: isExec ? 0 : Math.round((unpaidDays + unworkedNonEmployed) * 10) / 10,
                workingDays: totalDaysInMonth,
                oldPayslipId: oldSlip?.id || null,
                oldStatus: oldSlip?.status || null,
                oldGross,
                oldDeductions,
                oldLoanEmi,
                oldSalaryAdvance,
                oldNet,
                newGross,
                newBasic,
                newHra,
                newAllowances,
                newPf,
                newEmployerPf,
                newEsic,
                newEmployerEsic,
                newPt,
                newTds,
                newOtherDeductions,
                newLoanEmi,
                newSalaryAdvance: 0,
                newLopDeduction,
                newDeductions,
                newNet,
                newStatus: isFnfCase ? 'fnf_pending' : 'processed',
                netDifference: newNet - oldNet,
                grossDifference: newGross - oldGross,
                status: rowStatus,
                willUpdate: hasDiff,
                reason: isFnfCase
                    ? `F&F prorated (${paidDays}/${totalDaysInMonth} days, LWD ${elig.lastWorkingDate || 'N/A'})`
                    : !oldSlip
                        ? 'Missing payslip generated from latest attendance & structure'
                        : rowStatus,
                remarks: isFnfCase
                    ? `Exited on ${elig.lastWorkingDate}: salary prorated for ${paidDays} of ${totalDaysInMonth} days.`
                    : `${paidDays} Payable Days`,
                plannedLoans,
                structureSnapshot: { rawGross, rawBasic, rawHra, rawConv, rawSpec, newBonusCut, monthlyCtc: Number(ms?.monthlyCtc ?? ss?.ctc ?? 0) },
            });
        }
        return {
            companyId,
            periodKey,
            month: formattedMonth,
            year,
            generatedAt: new Date().toISOString(),
            summary: {
                totalEmployeesEvaluated: allEmployees.length,
                eligibleCount,
                willRegenerateCount,
                newlyIncludedResignedCount,
                excludedCount,
                paidLockedSkippedCount,
                loanUpdatesCount,
                attendanceUpdatesCount,
                salaryUpdatesCount,
                missingSpineCount,
                oldTotals,
                newTotals,
            },
            rows,
        };
    }
    /**
     * Executes confirmed payslip regeneration inside a database transaction with
     * concurrency protection, paid-payslip immutability, idempotent loan reconciliation,
     * and AuditLog recording.
     */
    static async applyRegeneration(companyId, monthInput, yearInput, actorUserId, confirm) {
        if (!confirm) {
            throw new Error('CONFIRMATION_REQUIRED: Explicit confirmation (confirm=true) is required before modifying payslips.');
        }
        const preview = await this.previewRegeneration(companyId, monthInput, yearInput);
        const lockKey = `${companyId}:${preview.periodKey}`;
        if (activeRegenerationLocks.has(lockKey)) {
            throw new Error(`CONCURRENT_REGENERATION: Regeneration already in progress for ${preview.periodKey}.`);
        }
        activeRegenerationLocks.add(lockKey);
        try {
            const toApply = preview.rows.filter((r) => r.willUpdate && r.status !== 'Paid / Locked' && r.status !== 'Not Eligible' && r.status !== 'Missing Spine Data');
            const result = await prisma.$transaction(async (tx) => {
                let updatedCount = 0;
                let createdCount = 0;
                let loansReconciled = 0;
                for (const r of toApply) {
                    const existing = await tx.payslip.findFirst({
                        where: { companyId, employeeId: r.employeeId, periodKey: preview.periodKey },
                    });
                    if (existing && existing.status === 'paid') {
                        continue;
                    }
                    const data = {
                        companyId,
                        employeeId: r.employeeId,
                        month: preview.month,
                        year: preview.year,
                        periodKey: preview.periodKey,
                        payType: r.payType,
                        dailyWageRate: r.payType === 'daily_wage' ? r.spineReference : 0,
                        paidDays: r.paidDays,
                        monthlyCtc: r.structureSnapshot.monthlyCtc || r.newGross,
                        grossSalary: r.newGross,
                        basicSalary: r.newBasic,
                        hra: r.newHra,
                        conveyance: 0,
                        specialAllowance: r.newAllowances,
                        totalEarnings: r.newGross,
                        pf: r.newPf,
                        employerPf: r.newEmployerPf,
                        esic: r.newEsic,
                        employerEsic: r.newEmployerEsic,
                        pt: r.newPt,
                        tds: r.newTds,
                        loanEmi: r.newLoanEmi,
                        salaryAdvance: r.newSalaryAdvance,
                        otherDeductions: r.newOtherDeductions,
                        diwaliBonusDeduction: r.structureSnapshot.newBonusCut || 0,
                        lopDeduction: r.newLopDeduction,
                        totalDeductions: r.newDeductions,
                        netSalary: r.newNet,
                        workingDays: r.workingDays,
                        unpaidDays: Math.max(0, Math.round(r.workingDays - r.paidDays)),
                        remarks: r.remarks,
                        status: r.newStatus,
                    };
                    const saved = existing
                        ? await tx.payslip.update({ where: { id: existing.id }, data })
                        : await tx.payslip.create({ data });
                    if (existing)
                        updatedCount++;
                    else
                        createdCount++;
                    for (const plan of r.plannedLoans) {
                        const loan = await tx.loan.findUnique({ where: { id: plan.loanId } });
                        if (loan && (loan.status === 'active' || loan.status === 'completed')) {
                            await reconcileLoanRepaymentForPayslip({
                                tx,
                                loan,
                                payslipId: saved.id,
                                periodKey: preview.periodKey,
                                formattedMonth: preview.month,
                                desiredAction: 'recover',
                                desiredAmount: plan.emi,
                            });
                            loansReconciled++;
                        }
                    }
                }
                await tx.auditLog.create({
                    data: {
                        companyId,
                        userId: actorUserId,
                        event: 'PAYROLL_REGENERATE',
                        action: 'payroll_regenerate',
                        category: 'payroll',
                        targetType: 'Payslip',
                        targetId: preview.periodKey,
                        targetName: preview.month,
                        summary: `Regenerated ${preview.month} payslips (${updatedCount} updated, ${createdCount} created, ${loansReconciled} loans reconciled)`,
                        payload: {
                            oldTotals: preview.summary.oldTotals,
                            newTotals: preview.summary.newTotals,
                            updatedCount,
                            createdCount,
                            loansReconciled,
                        },
                    },
                });
                return { updatedCount, createdCount, loansReconciled };
            }, { timeout: 60000 });
            logger.info(`[PayrollRegenerate] Applied regeneration for ${companyId} ${preview.periodKey}: ${JSON.stringify(result)}`);
            return { preview, applied: result };
        }
        finally {
            activeRegenerationLocks.delete(lockKey);
        }
    }
}
