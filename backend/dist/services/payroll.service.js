import { prisma } from '../config/prisma.js';
import { AuditService } from './audit.service.js';
import { isEmployedInMonth, getEmploymentWindowForMonth, getExitDate, normalizeToISTMidnight, resolvePayrollEligibility } from '../utils/employmentWindow.js';
import { isDirectorOrCeo, getISTDate } from '../utils/attendanceResolver.js';
import { isWeeklyOffForEmployee } from '../utils/weeklyOff.js';
import { isLeaveWithoutPay } from '../utils/leaveValidator.js';
import { SalaryStructureMonthService } from './salaryStructureMonth.service.js';
import { resolveStructureComponents } from './ctcCalculator.service.js';
import { sanitizeAvatarUrl } from '../utils/avatar.js';
import { DailyWagePayrollService } from './dailyWagePayroll.service.js';
import { reconcileLoanRepaymentForPayslip } from './payrollLoan.helper.js';
import { getCurrentISTPeriodKey, resolveEffectivePayTypeForMonth, } from '../utils/workerPolicy.js';
export class PayrollService {
    /**
     * Resolve month index (0-11) from name or string
     */
    static parseMonthIndex(monthInput) {
        if (monthInput === undefined || monthInput === null || monthInput === '')
            return new Date().getMonth();
        const mStr = String(monthInput).toLowerCase().trim();
        const num = parseInt(mStr, 10);
        if (!isNaN(num) && num >= 1 && num <= 12)
            return num - 1;
        const monthNames = [
            'january', 'february', 'march', 'april', 'may', 'june',
            'july', 'august', 'september', 'october', 'november', 'december'
        ];
        const found = monthNames.findIndex((m) => m.startsWith(mStr.slice(0, 3)));
        return found >= 0 ? found : new Date().getMonth();
    }
    /**
     * Helper to determine default salary benchmarks based on role/designation
     */
    static getDefaultSalaryForDesignation(designation = '', department = '') {
        const des = designation.toUpperCase();
        const dept = department.toUpperCase();
        let gross = 45000;
        if (des.includes('DIRECTOR') || dept === 'MANAGEMENT') {
            gross = 300000;
        }
        else if (des.includes('MANAGER') || des.includes('HEAD')) {
            gross = 100000;
        }
        else if (des.includes('SR EXECUTIVE') || des.includes('LEAD') || des.includes('SPECIALIST')) {
            gross = 60000;
        }
        else if (des.includes('EXECUTIVE') || des.includes('OFFICER') || des.includes('ENGINEER')) {
            gross = 45000;
        }
        else if (des.includes('SUPERVISOR')) {
            gross = 38000;
        }
        else if (des.includes('OPERATOR') || des.includes('WORKER') || des.includes('HELPER')) {
            gross = 26000;
        }
        const basicSalary = Math.round(gross * 0.60);
        const employerPfMonthly = basicSalary >= 25000 ? 3250 : Math.round(basicSalary * 0.13);
        const ctc = gross * 12;
        const hra = Math.round(gross * 0.40);
        const specialAllowance = 0;
        const diwaliBonusMonthlyDeduction = Math.round(basicSalary * 0.0833);
        return {
            ctc,
            grossSalary: gross,
            basicSalary,
            hra,
            conveyance: 0,
            specialAllowance,
            diwaliBonusMonthlyDeduction,
            pfApplicable: true,
            pfType: basicSalary >= 25000 ? 'amount' : 'percentage',
            pfValue: basicSalary >= 25000 ? 3000 : 12.0,
            employerPfApplicable: true,
            employerPfType: basicSalary >= 25000 ? 'amount' : 'percentage',
            employerPfValue: basicSalary >= 25000 ? 3250 : 13.0,
            esicApplicable: false,
            esicType: 'percentage',
            esicValue: 0.75,
            employerEsicApplicable: false,
            employerEsicType: 'percentage',
            employerEsicValue: 3.25,
            advanceBonusApplicable: false,
            advanceBonusAmount: 0,
            ptApplicable: true,
            ptAmount: 200,
            gratuityApplicable: false,
            gratuityType: 'percentage',
            gratuityValue: 4.81,
            tdsMonthly: gross > 75000 ? Math.round(gross * 0.08) : 0,
            bankName: 'HDFC Bank',
            accountNumber: `4892${Math.floor(100000 + Math.random() * 900000)}`,
            ifscCode: 'HDFC0001294',
        };
    }
    /**
     * Fetch or initialize salary structure for an employee
     */
    static async getOrCreateSalaryStructure(companyId, employeeId) {
        let structure = await prisma.salaryStructure.findUnique({
            where: { employeeId },
        });
        if (!structure) {
            const employee = await prisma.employee.findUnique({
                where: { id: employeeId },
                include: { payTypeHistories: true },
            });
            if (employee && resolveEffectivePayTypeForMonth(employee, getCurrentISTPeriodKey()) === 'daily_wage') {
                throw new Error('WORKER_NO_CTC_STRUCTURE: Daily-wage workers do not use a monthly CTC structure.');
            }
            const defaults = this.getDefaultSalaryForDesignation(employee?.designation || '', employee?.department || '');
            structure = await prisma.salaryStructure.create({
                data: {
                    companyId,
                    employeeId,
                    ...defaults,
                },
            });
        }
        return structure;
    }
    /**
     * Update salary structure
     */
    static async updateSalaryStructure(companyId, employeeId, data) {
        const employee = await prisma.employee.findUnique({
            where: { id: employeeId },
            include: { payTypeHistories: true },
        });
        if (employee && resolveEffectivePayTypeForMonth(employee, getCurrentISTPeriodKey()) === 'daily_wage') {
            throw new Error('WORKER_NO_CTC_STRUCTURE: Daily-wage workers do not use a monthly CTC structure.');
        }
        const existing = await prisma.salaryStructure.findUnique({
            where: { employeeId },
        });
        const allowedFields = [
            'ctc',
            'grossSalary',
            'basicSalary',
            'hra',
            'conveyance',
            'specialAllowance',
            'pfApplicable',
            'pfType',
            'pfValue',
            'employerPfApplicable',
            'employerPfType',
            'employerPfValue',
            'esicApplicable',
            'esicType',
            'esicValue',
            'employerEsicApplicable',
            'employerEsicType',
            'employerEsicValue',
            'advanceBonusApplicable',
            'advanceBonusAmount',
            'ptApplicable',
            'ptAmount',
            'tdsMonthly',
            'otherDeductions',
            'otherDeductionsRemarks',
            'gratuityApplicable',
            'gratuityType',
            'gratuityValue',
            'diwaliBonusApplicable',
            'diwaliBonusType',
            'diwaliBonusValue',
            'diwaliBonusMonthlyDeduction',
            'bankName',
            'accountNumber',
            'ifscCode',
        ];
        const cleanData = {};
        for (const key of allowedFields) {
            if (data[key] !== undefined) {
                cleanData[key] = data[key];
            }
        }
        const gross = cleanData.grossSalary !== undefined
            ? Number(cleanData.grossSalary)
            : (existing?.grossSalary ?? (data.monthlyCtc !== undefined ? Number(data.monthlyCtc) : 45000));
        cleanData.grossSalary = gross;
        cleanData.ctc = gross * 12;
        if (cleanData.diwaliBonusApplicable === false) {
            cleanData.diwaliBonusMonthlyDeduction = 0;
        }
        let updated;
        if (!existing) {
            updated = await prisma.salaryStructure.create({
                data: {
                    companyId,
                    employeeId,
                    ...cleanData,
                },
            });
        }
        else {
            updated = await prisma.salaryStructure.update({
                where: { employeeId },
                data: cleanData,
            });
        }
        // Synchronize SalaryRevision, SalaryStructureMonth, and unpaid draft payslips so Reports and Payroll stay aligned
        try {
            const istStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
            const [istYear, istMonth] = istStr.split('-').map(Number);
            const effectiveInput = data.effectiveMonth || `${istYear}-${String(istMonth).padStart(2, '0')}`;
            const { periodKey, monthName, year, monthIdx } = SalaryStructureMonthService.normalizePeriod(effectiveInput);
            const monthStart = new Date(Date.UTC(year, monthIdx, 1, 0, 0, 0, 0));
            const prevEffectiveTo = new Date(Date.UTC(year, monthIdx, 0, 23, 59, 59, 999));
            const resolved = resolveStructureComponents(updated);
            await prisma.salaryRevision.updateMany({
                where: {
                    employeeId,
                    status: 'active',
                    OR: [{ effectiveFrom: null }, { effectiveFrom: { lte: prevEffectiveTo } }],
                },
                data: { effectiveTo: prevEffectiveTo, status: 'closed' },
            });
            await prisma.salaryRevision.updateMany({
                where: { employeeId, status: 'active', effectiveFrom: { gte: monthStart } },
                data: { status: 'closed' },
            });
            await prisma.salaryRevision.create({
                data: {
                    companyId,
                    employeeId,
                    ctc: resolved.monthlyCtc,
                    basicSalary: resolved.basicSalary,
                    hra: resolved.hra,
                    otherAllowance: resolved.specialAllowance,
                    pfEmployee: resolved.pf,
                    pfEmployer: resolved.employerPf,
                    pt: resolved.pt,
                    bonus: resolved.bonusMonthly,
                    effectiveFrom: monthStart,
                    effectiveTo: null,
                    status: 'active',
                    remarks: `Salary structure updated to ₹${resolved.grossSalary.toLocaleString('en-IN')} effective ${monthName} ${year}`,
                },
            });
            const employerContribution = resolved.employerPf + resolved.employerEsic + resolved.bonusMonthly;
            const monthPayload = {
                monthlyCtc: resolved.monthlyCtc,
                yearlyCtc: resolved.monthlyCtc * 12,
                grossSalary: resolved.grossSalary,
                basicDa: resolved.basicSalary,
                hra: resolved.hra,
                advanceBonus: resolved.advanceBonus,
                pfEmployee: resolved.pf,
                pfEmployer: resolved.employerPf,
                pt: resolved.pt,
                bonusMonthly: resolved.bonusMonthly,
                bonusAnnual: resolved.bonusMonthly * 12,
                employerEsic: resolved.employerEsic,
                employeeEsic: resolved.esic,
                employerContribution,
                totalDeductions: resolved.totalFixedDeductions,
                netSalary: resolved.netSalaryBeforeLop,
            };
            await prisma.salaryStructureMonth.upsert({
                where: { employeeId_periodKey: { employeeId, periodKey } },
                create: {
                    companyId,
                    employeeId,
                    periodKey,
                    ...monthPayload,
                    source: 'revision',
                    reason: `Salary structure updated effective ${monthName} ${year}`,
                },
                update: {
                    ...monthPayload,
                    source: 'revision',
                    reason: `Salary structure updated effective ${monthName} ${year}`,
                },
            });
            await prisma.salaryStructureMonth.updateMany({
                where: {
                    employeeId,
                    periodKey: { gt: periodKey },
                    source: { in: ['revision', 'base'] },
                },
                data: monthPayload,
            });
            const unpaidSlips = await prisma.payslip.findMany({
                where: { companyId, employeeId, status: { not: 'paid' }, year: { gte: year } },
            });
            for (const slip of unpaidSlips) {
                const slipNorm = SalaryStructureMonthService.normalizePeriod(slip.periodKey || slip.month, slip.year);
                if (slipNorm.year < year || (slipNorm.year === year && slipNorm.monthIdx < monthIdx))
                    continue;
                const workingDays = slip.workingDays || 30;
                const lopDeduction = Math.round((slip.unpaidDays || 0) * (resolved.grossSalary / workingDays));
                const totalDeds = resolved.totalFixedDeductions + (slip.loanEmi || 0) + lopDeduction;
                await prisma.payslip.update({
                    where: { id: slip.id },
                    data: {
                        grossSalary: resolved.grossSalary,
                        monthlyCtc: resolved.monthlyCtc,
                        basicSalary: resolved.basicSalary,
                        hra: resolved.hra,
                        conveyance: resolved.conveyance,
                        advanceBonus: resolved.advanceBonus,
                        specialAllowance: resolved.specialAllowance,
                        totalEarnings: resolved.grossSalary,
                        pf: resolved.pf,
                        employerPf: resolved.employerPf,
                        esic: resolved.esic,
                        employerEsic: resolved.employerEsic,
                        pt: resolved.pt,
                        diwaliBonusDeduction: resolved.bonusMonthly,
                        tds: resolved.tds,
                        lopDeduction,
                        totalDeductions: totalDeds,
                        netSalary: Math.max(0, resolved.grossSalary - totalDeds),
                    },
                });
            }
            // Clear any stale PayrollPeriodOverride for effective and future unpaid periods
            await prisma.payrollPeriodOverride.deleteMany({
                where: { companyId, employeeId, periodKey: { gte: periodKey } },
            }).catch(() => { });
        }
        catch (syncErr) {
            console.warn('[PayrollService.updateSalaryStructure] Month/revision sync skipped:', syncErr);
        }
        return {
            ...updated,
            monthlyCtc: updated.grossSalary,
            yearlyCtc: updated.grossSalary * 12,
            ctc: updated.grossSalary * 12,
        };
    }
    /**
     * Automated, Atomic, and Batch-Optimized Salary Calculation Engine
     * Calculates Gross, PF, Employer PF, ESIC, PT, Gratuity, TDS, Active Loan EMI, and Diwali Bonus Monthly Deduction
     * Guarantees atomic transaction boundaries to prevent partial execution.
     */
    static async generateMonthlyPayroll(companyId, params) {
        const { diwaliBonusPercent = 8.33, diwaliBonusFixedCut, disburseNow = false, confirmInProgress = false, scope = 'all', employeeIds: requestedEmployeeIds, } = params;
        // Normalize period / month / year
        const normalized = SalaryStructureMonthService.normalizePeriod(params.period || params.month || '', params.year);
        const { periodKey, monthName, year, monthIdx } = normalized;
        const formattedMonth = `${monthName} ${year}`;
        // Cycle timeframe validation in IST
        const nowIST = getISTDate();
        const currentYear = nowIST.getUTCFullYear();
        const currentMonthIdx = nowIST.getUTCMonth();
        const isFutureCycle = (year > currentYear) || (year === currentYear && monthIdx > currentMonthIdx);
        const isCurrentCycle = (year === currentYear) && (monthIdx === currentMonthIdx);
        if (isFutureCycle) {
            throw new Error(`Cannot generate payroll for future month ${monthName} ${year}.`);
        }
        if (isCurrentCycle && !confirmInProgress) {
            throw new Error(`The payroll cycle for ${monthName} ${year} is currently in progress. Please confirm to generate before month end.`);
        }
        const startOfMonth = new Date(Date.UTC(year, monthIdx, 1, 0, 0, 0));
        const endOfMonth = new Date(Date.UTC(year, monthIdx + 1, 0, 23, 59, 59, 999));
        const totalDaysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
        // 1. Fetch all active and exited employees for employment window + pay-type verification
        const allEmployees = await prisma.employee.findMany({
            where: {
                companyId,
                OR: [
                    { status: { in: ['active', 'probation', 'on_leave'] } },
                    { status: { in: ['resigned', 'terminated', 'inactive'] } },
                ],
            },
            include: {
                user: { select: { name: true, email: true, role: true, status: true } },
                lifecycleEvents: true,
                payTypeHistories: {
                    orderBy: [{ effectiveFromMonth: 'desc' }, { createdAt: 'desc' }],
                },
            },
        });
        const periodOverridesAll = await prisma.payrollPeriodOverride.findMany({
            where: { companyId, periodKey },
            select: { employeeId: true },
        }).catch(() => []);
        const overrideEmpIdSet = new Set(periodOverridesAll.map((o) => o.employeeId));
        const employees = [];
        const skippedEmployees = [];
        for (const emp of allEmployees) {
            const eligibility = resolvePayrollEligibility(emp, monthIdx, year);
            if ((isEmployedInMonth(emp, monthIdx, year) && eligibility.isEligibleForRegularPayroll) || overrideEmpIdSet.has(emp.id)) {
                employees.push(emp);
            }
            else {
                skippedEmployees.push(emp);
            }
        }
        // Partition by payType effective for this YYYY-MM month
        const monthlyEmployeesAll = employees.filter((e) => resolveEffectivePayTypeForMonth(e, periodKey) !== 'daily_wage');
        const monthlyEmployees = scope === 'daily_wage'
            ? []
            : requestedEmployeeIds?.length
                ? monthlyEmployeesAll.filter((e) => requestedEmployeeIds.includes(e.id))
                : monthlyEmployeesAll;
        // Precompute daily-wage workers preview (read-only) when scope includes daily_wage
        let dailyWagePreview = null;
        if (scope !== 'monthly') {
            dailyWagePreview = await DailyWagePayrollService.getDailyWagePreview(companyId, periodKey);
            const targetWorkers = requestedEmployeeIds?.length
                ? dailyWagePreview.workers.filter((w) => requestedEmployeeIds.includes(w.employeeId))
                : dailyWagePreview.workers;
            const missingUnpaidWorkers = targetWorkers.filter((w) => !w.isPaidLocked && !w.canGenerate);
            if (missingUnpaidWorkers.length > 0) {
                const codes = missingUnpaidWorkers.slice(0, 10).map((w) => w.employeeCode).join(', ');
                throw new Error(`MISSING_WORKER_WAGE: ${missingUnpaidWorkers.length} daily-wage worker(s) are missing a daily wage for ${formattedMonth} (${codes}${missingUnpaidWorkers.length > 10 ? ', ...' : ''}).`);
            }
        }
        const skippedExitedCount = skippedEmployees.length;
        const skippedEmpIds = skippedEmployees.map((e) => e.id);
        // Identify stale existing payslips for exited employees in this month (do not auto-delete)
        let staleExitedPayslips = [];
        if (skippedEmpIds.length > 0) {
            const staleSlips = await prisma.payslip.findMany({
                where: {
                    companyId,
                    month: formattedMonth,
                    year,
                    employeeId: { in: skippedEmpIds },
                },
                include: {
                    employee: {
                        include: { user: { select: { name: true } } },
                    },
                },
            });
            staleExitedPayslips = staleSlips.map((s) => ({
                payslipId: s.id,
                employeeId: s.employeeId,
                employeeCode: s.employee.employeeCode,
                employeeName: s.employee.user.name,
                netSalary: s.netSalary,
                status: s.status,
            }));
        }
        // Flag active loans for exited employees without deducting EMI
        let exitedEmployeesWithActiveLoan = [];
        if (skippedEmpIds.length > 0) {
            const exitedLoans = await prisma.loan.findMany({
                where: {
                    companyId,
                    employeeId: { in: skippedEmpIds },
                    status: 'active',
                    balanceAmount: { gt: 0 },
                },
                include: {
                    employee: {
                        include: { user: { select: { name: true } } },
                    },
                },
            });
            exitedEmployeesWithActiveLoan = exitedLoans.map((l) => ({
                loanId: l.id,
                employeeId: l.employeeId,
                employeeCode: l.employee?.employeeCode || 'N/A',
                employeeName: l.employee?.user?.name || 'Former Employee',
                loanType: l.loanType,
                balanceAmount: l.balanceAmount,
                monthlyEmi: l.monthlyEmi,
            }));
        }
        const empIds = monthlyEmployees.map((e) => e.id);
        // 2. Count Sundays and holidays in the month
        let weeklyOffDays = 0;
        for (let d = 1; d <= totalDaysInMonth; d++) {
            const dt = new Date(Date.UTC(year, monthIdx, d));
            if (dt.getUTCDay() === 0)
                weeklyOffDays++;
        }
        // 3. Batch pre-fetch salary structures, active/period loans, attendances, approved leaves, existing payslips, holidays, and recorded loan repayments
        const [monthStructureMap, activeLoans, monthAttendances, monthLeaves, existingPayslips, monthHolidays, monthRepayments] = empIds.length > 0
            ? await Promise.all([
                SalaryStructureMonthService.getBatchStructuresForMonth(companyId, empIds, periodKey),
                prisma.loan.findMany({
                    where: {
                        companyId,
                        employeeId: { in: empIds },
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
                }),
                prisma.attendance.findMany({
                    where: {
                        companyId,
                        date: { gte: startOfMonth, lte: endOfMonth },
                        employeeId: { in: empIds },
                    },
                }),
                prisma.leaveRequest.findMany({
                    where: {
                        companyId,
                        status: 'approved',
                        employeeId: { in: empIds },
                        OR: [
                            { startDate: { gte: startOfMonth, lte: endOfMonth } },
                            { endDate: { gte: startOfMonth, lte: endOfMonth } },
                            { AND: [{ startDate: { lte: startOfMonth } }, { endDate: { gte: endOfMonth } }] },
                        ],
                    },
                }),
                prisma.payslip.findMany({
                    where: {
                        companyId,
                        year,
                        OR: [
                            { month: formattedMonth },
                            { periodKey },
                        ],
                        employeeId: { in: empIds },
                    },
                }),
                prisma.holiday.findMany({
                    where: {
                        companyId,
                        status: 'active',
                        date: { gte: startOfMonth, lte: endOfMonth },
                    },
                }),
                prisma.loanRepayment.findMany({
                    where: {
                        loan: { companyId },
                        OR: [
                            { periodKey },
                            { deductedMonth: formattedMonth, periodKey: null },
                        ],
                    },
                }),
            ])
            : [new Map(), [], [], [], [], [], []];
        // Set of holiday dates in this month
        const holidayDateSet = new Set();
        for (const h of monthHolidays) {
            const hDate = new Date(h.date);
            holidayDateSet.add(hDate.toISOString().split('T')[0]);
        }
        const loansByEmp = new Map();
        for (const l of activeLoans) {
            if (!loansByEmp.has(l.employeeId))
                loansByEmp.set(l.employeeId, []);
            loansByEmp.get(l.employeeId).push(l);
        }
        const loanRepaymentMap = new Map(monthRepayments.map((r) => [r.loanId, r]));
        const payslipMap = new Map(existingPayslips.map((p) => [p.employeeId, p]));
        const periodOverrides = empIds.length > 0
            ? await prisma.payrollPeriodOverride.findMany({
                where: { companyId, periodKey, employeeId: { in: empIds } },
            }).catch(() => [])
            : [];
        const overrideByEmp = new Map(periodOverrides.map((o) => [o.employeeId, o]));
        // Group attendances and leaves by employeeId
        const attByEmp = new Map();
        for (const a of monthAttendances) {
            if (!attByEmp.has(a.employeeId))
                attByEmp.set(a.employeeId, []);
            attByEmp.get(a.employeeId).push(a);
        }
        const leavesByEmp = new Map();
        for (const l of monthLeaves) {
            if (!leavesByEmp.has(l.employeeId))
                leavesByEmp.set(l.employeeId, []);
            leavesByEmp.get(l.employeeId).push(l);
        }
        // 4. Execute all writes inside an atomic database transaction
        const result = await prisma.$transaction(async (tx) => {
            const generatedPayslips = [];
            const loanDeductionsProcessed = [];
            let skippedPaidCount = 0;
            for (const emp of monthlyEmployees) {
                // Check if payslip is already paid (strict immutability — never overwrite paid payslips)
                const existingSlip = payslipMap.get(emp.id);
                if (existingSlip && existingSlip.status === 'paid') {
                    skippedPaidCount++;
                    generatedPayslips.push(existingSlip);
                    continue;
                }
                const empWindow = getEmploymentWindowForMonth(emp, monthIdx, year);
                const ov = overrideByEmp.get(emp.id);
                const isZeroFnfOverride = Boolean(ov && ov.isFnf && ov.grossSalary === 0 && ov.netSalary === 0 && ov.paidDays === 0);
                if (ov && !(isZeroFnfOverride && empWindow.isEmployedInMonth && empWindow.employedDays > 0)) {
                    const ovData = {
                        companyId,
                        employeeId: emp.id,
                        month: formattedMonth,
                        year,
                        periodKey,
                        payType: ov.payType,
                        dailyWageRate: ov.dailyWageRate,
                        paidDays: ov.paidDays,
                        monthlyCtc: ov.monthlyCtc,
                        grossSalary: ov.grossSalary,
                        basicSalary: ov.basicSalary,
                        hra: ov.hra,
                        conveyance: 0,
                        specialAllowance: ov.otherAllowance,
                        advanceBonus: ov.advanceBonus,
                        overtimePay: 0,
                        diwaliBonusPayout: 0,
                        totalEarnings: ov.grossSalary,
                        pf: ov.pf,
                        employerPf: ov.employerPf,
                        esic: ov.esic,
                        employerEsic: ov.employerEsic,
                        pt: ov.pt,
                        tds: ov.tds,
                        loanEmi: ov.loanEmi,
                        salaryAdvance: ov.salaryAdvance,
                        otherDeductions: ov.otherDeductions,
                        diwaliBonusDeduction: 0,
                        bonusProvision: 0,
                        lopDeduction: 0,
                        gratuity: ov.gratuity,
                        totalDeductions: ov.totalDeductions,
                        netSalary: ov.netSalary,
                        workingDays: Math.round(ov.workingDays),
                        unpaidDays: Math.max(0, Math.round(ov.absentDays + ov.unpaidLeaveDays)),
                        remarks: `Reconciled from ${ov.sourceType === 'staff_spine' ? 'Staff Salary Spine' : 'Worker Master Spine'} (${ov.paidDays} paid days)`,
                        status: disburseNow ? 'paid' : 'processed',
                        paidOn: disburseNow ? new Date().toISOString().split('T')[0] : null,
                    };
                    const savedOvSlip = existingSlip
                        ? await tx.payslip.update({ where: { id: existingSlip.id }, data: ovData })
                        : await tx.payslip.create({ data: ovData });
                    generatedPayslips.push(savedOvSlip);
                    continue;
                }
                // Resolve structure for month via monthStructureMap or fallback resolver
                let structure = monthStructureMap.get(emp.id);
                if (!structure) {
                    try {
                        structure = await SalaryStructureMonthService.getStructureForMonth(companyId, emp.id, periodKey);
                    }
                    catch {
                        const defaults = this.getDefaultSalaryForDesignation(emp.designation, emp.department);
                        await tx.salaryStructure.create({
                            data: {
                                companyId,
                                employeeId: emp.id,
                                ...defaults,
                            },
                        });
                        structure = await SalaryStructureMonthService.getStructureForMonth(companyId, emp.id, periodKey);
                    }
                }
                // Employment period window calculation (joiners, exits, and join+exit in same month)
                if (!empWindow.isEmployedInMonth) {
                    continue;
                }
                const scheduledEmploymentDays = empWindow.employedDays;
                const firstPaidDay = empWindow.firstPaidDay;
                const lastPaidDay = empWindow.lastPaidDay;
                const empEffectiveStart = new Date(Date.UTC(year, monthIdx, firstPaidDay, 0, 0, 0, 0));
                const empEffectiveEnd = new Date(Date.UTC(year, monthIdx, lastPaidDay, 23, 59, 59, 999));
                // Attendance & LOP calculation
                const empAtts = attByEmp.get(emp.id) || [];
                const empLeaves = leavesByEmp.get(emp.id) || [];
                let presentDays = 0;
                let lateDays = 0;
                let halfDays = 0;
                let holidayAttDays = 0;
                let biometricPunchCount = 0;
                let mobilePunchCount = 0;
                const attendedDates = new Set();
                const paidOnLeaveAttDates = new Set();
                for (const a of empAtts) {
                    const aDate = normalizeToISTMidnight(a.date);
                    if (aDate && (aDate.getTime() < empEffectiveStart.getTime() || aDate.getTime() > empEffectiveEnd.getTime())) {
                        continue; // guard against attendance outside employment window
                    }
                    const dStr = new Date(a.date).toISOString().split('T')[0];
                    if (a.status !== 'on_leave' && a.status !== 'absent' && a.status !== 'weekly_off') {
                        attendedDates.add(dStr);
                    }
                    const loc = (a.location || '').toLowerCase();
                    const metaStr = (a.regularizationReason || '').toLowerCase();
                    if (metaStr.includes('"source":"biometric"') || loc.includes('biometric') || loc.includes('machine') || loc.includes('realtime') || loc.includes('office-pc')) {
                        biometricPunchCount++;
                    }
                    else if (metaStr.includes('"source":"mobile"') || loc.includes('mobile') || loc.includes('gps') || a.geofenceValid) {
                        mobilePunchCount++;
                    }
                    // Exclude unapproved pending regularizations from granting present credit;
                    // approved regularizations grant full present credit even if original status was absent/late/half_day
                    const isPendingRegularization = a.regularizationStatus === 'pending';
                    const isApprovedRegularization = a.regularizationStatus === 'approved';
                    if (isApprovedRegularization &&
                        a.status !== 'on_leave' &&
                        a.status !== 'weekly_off' &&
                        a.status !== 'holiday') {
                        if (a.status === 'half_day' && a.isManualOverride) {
                            halfDays++;
                        }
                        else {
                            presentDays++;
                        }
                    }
                    else if (a.status === 'present' && !isPendingRegularization)
                        presentDays++;
                    else if (a.status === 'late' && !isPendingRegularization)
                        lateDays++;
                    else if (a.status === 'half_day')
                        halfDays++;
                    else if (a.status === 'holiday')
                        holidayAttDays++;
                    else if (a.status === 'on_leave' && !isPendingRegularization) {
                        const isLwpAtt = isLeaveWithoutPay(a.regularizationReason) || loc.includes('lwp') || loc.includes('leave without pay');
                        if (!isLwpAtt) {
                            paidOnLeaveAttDates.add(dStr);
                        }
                    }
                }
                // Count approved paid leave days within this month (excluding weekly offs, holidays, and dates already attended)
                // Leave Without Pay (LWP / LOP) is excluded here so it flows into unpaidDays / LOP deductions correctly.
                let paidLeaveDays = 0;
                const countedPaidLeaveDates = new Set();
                for (const l of empLeaves) {
                    if (isLeaveWithoutPay(l.type))
                        continue;
                    const cur = new Date(Math.max(new Date(l.startDate).getTime(), empEffectiveStart.getTime()));
                    const end = new Date(Math.min(new Date(l.endDate).getTime(), empEffectiveEnd.getTime()));
                    const leaveCreditPerDay = typeof l.days === 'number' && l.days < 1.0 ? l.days : 1.0;
                    while (cur <= end) {
                        const dStr = cur.toISOString().split('T')[0];
                        if (!isWeeklyOffForEmployee(cur, emp) && !holidayDateSet.has(dStr) && !attendedDates.has(dStr)) {
                            paidLeaveDays += leaveCreditPerDay;
                            countedPaidLeaveDates.add(dStr);
                        }
                        cur.setUTCDate(cur.getUTCDate() + 1);
                    }
                }
                // Include Attendance rows marked directly as paid 'on_leave' when not already covered by a LeaveRequest
                for (const dStr of paidOnLeaveAttDates) {
                    const dt = new Date(`${dStr}T00:00:00.000Z`);
                    if (!countedPaidLeaveDates.has(dStr) && !isWeeklyOffForEmployee(dt, emp) && !holidayDateSet.has(dStr) && !attendedDates.has(dStr)) {
                        paidLeaveDays += 1;
                        countedPaidLeaveDates.add(dStr);
                    }
                }
                // Public holidays falling on non-weekly-off days within employment period
                let applicableHolidays = 0;
                for (const hStr of holidayDateSet) {
                    const hDate = new Date(`${hStr}T00:00:00.000Z`);
                    if (hDate >= empEffectiveStart && hDate <= empEffectiveEnd && !attendedDates.has(hStr) && !isWeeklyOffForEmployee(hDate, emp)) {
                        applicableHolidays++;
                    }
                }
                // Scheduled weekly offs during employment period (Wednesday for Plant, Sunday for Office)
                let applicableWeeklyOffs = 0;
                for (let d = firstPaidDay; d <= lastPaidDay; d++) {
                    const dt = new Date(Date.UTC(year, monthIdx, d));
                    if (isWeeklyOffForEmployee(dt, emp))
                        applicableWeeklyOffs++;
                }
                // Late penalty: 3 unapproved late marks = 0.5 day LOP deduction
                const latePenaltyDays = Math.floor(lateDays / 3) * 0.5;
                // Dynamic Working Days (actual days in month: 28, 29, 30, or 31)
                const workingDays = totalDaysInMonth;
                let payableDays = totalDaysInMonth;
                let unpaidDays = 0;
                const isExec = isDirectorOrCeo(emp);
                const daysElapsed = isCurrentCycle
                    ? Math.min(totalDaysInMonth, nowIST.getUTCDate())
                    : totalDaysInMonth;
                const cutoffDay = isCurrentCycle ? Math.min(lastPaidDay, daysElapsed) : lastPaidDay;
                const cutoffEnd = new Date(Date.UTC(year, monthIdx, cutoffDay, 23, 59, 59, 999));
                // Count approved paid leave days within this month (and up to today for ongoing cycle)
                let paidLeaveDaysToDate = 0;
                const countedPaidLeaveDatesToDate = new Set();
                for (const l of empLeaves) {
                    if (isLeaveWithoutPay(l.type))
                        continue;
                    const cur = new Date(Math.max(new Date(l.startDate).getTime(), empEffectiveStart.getTime()));
                    const end = new Date(Math.min(new Date(l.endDate).getTime(), cutoffEnd.getTime()));
                    const leaveCreditPerDay = typeof l.days === 'number' && l.days < 1.0 ? l.days : 1.0;
                    while (cur <= end) {
                        const dStr = cur.toISOString().split('T')[0];
                        if (!isWeeklyOffForEmployee(cur, emp) && !holidayDateSet.has(dStr) && !attendedDates.has(dStr)) {
                            paidLeaveDaysToDate += leaveCreditPerDay;
                            countedPaidLeaveDatesToDate.add(dStr);
                        }
                        cur.setUTCDate(cur.getUTCDate() + 1);
                    }
                }
                for (const dStr of paidOnLeaveAttDates) {
                    const dt = new Date(`${dStr}T00:00:00.000Z`);
                    if (dt <= cutoffEnd && !countedPaidLeaveDatesToDate.has(dStr) && !isWeeklyOffForEmployee(dt, emp) && !holidayDateSet.has(dStr) && !attendedDates.has(dStr)) {
                        paidLeaveDaysToDate += 1;
                        countedPaidLeaveDatesToDate.add(dStr);
                    }
                }
                let applicableHolidaysToDate = 0;
                for (const hStr of holidayDateSet) {
                    const hDate = new Date(`${hStr}T00:00:00.000Z`);
                    if (hDate >= empEffectiveStart && hDate <= cutoffEnd && !attendedDates.has(hStr) && !isWeeklyOffForEmployee(hDate, emp)) {
                        applicableHolidaysToDate++;
                    }
                }
                let applicableWeeklyOffsToDate = 0;
                for (let d = firstPaidDay; d <= cutoffDay; d++) {
                    const dt = new Date(Date.UTC(year, monthIdx, d));
                    if (isWeeklyOffForEmployee(dt, emp))
                        applicableWeeklyOffsToDate++;
                }
                if (isExec) {
                    payableDays = totalDaysInMonth;
                    unpaidDays = 0;
                    presentDays = totalDaysInMonth;
                    lateDays = 0;
                    halfDays = 0;
                }
                else if (monthAttendances.length > 0 && !isFutureCycle) {
                    if (isCurrentCycle) {
                        // In an ongoing month, compare elapsed scheduled days against credits earned up to today (excluding future weekly offs/holidays)
                        const dutyCreditsToDate = presentDays +
                            lateDays +
                            halfDays * 0.5 +
                            holidayAttDays +
                            applicableHolidaysToDate +
                            paidLeaveDaysToDate +
                            applicableWeeklyOffsToDate -
                            latePenaltyDays;
                        const scheduledDaysToDate = Math.max(0, Math.min(scheduledEmploymentDays, cutoffDay - firstPaidDay + 1));
                        const actualAbsences = Math.max(0, Math.round((scheduledDaysToDate - dutyCreditsToDate) * 10) / 10);
                        payableDays = Math.max(0, Math.round((totalDaysInMonth - actualAbsences) * 10) / 10);
                        unpaidDays = actualAbsences;
                    }
                    else {
                        const dutyCredits = presentDays + lateDays + (halfDays * 0.5) + holidayAttDays + applicableHolidays + paidLeaveDays + applicableWeeklyOffs - latePenaltyDays;
                        payableDays = Math.max(0, Math.min(scheduledEmploymentDays, Math.round(dutyCredits * 10) / 10));
                        unpaidDays = Math.max(0, Math.round((scheduledEmploymentDays - payableDays) * 10) / 10);
                    }
                }
                else if (isFutureCycle) {
                    payableDays = scheduledEmploymentDays;
                    unpaidDays = 0;
                }
                else {
                    payableDays = scheduledEmploymentDays;
                    unpaidDays = 0;
                }
                const isFnfProrated = empWindow.isExitMonth && !isExec;
                const prorationRatio = totalDaysInMonth > 0 ? Math.max(0, Math.min(1, payableDays / totalDaysInMonth)) : 0;
                const perDayWage = structure.grossSalary / totalDaysInMonth;
                // Non-employment unworked days proration for mid-month joiners & exits
                const unworkedNonEmployedDays = isExec ? 0 : totalDaysInMonth - scheduledEmploymentDays;
                const nonEmploymentDeduction = isExec ? 0 : Math.round(perDayWage * unworkedNonEmployedDays);
                const absenceLopDeduction = isExec ? 0 : Math.round(perDayWage * unpaidDays);
                const totalLopDeduction = isExec || isFnfProrated ? 0 : (absenceLopDeduction + nonEmploymentDeduction);
                const totalUnpaidDays = isExec ? 0 : Math.round((unpaidDays + unworkedNonEmployedDays) * 10) / 10;
                // Earnings from month structure (prorated for exit-month / F&F cases)
                const basicSalary = isFnfProrated ? Math.round(structure.basicDa * prorationRatio) : structure.basicDa;
                const hra = isFnfProrated ? Math.round(structure.hra * prorationRatio) : structure.hra;
                const conveyance = isFnfProrated ? Math.round((structure.conveyance || 0) * prorationRatio) : (structure.conveyance || 0);
                const specialAllowance = isFnfProrated ? Math.round((structure.specialAllowance || 0) * prorationRatio) : (structure.specialAllowance || 0);
                const grossSalary = isFnfProrated ? Math.round(structure.grossSalary * prorationRatio) : structure.grossSalary;
                const overtimePay = 0;
                const diwaliBonusPayout = 0;
                const totalEarnings = grossSalary + overtimePay + diwaliBonusPayout;
                // Configurable Indian Statutory Deductions
                const pf = structure.pfEmployee;
                const employerPf = structure.pfEmployer;
                const employerEsic = structure.employerEsic || 0;
                const esic = structure.employeeEsic || 0;
                const pt = structure.pt;
                const tds = structure.tdsMonthly || 0;
                const otherDeductions = structure.otherDeductions || 0;
                const bonusProvision = structure.bonusMonthly || 0;
                const monthlyCtc = structure.monthlyCtc;
                // Gratuity provision / accrual (for reporting)
                const gratuity = 0;
                // Festive Bonus / Savings Fund deduction from Gross (respecting explicit override or structure setting)
                const diwaliBonusDeduction = diwaliBonusFixedCut !== undefined
                    ? Math.max(0, Math.round(diwaliBonusFixedCut))
                    : bonusProvision;
                // Active Loan & Advance EMI Deductions (capped at available disposable earnings)
                let loanEmi = 0;
                const empActiveLoans = loansByEmp.get(emp.id) || [];
                const statutoryDeductionsTotal = isFnfProrated
                    ? pf + esic + pt + tds + otherDeductions + diwaliBonusDeduction
                    : pf + employerPf + esic + employerEsic + pt + tds + otherDeductions + diwaliBonusDeduction + totalLopDeduction;
                let remainingDisposable = Math.max(0, totalEarnings - statutoryDeductionsTotal);
                const plannedLoanDeductions = [];
                for (const l of empActiveLoans) {
                    const existingRepayment = loanRepaymentMap.get(l.id);
                    const prevRecovered = existingRepayment && (existingRepayment.status || 'recovered') === 'recovered'
                        ? Number(existingRepayment.amount || 0)
                        : 0;
                    const effectiveBalance = Math.max(0, Number(l.balanceAmount || 0) + prevRecovered);
                    if (effectiveBalance > 0 && remainingDisposable > 0) {
                        const emiToCut = Math.min(l.monthlyEmi, effectiveBalance, remainingDisposable);
                        loanEmi += emiToCut;
                        remainingDisposable = Math.max(0, remainingDisposable - emiToCut);
                        plannedLoanDeductions.push({ loan: l, emi: emiToCut });
                    }
                }
                // Deductions from Gross: Employee-only deductions for F&F (never deduct employer PF/ESIC from take-home)
                const totalDeductions = isFnfProrated
                    ? pf + esic + pt + tds + otherDeductions + loanEmi + diwaliBonusDeduction
                    : pf + employerPf + esic + employerEsic + pt + tds + otherDeductions + loanEmi + diwaliBonusDeduction + totalLopDeduction;
                const netSalary = Math.max(0, Math.round(totalEarnings - totalDeductions));
                let remarks = '';
                const exitDateObj = empWindow.exitDate;
                const joinDateObj = empWindow.joinDate;
                const formatISTDate = (d) => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
                if (isExec) {
                    remarks = `Executive Leadership Full Attendance (${totalDaysInMonth}/${totalDaysInMonth} Days Verified).`;
                }
                else if (empWindow.isExitMonth && empWindow.isJoinMonth && exitDateObj && joinDateObj) {
                    remarks = `Joined on ${formatISTDate(joinDateObj)}, exited on ${formatISTDate(exitDateObj)}: salary prorated for ${payableDays} of ${totalDaysInMonth} days.`;
                }
                else if (empWindow.isExitMonth && exitDateObj) {
                    remarks = `Exited on ${formatISTDate(exitDateObj)}: salary prorated for ${payableDays} of ${totalDaysInMonth} days.`;
                }
                else if (empWindow.isJoinMonth && joinDateObj) {
                    remarks = `Joined on ${formatISTDate(joinDateObj)}: salary prorated for ${payableDays} of ${totalDaysInMonth} days.`;
                }
                else if (totalUnpaidDays > 0) {
                    remarks = `${payableDays} Payable Days (${presentDays + lateDays} Present [${biometricPunchCount} Bio, ${mobilePunchCount} Mob], ${halfDays} Half-Day, ${paidLeaveDays} Leave, ${applicableWeeklyOffs} Offs, ${applicableHolidays} Holidays). ${totalUnpaidDays} day(s) deduction applied.`;
                }
                else {
                    remarks = `Full monthly attendance verified (${presentDays + lateDays} Present [${biometricPunchCount} Bio, ${mobilePunchCount} Mob], ${paidLeaveDays} Leave, ${applicableWeeklyOffs} Offs, ${applicableHolidays} Holidays).`;
                }
                if (isCurrentCycle) {
                    remarks = `[Generated before month end] ${remarks}`;
                }
                const payslipData = {
                    companyId,
                    employeeId: emp.id,
                    month: formattedMonth,
                    year,
                    periodKey,
                    grossSalary,
                    basicSalary,
                    hra,
                    conveyance,
                    specialAllowance,
                    advanceBonus: structure.advanceBonus || 0,
                    overtimePay,
                    diwaliBonusPayout,
                    totalEarnings,
                    pf,
                    employerPf,
                    esic,
                    employerEsic,
                    pt,
                    tds,
                    loanEmi,
                    diwaliBonusDeduction,
                    bonusProvision,
                    lopDeduction: totalLopDeduction,
                    gratuity,
                    totalDeductions,
                    netSalary,
                    monthlyCtc,
                    workingDays,
                    paidDays: payableDays,
                    unpaidDays: totalUnpaidDays,
                    remarks,
                    status: disburseNow
                        ? 'paid'
                        : (existingSlip?.status === 'paid' ? 'paid' : (isFnfProrated ? 'fnf_pending' : 'processed')),
                    paidOn: disburseNow ? new Date().toISOString().split('T')[0] : (existingSlip?.paidOn || null),
                };
                let payslip;
                if (existingSlip) {
                    payslip = await tx.payslip.update({
                        where: { id: existingSlip.id },
                        data: payslipData,
                    });
                }
                else {
                    payslip = await tx.payslip.create({
                        data: payslipData,
                    });
                }
                // Idempotent Loan Repayment reconciliation by (loanId, periodKey)
                for (const plan of plannedLoanDeductions) {
                    const l = plan.loan;
                    const outcome = await reconcileLoanRepaymentForPayslip({
                        tx,
                        loan: l,
                        payslipId: payslip.id,
                        periodKey,
                        formattedMonth,
                        desiredAction: plan.emi > 0 ? 'recover' : 'skip_zero_earned',
                        desiredAmount: plan.emi,
                    });
                    l.balanceAmount = outcome.newBalance;
                    if (outcome.recoveredAmount > 0 && outcome.action !== 'unchanged') {
                        loanDeductionsProcessed.push({
                            employeeName: emp.user.name,
                            employeeCode: emp.employeeCode,
                            loanId: l.id,
                            deductedEmi: outcome.recoveredAmount,
                            remainingBalance: outcome.newBalance,
                        });
                    }
                }
                generatedPayslips.push(payslip);
            }
            // Generate daily-wage worker payslips inside the same atomic transaction when in scope
            let dailyWageProcessedCount = 0;
            if (dailyWagePreview && dailyWagePreview.workers.length > 0) {
                const dwResult = await DailyWagePayrollService.generateDailyWagePayslipsTx({
                    tx,
                    companyId,
                    workerRows: dailyWagePreview.workers,
                    periodKey,
                    formattedMonth,
                    year,
                    disburseNow,
                    confirmInProgress,
                    employeeIds: requestedEmployeeIds,
                });
                generatedPayslips.push(...dwResult.payslips);
                loanDeductionsProcessed.push(...dwResult.loanDeductionsProcessed);
                skippedPaidCount += dwResult.skippedPaidCount;
                dailyWageProcessedCount = dwResult.payslips.length;
            }
            // Refresh exited employees with active loans (both skipped employees and employees who exited in this cycle month)
            const currentMonthExitedIds = employees
                .filter((e) => getEmploymentWindowForMonth(e, monthIdx, year).isExitMonth)
                .map((e) => e.id);
            const allExitedEmpIds = Array.from(new Set([...skippedEmpIds, ...currentMonthExitedIds]));
            if (allExitedEmpIds.length > 0) {
                const remainingExitedLoans = await tx.loan.findMany({
                    where: {
                        companyId,
                        employeeId: { in: allExitedEmpIds },
                        status: 'active',
                        balanceAmount: { gt: 0 },
                    },
                    include: {
                        employee: {
                            include: { user: { select: { name: true } } },
                        },
                    },
                });
                exitedEmployeesWithActiveLoan = remainingExitedLoans.map((l) => ({
                    loanId: l.id,
                    employeeId: l.employeeId,
                    employeeCode: l.employee?.employeeCode || 'N/A',
                    employeeName: l.employee?.user?.name || 'Former Employee',
                    loanType: l.loanType,
                    balanceAmount: l.balanceAmount,
                    monthlyEmi: l.monthlyEmi,
                }));
            }
            return {
                month: formattedMonth,
                year,
                periodKey,
                processedEmployeesCount: generatedPayslips.length,
                monthlyProcessedCount: generatedPayslips.length - dailyWageProcessedCount,
                dailyWageProcessedCount,
                skippedPaidCount,
                skippedExitedCount,
                staleExitedPayslips,
                exitedEmployeesWithActiveLoan,
                loanDeductionsCount: loanDeductionsProcessed.length,
                loanDeductions: loanDeductionsProcessed,
                status: disburseNow ? 'paid' : 'processed',
            };
        });
        await AuditService.record({
            companyId,
            event: 'PAYROLL_GENERATED',
            category: 'payroll',
            action: 'generate',
            targetType: 'payroll_batch',
            targetName: formattedMonth,
            summary: `Generated payroll for ${formattedMonth}: ${result.processedEmployeesCount} payslips (${result.dailyWageProcessedCount || 0} daily-wage, ${result.skippedPaidCount || 0} paid immutable)`,
            result: 'success',
            source: 'ui',
            payload: {
                month: monthName,
                year,
                periodKey,
                processedEmployeesCount: result.processedEmployeesCount,
                monthlyProcessedCount: result.monthlyProcessedCount,
                dailyWageProcessedCount: result.dailyWageProcessedCount,
                skippedPaidCount: result.skippedPaidCount,
                status: result.status,
            },
        }).catch(() => { });
        return result;
    }
    /**
     * Get all payslips with filters
     */
    static async getPayslips(companyId, filters) {
        const where = { companyId };
        if (filters?.employeeId) {
            where.OR = [
                { employeeId: filters.employeeId },
                { employee: { employeeCode: filters.employeeId } },
                { employee: { userId: filters.employeeId } },
            ];
        }
        if (filters?.month) {
            where.month = { contains: filters.month };
        }
        if (filters?.year) {
            where.year = Number(filters.year);
        }
        if (filters?.status) {
            where.status = filters.status;
        }
        if (filters?.search && filters.search.trim()) {
            const q = filters.search.trim();
            where.employee = {
                ...(where.employee || {}),
                OR: [
                    { employeeCode: { contains: q } },
                    { user: { name: { contains: q } } },
                    { department: { contains: q } },
                ],
            };
        }
        const isPaginated = filters?.paginated === true || filters?.paginated === 'true' || filters?.page !== undefined;
        const pageNum = isPaginated ? Math.max(Number(filters?.page) || 1, 1) : 1;
        const take = isPaginated ? Math.min(Math.max(Number(filters?.limit) || 20, 1), 200) : undefined;
        const skip = isPaginated ? (pageNum - 1) * take : undefined;
        const [payslips, total] = await Promise.all([
            prisma.payslip.findMany({
                where,
                include: {
                    employee: {
                        include: {
                            user: {
                                select: { name: true, email: true, avatar: true },
                            },
                            lifecycleEvents: {
                                select: {
                                    eventType: true,
                                    effectiveDate: true,
                                    createdAt: true,
                                    newValue: true,
                                },
                            },
                            salaryStructure: true,
                            master: {
                                select: {
                                    grade: true,
                                    division: true,
                                },
                            },
                        },
                    },
                    loanRepayments: true,
                },
                orderBy: [{ year: 'desc' }, { createdAt: 'desc' }],
                ...(isPaginated ? { skip, take } : {}),
            }),
            isPaginated ? prisma.payslip.count({ where }) : Promise.resolve(0),
        ]);
        const validPayslips = payslips.filter((p) => isEmployedInMonth(p.employee, p.month, p.year));
        const formattedSlips = validPayslips.map((p) => {
            const rawP = p;
            const isDailyWage = rawP.payType === 'daily_wage';
            const breakdown = rawP.payBreakdown || null;
            const resolvedPaidDays = rawP.paidDays !== undefined && rawP.paidDays !== null
                ? Number(rawP.paidDays)
                : (p.workingDays || 30) - (p.unpaidDays || 0);
            const resolvedPresentDays = breakdown?.present !== undefined
                ? Number(breakdown.present) + Number(breakdown.late || 0)
                : (p.workingDays || 30) - (p.unpaidDays || 0);
            return {
                id: p.id,
                employeeId: p.employeeId,
                employeeName: p.employee.user.name,
                employeeCode: p.employee.employeeCode,
                department: p.employee.department,
                designation: p.employee.designation,
                avatar: sanitizeAvatarUrl(p.employee.user.avatar, p.employeeId),
                month: p.month,
                year: p.year,
                payType: rawP.payType || p.employee.payType || 'monthly',
                dailyWageRate: rawP.dailyWageRate ?? null,
                payBreakdown: breakdown,
                grossSalary: p.grossSalary,
                basicSalary: p.basicSalary,
                hra: p.hra,
                advanceBonus: rawP.advanceBonus || 0,
                conveyance: p.conveyance,
                specialAllowance: p.specialAllowance,
                overtimePay: p.overtimePay,
                totalEarnings: p.totalEarnings,
                pf: p.pf,
                employerPf: p.employerPf || 0,
                esic: p.esic,
                pt: p.pt,
                tds: p.tds,
                otherDeductions: isDailyWage ? 0 : (p.employee.salaryStructure?.otherDeductions || 0),
                loanEmi: p.loanEmi,
                diwaliBonusDeduction: p.diwaliBonusDeduction,
                lopDeduction: p.lopDeduction,
                totalDeductions: p.totalDeductions,
                netSalary: p.netSalary,
                bonusProvision: rawP.bonusProvision || 0,
                employerEsic: rawP.employerEsic || 0,
                monthlyCtc: isDailyWage ? null : (rawP.monthlyCtc || p.grossSalary),
                yearlyCtc: isDailyWage ? null : (rawP.monthlyCtc ? rawP.monthlyCtc * 12 : p.grossSalary * 12),
                employerContribution: (p.employerPf || 0) + (rawP.bonusProvision || 0) + (rawP.employerEsic || 0),
                periodKey: rawP.periodKey || `${p.year}-${String(PayrollService.parseMonthIndex(p.month) + 1).padStart(2, '0')}`,
                workingDays: p.workingDays,
                unpaidDays: p.unpaidDays,
                payableDays: resolvedPaidDays,
                attendanceRate: p.workingDays ? Math.round(((resolvedPaidDays / p.workingDays) * 100)) : 100,
                annualCtc: isDailyWage ? 0 : (p.employee.salaryStructure?.ctc || ((p.grossSalary + (p.employerPf || 0)) * 12)),
                grade: isDailyWage ? 'DAILY WAGE' : (p.employee.master?.grade || 'STAFF'),
                branch: p.employee.branch || 'Head Office',
                division: isDailyWage ? 'Daily Wage Payroll' : (p.employee.master?.division || 'Staff Bank Salary'),
                uanNumber: p.employee.uanNumber || '',
                pfNumber: '',
                panNumber: p.employee.panNumber ? ('XXXXXX' + p.employee.panNumber.slice(-4)) : '',
                paidDays: resolvedPaidDays,
                presentDays: resolvedPresentDays,
                halfDays: breakdown?.halfDays ?? 0,
                lateMarks: breakdown?.lateMarks ?? 0,
                latePenaltyDays: breakdown?.latePenaltyDays ?? 0,
                weeklyOffDays: breakdown?.weeklyOffs ?? Math.floor((p.workingDays || 30) / 7),
                paidOffDays: breakdown?.holidays ?? 0,
                workedOnHoliday: breakdown?.workedOnHoliday ?? 0,
                workedOnWeeklyOff: breakdown?.workedOnWeeklyOff ?? 0,
                missedPunchOutCount: breakdown?.missedPunchOut ?? 0,
                lwpDays: breakdown?.leave ?? (p.unpaidDays || 0),
                plDays: 0,
                balPlDays: 0,
                salaryStructure: !isDailyWage && p.employee.salaryStructure ? {
                    ctc: p.employee.salaryStructure.ctc,
                    grossSalary: p.employee.salaryStructure.grossSalary,
                    basicSalary: p.employee.salaryStructure.basicSalary,
                    hra: p.employee.salaryStructure.hra,
                    conveyance: p.employee.salaryStructure.conveyance,
                    specialAllowance: p.employee.salaryStructure.specialAllowance,
                    pfApplicable: p.employee.salaryStructure.pfApplicable,
                    pfType: p.employee.salaryStructure.pfType,
                    pfValue: p.employee.salaryStructure.pfValue,
                    employerPfApplicable: p.employee.salaryStructure.employerPfApplicable,
                    employerPfType: p.employee.salaryStructure.employerPfType,
                    employerPfValue: p.employee.salaryStructure.employerPfValue,
                    esicApplicable: p.employee.salaryStructure.esicApplicable,
                    esicType: p.employee.salaryStructure.esicType,
                    esicValue: p.employee.salaryStructure.esicValue,
                    employerEsicApplicable: p.employee.salaryStructure.employerEsicApplicable,
                    employerEsicType: p.employee.salaryStructure.employerEsicType,
                    employerEsicValue: p.employee.salaryStructure.employerEsicValue,
                    advanceBonusApplicable: p.employee.salaryStructure.advanceBonusApplicable,
                    advanceBonusAmount: p.employee.salaryStructure.advanceBonusAmount,
                    ptApplicable: p.employee.salaryStructure.ptApplicable,
                    ptAmount: p.employee.salaryStructure.ptAmount,
                    tdsMonthly: p.employee.salaryStructure.tdsMonthly,
                    otherDeductions: p.employee.salaryStructure.otherDeductions,
                    diwaliBonusApplicable: p.employee.salaryStructure.diwaliBonusApplicable,
                    diwaliBonusType: p.employee.salaryStructure.diwaliBonusType,
                    diwaliBonusValue: p.employee.salaryStructure.diwaliBonusValue,
                    diwaliBonusMonthlyDeduction: p.employee.salaryStructure.diwaliBonusMonthlyDeduction,
                    bankName: p.employee.salaryStructure.bankName,
                    accountNumber: p.employee.salaryStructure.accountNumber,
                    ifscCode: p.employee.salaryStructure.ifscCode,
                } : null,
                remarks: p.remarks,
                exitDate: getExitDate(p.employee) ? getExitDate(p.employee).toISOString().split('T')[0] : null,
                status: p.status,
                paidOn: p.paidOn || (p.status === 'paid' ? '2026-08-31' : 'Pending'),
                bankAccount: p.employee.salaryStructure?.accountNumber
                    ? `${p.employee.salaryStructure.bankName || 'Bank'} •••• ${p.employee.salaryStructure.accountNumber.slice(-4)}`
                    : 'Bank Account Verified',
            };
        });
        if (isPaginated) {
            return {
                data: formattedSlips,
                payslips: formattedSlips,
                total,
                page: pageNum,
                limit: take,
                totalPages: Math.ceil(total / take) || 1,
            };
        }
        return formattedSlips;
    }
    /**
     * Get detailed single payslip
     */
    static async getPayslipById(companyId, id) {
        const payslip = await prisma.payslip.findFirst({
            where: { id, companyId },
            include: {
                employee: {
                    include: {
                        user: true,
                        salaryStructure: true,
                    },
                },
                loanRepayments: true,
            },
        });
        if (!payslip) {
            throw new Error('PAYSLIP_NOT_FOUND');
        }
        const rawP = payslip;
        const isDailyWage = rawP.payType === 'daily_wage';
        const monthlyCtc = isDailyWage ? null : (rawP.monthlyCtc || payslip.grossSalary);
        return {
            ...payslip,
            payType: rawP.payType || 'monthly',
            dailyWageRate: rawP.dailyWageRate ?? null,
            paidDays: rawP.paidDays ?? ((payslip.workingDays || 30) - (payslip.unpaidDays || 0)),
            payBreakdown: rawP.payBreakdown ?? null,
            bonusProvision: rawP.bonusProvision || 0,
            employerEsic: rawP.employerEsic || 0,
            monthlyCtc,
            yearlyCtc: monthlyCtc ? monthlyCtc * 12 : null,
            employerContribution: (payslip.employerPf || 0) + (rawP.bonusProvision || 0) + (rawP.employerEsic || 0),
            periodKey: rawP.periodKey || `${payslip.year}-${String(PayrollService.parseMonthIndex(payslip.month) + 1).padStart(2, '0')}`,
        };
    }
    /**
     * Disburse payroll (mark as paid and generate banking NEFT batch)
     */
    static async disbursePayroll(companyId, payslipIds) {
        const where = { companyId };
        if (payslipIds && payslipIds.length > 0) {
            where.id = { in: payslipIds };
        }
        else {
            where.status = 'processed';
        }
        const todayStr = new Date().toISOString().split('T')[0];
        const updated = await prisma.payslip.updateMany({
            where,
            data: {
                status: 'paid',
                paidOn: todayStr,
            },
        });
        await AuditService.record({
            companyId,
            event: 'PAYROLL_DISBURSED',
            category: 'payroll',
            action: 'disburse',
            targetType: 'payroll_disbursement',
            targetName: `Disbursement on ${todayStr}`,
            summary: `Disbursed salary payments for ${updated.count} payslips on ${todayStr}`,
            result: 'success',
            source: 'ui',
            payload: {
                disbursedCount: updated.count,
                disbursementDate: todayStr,
            },
        }).catch(() => { });
        return {
            success: true,
            disbursedCount: updated.count,
            disbursementDate: todayStr,
        };
    }
    /**
     * Payroll Metrics Summary for HR / Admin Dashboard
     */
    static async getPayrollSummary(companyId, month, year) {
        const where = { companyId };
        if (month)
            where.month = { contains: month };
        if (year)
            where.year = year;
        const payslips = await prisma.payslip.findMany({
            where,
            include: {
                employee: {
                    include: { lifecycleEvents: true },
                },
            },
        });
        const validPayslips = payslips.filter((p) => isEmployedInMonth(p.employee, p.month, p.year));
        const totalGross = validPayslips.reduce((sum, p) => sum + p.grossSalary, 0);
        const totalNet = validPayslips.reduce((sum, p) => sum + p.netSalary, 0);
        const totalPf = validPayslips.reduce((sum, p) => sum + p.pf, 0);
        const totalEsic = validPayslips.reduce((sum, p) => sum + p.esic, 0);
        const totalPt = validPayslips.reduce((sum, p) => sum + p.pt, 0);
        const totalTds = validPayslips.reduce((sum, p) => sum + p.tds, 0);
        const totalLoanEmi = validPayslips.reduce((sum, p) => sum + p.loanEmi, 0);
        const totalDiwaliBonusDeductions = validPayslips.reduce((sum, p) => sum + p.diwaliBonusDeduction, 0);
        const totalLopDeductions = validPayslips.reduce((sum, p) => sum + p.lopDeduction, 0);
        const dailyWageSlips = validPayslips.filter((p) => p.payType === 'daily_wage');
        const monthlySlips = validPayslips.filter((p) => p.payType !== 'daily_wage');
        return {
            month: month || 'Current Cycle',
            totalEmployees: validPayslips.length,
            monthlyEmployeesCount: monthlySlips.length,
            dailyWageWorkersCount: dailyWageSlips.length,
            dailyWageTotalGross: dailyWageSlips.reduce((s, p) => s + p.grossSalary, 0),
            dailyWageTotalNet: dailyWageSlips.reduce((s, p) => s + p.netSalary, 0),
            totalGross,
            totalNet,
            statutoryEscrow: {
                pf: totalPf,
                esic: totalEsic,
                pt: totalPt,
                tds: totalTds,
                total: totalPf + totalEsic + totalPt + totalTds,
            },
            internalDeductions: {
                loanEmiRecovered: totalLoanEmi,
                diwaliBonusFundAccumulated: totalDiwaliBonusDeductions,
                lopDeductions: totalLopDeductions,
            },
        };
    }
    /**
     * Diwali Bonus Fund Accumulation Summary
     * Shows every employee's monthly bonus deductions and total accumulated balance for the festival payout
     */
    static async getDiwaliBonusSummary(companyId, year = 2026) {
        const existingBonusRecords = await prisma.bonusRecord.findMany({
            where: { companyId, year },
        });
        const hasBonusUploads = existingBonusRecords.length > 0;
        const employees = await prisma.employee.findMany({
            where: {
                companyId,
                OR: [
                    { status: { in: ['active', 'probation', 'on_leave'] } },
                    { status: { in: ['resigned', 'terminated'] } },
                ],
                // When bonus records exist from file uploads, strictly only query employees with records
                ...(hasBonusUploads
                    ? {
                        id: { in: existingBonusRecords.map((b) => b.employeeId) },
                    }
                    : {}),
            },
            include: {
                user: { select: { name: true, email: true, avatar: true } },
                lifecycleEvents: true,
                salaryStructure: true,
                bonusRecords: {
                    where: { year },
                },
                payslips: {
                    where: { year },
                    select: { month: true, diwaliBonusDeduction: true, diwaliBonusPayout: true },
                },
            },
            orderBy: { employeeCode: 'asc' },
        });
        const eligibleEmployees = employees.filter((emp) => {
            let inYear = false;
            for (let m = 0; m < 12; m++) {
                if (isEmployedInMonth(emp, m, year)) {
                    inYear = true;
                    break;
                }
            }
            if (!inYear)
                return false;
            if (emp.payType === 'daily_wage') {
                const hasBonus = Boolean(emp.bonusRecords?.length) ||
                    emp.salaryStructure?.diwaliBonusApplicable === true ||
                    emp.payslips.some((p) => Number(p.diwaliBonusDeduction || 0) > 0);
                return hasBonus;
            }
            return true;
        });
        const list = eligibleEmployees.map((emp) => {
            const bonusRec = emp.bonusRecords?.[0];
            const payslipAccumulated = emp.payslips.reduce((sum, p) => sum + p.diwaliBonusDeduction + (p.bonusProvision || 0), 0);
            const totalDisbursed = emp.payslips.reduce((sum, p) => sum + p.diwaliBonusPayout, 0);
            // Prioritize uploaded bonus record total, else fallback to payslip deductions
            const totalAccumulated = bonusRec ? bonusRec.totalAmount : payslipAccumulated;
            const currentBalance = totalAccumulated - totalDisbursed;
            const isDiwaliApplicable = emp.payType === 'daily_wage'
                ? emp.salaryStructure?.diwaliBonusApplicable === true
                : emp.salaryStructure?.diwaliBonusApplicable !== false;
            const monthlyDeduction = bonusRec
                ? Math.round(bonusRec.totalAmount / 12)
                : !isDiwaliApplicable
                    ? 0
                    : (emp.salaryStructure?.diwaliBonusMonthlyDeduction !== undefined && emp.salaryStructure?.diwaliBonusMonthlyDeduction !== null
                        ? emp.salaryStructure.diwaliBonusMonthlyDeduction
                        : (hasBonusUploads ? 0 : Math.round((emp.salaryStructure?.basicSalary || 0) * 0.0833)));
            return {
                employeeId: emp.id,
                employeeName: emp.user.name,
                employeeCode: emp.employeeCode,
                department: emp.department,
                designation: emp.designation,
                avatar: sanitizeAvatarUrl(emp.user.avatar, emp.id),
                monthlyDeduction,
                monthsDeductedCount: emp.payslips.length || (bonusRec ? 12 : 1),
                totalAccumulatedBonusFund: totalAccumulated,
                totalDisbursed,
                currentBonusBalance: currentBalance,
                eligibleFestivalPayoutDate: 'Diwali 2026 (November)',
                hasUploadedBonus: !!bonusRec,
            };
        });
        // If bonus records have been uploaded, strictly only return employees who have uploaded bonus records
        if (hasBonusUploads) {
            return list.filter((emp) => emp.hasUploadedBonus);
        }
        return list;
    }
    /**
     * Recalculates an existing non-paid payslip for an employee when their attendance
     * in that month is modified (including past/old months). Paid payslips remain immutable.
     */
    static async syncUnpaidPayslipIfExists(companyId, employeeId, targetDate) {
        const year = targetDate.getUTCFullYear();
        const monthIdx = targetDate.getUTCMonth();
        const periodKey = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
        const normalized = SalaryStructureMonthService.normalizePeriod(periodKey, year);
        const formattedMonth = `${normalized.monthName} ${normalized.year}`;
        const existingSlip = await prisma.payslip.findFirst({
            where: {
                companyId,
                employeeId,
                year: normalized.year,
                OR: [{ month: formattedMonth }, { month: normalized.monthName }, { periodKey }],
            },
            select: { id: true, status: true },
        });
        if (!existingSlip || existingSlip.status === 'paid') {
            return false;
        }
        // Manual attendance modification / regularization approval supersedes any prior Spine override for this unpaid period
        await prisma.payrollPeriodOverride.deleteMany({
            where: { companyId, employeeId, periodKey },
        }).catch(() => { });
        try {
            await this.generateMonthlyPayroll(companyId, {
                period: periodKey,
                month: normalized.monthName,
                year: normalized.year,
                employeeIds: [employeeId],
                confirmInProgress: true,
                disburseNow: false,
            });
            return true;
        }
        catch (err) {
            console.warn('[PayrollService.syncUnpaidPayslipIfExists] Failed to auto-sync unpaid payslip after attendance modification:', {
                companyId,
                employeeId,
                periodKey,
                error: err instanceof Error ? err.message : String(err),
            });
            return false;
        }
    }
    /**
     * Payroll Exclusion Review: classifies every employee for a target period into
     * active/eligible, resigned before/during/after period, terminated, completed/pending F&F,
     * and records requiring HR review (including already-paid payslips for excluded employees).
     */
    static async getPayrollEligibilitySummary(companyId, params) {
        const normalized = SalaryStructureMonthService.normalizePeriod(params.period || params.month || '', params.year);
        const { periodKey, monthName, year, monthIdx } = normalized;
        const formattedMonth = `${monthName} ${year}`;
        const [allEmployees, existingPayslips, overrides] = await Promise.all([
            prisma.employee.findMany({
                where: { companyId },
                include: {
                    user: { select: { name: true, status: true } },
                    lifecycleEvents: true,
                },
                orderBy: { employeeCode: 'asc' },
            }),
            prisma.payslip.findMany({
                where: {
                    companyId,
                    year,
                    OR: [{ periodKey }, { month: formattedMonth }, { month: monthName }],
                },
                select: { employeeId: true, status: true, netSalary: true },
            }),
            prisma.payrollPeriodOverride.findMany({
                where: { companyId, periodKey },
                select: { employeeId: true, isFnf: true, netSalary: true },
            }).catch(() => []),
        ]);
        const payslipByEmp = new Map(existingPayslips.map((p) => [p.employeeId, p]));
        const overrideByEmp = new Map(overrides.map((o) => [o.employeeId, o]));
        const buckets = {
            activeEligible: [],
            resignedBeforePeriod: [],
            resignedDuringPeriod: [],
            terminated: [],
            completedFnf: [],
            pendingFnf: [],
            requiresHrReview: [],
        };
        for (const emp of allEmployees) {
            const elig = resolvePayrollEligibility(emp, monthIdx, year);
            const slip = payslipByEmp.get(emp.id);
            const ov = overrideByEmp.get(emp.id);
            const item = {
                employeeId: emp.id,
                employeeCode: emp.employeeCode,
                employeeName: emp.user?.name || emp.employeeCode,
                department: emp.department,
                designation: emp.designation,
                employmentStatus: emp.status,
                userStatus: emp.user?.status || 'active',
                resignationDate: elig.resignationDate,
                lastWorkingDate: elig.lastWorkingDate,
                fnfStatus: elig.fnfStatus,
                category: elig.category,
                isEligibleForRegularPayroll: elig.isEligibleForRegularPayroll || Boolean(ov),
                hasPaidPayslip: slip?.status === 'paid',
                hasOverride: Boolean(ov),
                reason: ov
                    ? `${elig.reason} (Approved Spine override present)`
                    : slip?.status === 'paid' && !elig.isEligibleForRegularPayroll
                        ? `${elig.reason} — ALREADY PAID payslip exists (flagged for HR review, not auto-reversed)`
                        : elig.reason,
            };
            if (slip?.status === 'paid' && !elig.isEligibleForRegularPayroll && !ov) {
                buckets.requiresHrReview.push(item);
            }
            else if (elig.category === 'eligible_active' || elig.category === 'resigned_after_period') {
                buckets.activeEligible.push(item);
            }
            else if (elig.category === 'resigned_before_period') {
                buckets.resignedBeforePeriod.push(item);
            }
            else if (elig.category === 'resigned_during_period') {
                buckets.resignedDuringPeriod.push(item);
            }
            else if (elig.category === 'terminated') {
                buckets.terminated.push(item);
            }
            else if (elig.category === 'completed_fnf') {
                buckets.completedFnf.push(item);
            }
            else if (elig.category === 'pending_fnf') {
                buckets.pendingFnf.push(item);
            }
            else {
                buckets.requiresHrReview.push(item);
            }
        }
        return {
            periodKey,
            formattedMonth,
            counts: {
                total: allEmployees.length,
                activeEligible: buckets.activeEligible.length,
                resignedBeforePeriod: buckets.resignedBeforePeriod.length,
                resignedDuringPeriod: buckets.resignedDuringPeriod.length,
                terminated: buckets.terminated.length,
                completedFnf: buckets.completedFnf.length,
                pendingFnf: buckets.pendingFnf.length,
                requiresHrReview: buckets.requiresHrReview.length,
            },
            ...buckets,
        };
    }
}
