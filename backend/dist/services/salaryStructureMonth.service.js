import { prisma } from '../config/prisma.js';
import { calculateCtcStructure } from './ctcCalculator.service.js';
import { AuditService } from './audit.service.js';
export class SalaryStructureMonthService {
    /**
     * Computes monthly CTC structure from a base SalaryStructure while respecting all applicability flags,
     * explicit component splits, TDS, and other deductions.
     */
    static calculateStructureFromBase(monthlyCtc, base, overrides) {
        const basicForRate = overrides?.basicDa ?? (base?.basicSalary > 0 ? base.basicSalary : Math.round(monthlyCtc * 0.6));
        let bonusAnnual = overrides?.bonusAnnual;
        if (bonusAnnual === undefined) {
            if (base?.diwaliBonusApplicable === false) {
                bonusAnnual = 0;
            }
            else if (base?.diwaliBonusMonthlyDeduction && base.diwaliBonusMonthlyDeduction > 0) {
                bonusAnnual = Math.round(base.diwaliBonusMonthlyDeduction) * 12;
            }
            else if (base?.diwaliBonusType === 'amount') {
                bonusAnnual = Math.round(base?.diwaliBonusValue || 0) * 12;
            }
            else if (base) {
                bonusAnnual = Math.round(basicForRate * ((base?.diwaliBonusValue ?? 8.33) / 100)) * 12;
            }
            else {
                bonusAnnual = 0;
            }
        }
        return calculateCtcStructure({
            monthlyCtc,
            basicDa: overrides?.basicDa !== undefined ? overrides.basicDa : (base?.basicSalary > 0 ? base.basicSalary : undefined),
            hra: overrides?.hra !== undefined ? overrides.hra : (base?.hra > 0 ? base.hra : undefined),
            conveyance: base?.conveyance ?? 0,
            specialAllowance: base?.specialAllowance,
            bonusAnnual,
            pfApplicable: base?.pfApplicable,
            pfType: base?.pfType,
            pfValue: base?.pfValue,
            employerPfApplicable: base?.employerPfApplicable,
            employerPfType: base?.employerPfType,
            employerPfValue: base?.employerPfValue,
            ptApplicable: base?.ptApplicable,
            ptAmount: base?.ptAmount,
            esicApplicable: base?.esicApplicable,
            esicType: base?.esicType,
            esicValue: base?.esicValue,
            employerEsicApplicable: base?.employerEsicApplicable,
            employerEsicType: base?.employerEsicType,
            employerEsicValue: base?.employerEsicValue,
            advanceBonusApplicable: base?.advanceBonusApplicable,
            advanceBonusAmount: base?.advanceBonusAmount,
            tdsMonthly: base?.tdsMonthly ?? 0,
            otherDeductions: base?.otherDeductions ?? 0,
        });
    }
    /**
     * Builds a ResolvedMonthStructure from a stored SalaryStructureMonth row enriched with non-persisted
     * component metadata (conveyance, specialAllowance, tdsMonthly, otherDeductions) from base SalaryStructure.
     */
    static buildResolvedFromMonthRow(row, base) {
        const rawMonthlyCtc = row.monthlyCtc > 0 ? Math.round(row.monthlyCtc) : Math.round(row.grossSalary || 0);
        const rawGrossSalary = row.grossSalary > 0 ? Math.round(row.grossSalary) : rawMonthlyCtc;
        // Repair legacy SalaryStructureMonth rows written under old "Gross = CTC - Employer Contribution" formula
        if (rawMonthlyCtc > 0 && rawMonthlyCtc - rawGrossSalary > 1) {
            const recomputed = this.calculateStructureFromBase(rawMonthlyCtc, base, {
                basicDa: row.basicDa > 0 ? Math.round(row.basicDa) : undefined,
                bonusAnnual: row.bonusAnnual > 0 ? row.bonusAnnual : (row.bonusMonthly ? row.bonusMonthly * 12 : undefined),
            });
            return {
                ...recomputed,
                source: row.source,
                periodKey: row.periodKey,
                employeeId: row.employeeId,
                companyId: row.companyId,
                reason: row.reason,
                structureId: row.id,
            };
        }
        const grossSalary = rawGrossSalary;
        const monthlyCtc = grossSalary;
        const yearlyCtc = row.yearlyCtc || grossSalary * 12;
        const hra = monthRowHra(row);
        const advFromRow = Number(row.advanceBonus || 0);
        const advFromBase = base?.advanceBonusApplicable ? Number(base?.advanceBonusAmount || 0) : 0;
        const advanceBonus = advFromRow > 0
            ? advFromRow
            : (row.basicDa + hra + advFromBase <= grossSalary ? advFromBase : 0);
        const remainingAfterCore = Math.max(0, grossSalary - row.basicDa - hra - advanceBonus);
        const convRaw = row.source === 'monthly_override' ? 0 : Math.max(0, Math.round(base?.conveyance || 0));
        const conveyance = Math.min(convRaw, remainingAfterCore);
        const specRaw = row.source === 'monthly_override' ? 0 : Math.max(0, Math.round(base?.specialAllowance || 0));
        const specialAllowance = Math.min(specRaw, Math.max(0, remainingAfterCore - conveyance));
        const tdsMonthly = Number(base?.tdsMonthly || 0);
        const otherDeductions = Number(base?.otherDeductions || 0);
        return {
            source: row.source,
            periodKey: row.periodKey,
            employeeId: row.employeeId,
            companyId: row.companyId,
            reason: row.reason,
            structureId: row.id,
            monthlyCtc,
            yearlyCtc,
            basicDa: row.basicDa,
            hra,
            conveyance,
            specialAllowance,
            advanceBonus,
            grossSalary,
            pfEmployee: row.pfEmployee,
            pfEmployer: row.pfEmployer,
            pfTotal: row.pfEmployee + row.pfEmployer,
            pt: row.pt,
            bonusAnnual: row.bonusAnnual,
            bonusMonthly: row.bonusMonthly,
            employerEsic: row.employerEsic,
            employeeEsic: row.employeeEsic,
            tdsMonthly,
            otherDeductions,
            employerContribution: row.employerContribution,
            totalDeductions: row.totalDeductions,
            netSalary: row.netSalary,
            bifurcation: {
                netSalary: row.netSalary,
                pfTotal: row.pfEmployee + row.pfEmployer,
                pfEmployee: row.pfEmployee,
                pfEmployer: row.pfEmployer,
                pt: row.pt,
                bonusMonthly: row.bonusMonthly,
                bonusAnnual: row.bonusAnnual,
                esicTotal: row.employerEsic + row.employeeEsic,
                advanceBonus,
                monthlyCtc,
                yearlyCtc,
            },
            identityCheck: true,
        };
    }
    /**
     * Parse various representations of month/year into a normalized periodKey ('YYYY-MM')
     */
    static normalizePeriod(monthInput, yearInput) {
        const monthNames = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];
        let year = Number(yearInput) || new Date().getFullYear();
        let monthIdx = new Date().getMonth();
        if (typeof monthInput === 'string') {
            const trimmed = monthInput.trim();
            // Check if format is 'YYYY-MM'
            const matchYm = trimmed.match(/^(\d{4})-(\d{1,2})$/);
            if (matchYm) {
                year = parseInt(matchYm[1], 10);
                monthIdx = Math.max(0, Math.min(11, parseInt(matchYm[2], 10) - 1));
            }
            else {
                // Might be "October 2026" or "October"
                const parts = trimmed.split(/\s+/);
                const namePart = parts[0].toLowerCase();
                const foundIdx = monthNames.findIndex((m) => m.toLowerCase().startsWith(namePart.slice(0, 3)));
                if (foundIdx !== -1) {
                    monthIdx = foundIdx;
                }
                if (parts.length > 1) {
                    const parsedYear = parseInt(parts[1], 10);
                    if (!isNaN(parsedYear)) {
                        year = parsedYear;
                    }
                }
            }
        }
        else if (typeof monthInput === 'number') {
            if (monthInput >= 0 && monthInput <= 11) {
                monthIdx = monthInput;
            }
            else if (monthInput >= 1 && monthInput <= 12) {
                monthIdx = monthInput - 1;
            }
        }
        const mm = String(monthIdx + 1).padStart(2, '0');
        const periodKey = `${year}-${mm}`;
        const monthName = monthNames[monthIdx];
        return { periodKey, monthName, year, monthIdx };
    }
    static isBaseNewerThanRecord(base, recordDate) {
        if (!base || !(base.grossSalary > 0) || !base.updatedAt || !recordDate)
            return false;
        const baseTime = new Date(base.updatedAt).getTime();
        const recTime = new Date(recordDate).getTime();
        return Number.isFinite(baseTime) && Number.isFinite(recTime) && baseTime > recTime;
    }
    static resolveFromRevision(rev, base, companyId, employeeId, periodKey) {
        const revCtc = rev.ctc > 80000 ? Math.round(rev.ctc / 12) : Math.round(rev.ctc || 0);
        const revSum = Math.round((rev.basicSalary || 0) + (rev.hra || 0) + (rev.otherAllowance || 0));
        const monthlyCtc = revCtc > 0 ? revCtc : revSum;
        // Ignore legacy shrunken rev.hra where employer contribution had been subtracted out of CTC
        const revHra = rev.hra > 0 && Math.abs(revSum - monthlyCtc) <= 1 ? rev.hra : undefined;
        const computed = this.calculateStructureFromBase(monthlyCtc, base, {
            basicDa: rev.basicSalary > 0 ? rev.basicSalary : undefined,
            hra: revHra,
            bonusAnnual: rev.bonus ? rev.bonus * 12 : undefined,
        });
        return {
            ...computed,
            source: 'revision',
            periodKey,
            employeeId,
            companyId,
            reason: rev.remarks,
            structureId: rev.id,
        };
    }
    /**
     * Resolves the monthly CTC structure for a single employee in a given periodKey.
     * Priority:
     * 1. Specific SalaryStructureMonth record for (employeeId, periodKey), unless base SalaryStructure was updated more recently.
     * 2. Active SalaryRevision effective for that month (effectiveFrom <= periodEnd), unless base SalaryStructure was updated more recently.
     * 3. Base SalaryStructure record.
     */
    static async getStructureForMonth(companyId, employeeId, periodKey) {
        const { year, monthIdx } = this.normalizePeriod(periodKey);
        const periodEnd = new Date(Date.UTC(year, monthIdx + 1, 0, 23, 59, 59, 999));
        // 1. Check direct monthly override / cached month record
        const [monthRow, baseStructureForMonth] = await Promise.all([
            prisma.salaryStructureMonth.findUnique({
                where: {
                    employeeId_periodKey: {
                        employeeId,
                        periodKey,
                    },
                },
            }),
            prisma.salaryStructure.findUnique({
                where: { employeeId },
            }),
        ]);
        if (monthRow &&
            (monthRow.monthlyCtc > 0 || monthRow.grossSalary > 0) &&
            !this.isBaseNewerThanRecord(baseStructureForMonth, monthRow.updatedAt)) {
            return this.buildResolvedFromMonthRow(monthRow, baseStructureForMonth);
        }
        // 2. Check SalaryRevision effective for this month (only if not superseded by newer base SalaryStructure edit)
        const revisions = await prisma.salaryRevision.findMany({
            where: {
                employeeId,
                status: 'active',
                OR: [
                    { effectiveFrom: null },
                    { effectiveFrom: { lte: periodEnd } },
                ],
            },
            orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
            take: 1,
        });
        if (revisions.length > 0 &&
            (revisions[0].ctc > 0 || revisions[0].basicSalary > 0) &&
            !this.isBaseNewerThanRecord(baseStructureForMonth, revisions[0].createdAt)) {
            return this.resolveFromRevision(revisions[0], baseStructureForMonth, companyId, employeeId, periodKey);
        }
        // 3. Fallback to base SalaryStructure
        const baseStructure = baseStructureForMonth;
        if (baseStructure) {
            const monthlyCtc = baseStructure.grossSalary > 0
                ? baseStructure.grossSalary
                : (baseStructure.ctc > 80000 ? Math.round(baseStructure.ctc / 12) : baseStructure.ctc);
            if (monthlyCtc > 0) {
                const computed = this.calculateStructureFromBase(monthlyCtc, baseStructure);
                return {
                    ...computed,
                    source: 'base',
                    periodKey,
                    employeeId,
                    companyId,
                    reason: 'Base salary structure fallback',
                    structureId: baseStructure.id,
                };
            }
        }
        throw new Error(`No salary structure found for employee ${employeeId}`);
    }
    /**
     * Batch resolves structures for multiple employees in one month.
     * Efficiently batch-queries overrides, revisions, and base structures.
     */
    static async getBatchStructuresForMonth(companyId, employeeIds, periodKey) {
        const { year, monthIdx } = this.normalizePeriod(periodKey);
        const periodEnd = new Date(Date.UTC(year, monthIdx + 1, 0, 23, 59, 59, 999));
        const result = new Map();
        if (employeeIds.length === 0)
            return result;
        // Batch query month overrides and base salary structures together
        const [monthOverrides, baseStructures] = await Promise.all([
            prisma.salaryStructureMonth.findMany({
                where: {
                    companyId,
                    periodKey,
                    employeeId: { in: employeeIds },
                },
            }),
            prisma.salaryStructure.findMany({
                where: {
                    companyId,
                    employeeId: { in: employeeIds },
                },
            }),
        ]);
        const baseByEmp = new Map();
        for (const b of baseStructures) {
            baseByEmp.set(b.employeeId, b);
        }
        for (const row of monthOverrides) {
            const base = baseByEmp.get(row.employeeId);
            if ((row.monthlyCtc > 0 || row.grossSalary > 0) &&
                !this.isBaseNewerThanRecord(base, row.updatedAt)) {
                result.set(row.employeeId, this.buildResolvedFromMonthRow(row, base));
            }
        }
        const missingEmpIds = employeeIds.filter((id) => !result.has(id));
        if (missingEmpIds.length === 0)
            return result;
        // Batch query active revisions
        const revisions = await prisma.salaryRevision.findMany({
            where: {
                companyId,
                employeeId: { in: missingEmpIds },
                status: 'active',
                OR: [
                    { effectiveFrom: null },
                    { effectiveFrom: { lte: periodEnd } },
                ],
            },
            orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
        });
        const revByEmp = new Map();
        for (const rev of revisions) {
            if (!revByEmp.has(rev.employeeId)) {
                revByEmp.set(rev.employeeId, rev);
            }
        }
        for (const empId of missingEmpIds) {
            const rev = revByEmp.get(empId);
            const base = baseByEmp.get(empId);
            if (rev &&
                (rev.ctc > 0 || rev.basicSalary > 0) &&
                !this.isBaseNewerThanRecord(base, rev.createdAt)) {
                result.set(empId, this.resolveFromRevision(rev, base, companyId, empId, periodKey));
            }
        }
        const stillMissing = employeeIds.filter((id) => !result.has(id));
        if (stillMissing.length === 0)
            return result;
        for (const base of baseStructures) {
            if (!stillMissing.includes(base.employeeId))
                continue;
            const monthlyCtc = base.grossSalary > 0
                ? base.grossSalary
                : (base.ctc > 80000 ? Math.round(base.ctc / 12) : base.ctc);
            if (monthlyCtc > 0) {
                const computed = this.calculateStructureFromBase(monthlyCtc, base);
                result.set(base.employeeId, {
                    ...computed,
                    source: 'base',
                    periodKey,
                    employeeId: base.employeeId,
                    companyId,
                    reason: 'Base salary structure fallback',
                    structureId: base.id,
                });
            }
        }
        return result;
    }
    /**
     * Apply a manual CTC edit for an employee:
     * - scope = 'this_month' (DEFAULT): updates or creates `SalaryStructureMonth(source='monthly_override')`.
     * - scope = 'from_this_month': creates a `SalaryRevision` effective from the start of the month,
     *   updates base `SalaryStructure`, writes `CtcChangeHistory`, and records `SalaryStructureMonth(source='revision')`.
     *
     * Enforces payslip lock checks:
     * - If payslip is 'paid': BLOCKS with clear error message.
     * - If payslip is 'processed': allows update and signals if regeneration is required.
     */
    static async setMonthlyOverride(companyId, employeeId, periodKey, data) {
        const { periodKey: normalizedPeriod, year, monthIdx, monthName } = this.normalizePeriod(periodKey);
        const scope = data.scope || 'this_month';
        if (!data.reason || !data.reason.trim()) {
            throw new Error('A reason is required for CTC changes');
        }
        const employee = await prisma.employee.findUnique({
            where: { id: employeeId },
            include: { user: { select: { name: true } }, salaryStructure: true },
        });
        if (!employee || employee.companyId !== companyId) {
            throw new Error('Employee not found in organization');
        }
        // Check if a payslip exists for this period
        const existingPayslip = await prisma.payslip.findFirst({
            where: {
                companyId,
                employeeId,
                year,
                OR: [
                    { month: { contains: monthName } },
                    { periodKey: normalizedPeriod },
                ],
            },
        });
        if (existingPayslip && existingPayslip.status === 'paid') {
            throw new Error(`Cannot edit CTC for ${monthName} ${year}: The payslip for this employee is already disbursed and locked (Status: PAID). Historical paid records cannot be modified.`);
        }
        // Calculate new structure using pure calculator
        const struct = employee.salaryStructure;
        const calculated = this.calculateStructureFromBase(data.monthlyCtc, struct, {
            basicDa: data.basicDa,
            bonusAnnual: data.bonusAnnual,
        });
        const monthStart = new Date(Date.UTC(year, monthIdx, 1, 0, 0, 0, 0));
        const previousCtc = employee.salaryStructure?.ctc || 0;
        const result = await prisma.$transaction(async (tx) => {
            let resolvedSource = 'monthly_override';
            if (scope === 'from_this_month') {
                resolvedSource = 'revision';
                // 1. Close current active revisions prior to this month
                const prevEffectiveTo = new Date(Date.UTC(year, monthIdx, 0, 23, 59, 59, 999));
                await tx.salaryRevision.updateMany({
                    where: {
                        employeeId,
                        status: 'active',
                        OR: [
                            { effectiveFrom: null },
                            { effectiveFrom: { lte: prevEffectiveTo } },
                        ],
                    },
                    data: {
                        effectiveTo: prevEffectiveTo,
                        status: 'closed',
                    },
                });
                // 2. Create new SalaryRevision
                const revision = await tx.salaryRevision.create({
                    data: {
                        companyId,
                        employeeId,
                        ctc: calculated.monthlyCtc,
                        basicSalary: calculated.basicDa,
                        hra: calculated.hra,
                        pfEmployee: calculated.pfEmployee,
                        pfEmployer: calculated.pfEmployer,
                        pt: calculated.pt,
                        bonus: calculated.bonusMonthly,
                        effectiveFrom: monthStart,
                        status: 'active',
                        remarks: data.reason.trim(),
                    },
                });
                // 3. Update base SalaryStructure
                await tx.salaryStructure.upsert({
                    where: { employeeId },
                    create: {
                        companyId,
                        employeeId,
                        ctc: calculated.yearlyCtc,
                        grossSalary: calculated.grossSalary,
                        basicSalary: calculated.basicDa,
                        hra: calculated.hra,
                        pfValue: calculated.pfEmployee,
                        pfType: 'amount',
                        employerPfValue: calculated.pfEmployer,
                        employerPfType: 'amount',
                        ptAmount: calculated.pt,
                        diwaliBonusMonthlyDeduction: calculated.bonusMonthly,
                    },
                    update: {
                        ctc: calculated.yearlyCtc,
                        grossSalary: calculated.grossSalary,
                        basicSalary: calculated.basicDa,
                        hra: calculated.hra,
                        pfValue: calculated.pfEmployee,
                        pfType: 'amount',
                        employerPfValue: calculated.pfEmployer,
                        employerPfType: 'amount',
                        ptAmount: calculated.pt,
                        diwaliBonusMonthlyDeduction: calculated.bonusMonthly,
                    },
                });
                // 4. Record CtcChangeHistory
                await tx.ctcChangeHistory.create({
                    data: {
                        companyId,
                        employeeId,
                        previousCtc,
                        newCtc: calculated.monthlyCtc,
                        previousBasic: employee.salaryStructure?.basicSalary,
                        newBasic: calculated.basicDa,
                        effectiveFrom: monthStart,
                        reason: data.reason.trim(),
                        changedById: data.createdById,
                    },
                });
            }
            // Upsert SalaryStructureMonth for this specific periodKey
            const monthRow = await tx.salaryStructureMonth.upsert({
                where: {
                    employeeId_periodKey: {
                        employeeId,
                        periodKey: normalizedPeriod,
                    },
                },
                create: {
                    companyId,
                    employeeId,
                    periodKey: normalizedPeriod,
                    monthlyCtc: calculated.monthlyCtc,
                    yearlyCtc: calculated.yearlyCtc,
                    basicDa: calculated.basicDa,
                    hra: calculated.hra,
                    grossSalary: calculated.grossSalary,
                    pfEmployee: calculated.pfEmployee,
                    pfEmployer: calculated.pfEmployer,
                    pt: calculated.pt,
                    bonusAnnual: calculated.bonusAnnual,
                    bonusMonthly: calculated.bonusMonthly,
                    employerEsic: calculated.employerEsic,
                    employeeEsic: calculated.employeeEsic,
                    employerContribution: calculated.employerContribution,
                    totalDeductions: calculated.totalDeductions,
                    netSalary: calculated.netSalary,
                    source: resolvedSource,
                    reason: data.reason.trim(),
                    createdById: data.createdById,
                },
                update: {
                    monthlyCtc: calculated.monthlyCtc,
                    yearlyCtc: calculated.yearlyCtc,
                    basicDa: calculated.basicDa,
                    hra: calculated.hra,
                    grossSalary: calculated.grossSalary,
                    pfEmployee: calculated.pfEmployee,
                    pfEmployer: calculated.pfEmployer,
                    pt: calculated.pt,
                    bonusAnnual: calculated.bonusAnnual,
                    bonusMonthly: calculated.bonusMonthly,
                    employerEsic: calculated.employerEsic,
                    employeeEsic: calculated.employeeEsic,
                    employerContribution: calculated.employerContribution,
                    totalDeductions: calculated.totalDeductions,
                    netSalary: calculated.netSalary,
                    source: resolvedSource,
                    reason: data.reason.trim(),
                    createdById: data.createdById,
                },
            });
            if (scope === 'from_this_month') {
                // Forward-update subsequent months in salary_structure_months
                await tx.salaryStructureMonth.updateMany({
                    where: {
                        employeeId,
                        periodKey: { gt: normalizedPeriod },
                        source: { in: ['revision', 'base'] },
                    },
                    data: {
                        monthlyCtc: calculated.monthlyCtc,
                        yearlyCtc: calculated.yearlyCtc,
                        basicDa: calculated.basicDa,
                        hra: calculated.hra,
                        grossSalary: calculated.grossSalary,
                        pfEmployee: calculated.pfEmployee,
                        pfEmployer: calculated.pfEmployer,
                        pt: calculated.pt,
                        bonusAnnual: calculated.bonusAnnual,
                        bonusMonthly: calculated.bonusMonthly,
                        employerEsic: calculated.employerEsic,
                        employeeEsic: calculated.employeeEsic,
                        employerContribution: calculated.employerContribution,
                        totalDeductions: calculated.totalDeductions,
                        netSalary: calculated.netSalary,
                    },
                });
            }
            // Synchronize un-disbursed payslips (status !== 'paid') for this employee
            const unPaidSlips = await tx.payslip.findMany({
                where: {
                    companyId,
                    employeeId,
                    status: { not: 'paid' },
                    year: { gte: year },
                },
            });
            for (const slip of unPaidSlips) {
                const slipNorm = SalaryStructureMonthService.normalizePeriod(slip.periodKey || slip.month, slip.year);
                if (scope === 'this_month') {
                    if (slipNorm.periodKey !== normalizedPeriod)
                        continue;
                }
                else {
                    if (slipNorm.year < year || (slipNorm.year === year && slipNorm.monthIdx < monthIdx))
                        continue;
                }
                const workingDays = slip.workingDays || 30;
                const unpaidDays = slip.unpaidDays || 0;
                const perDayWage = calculated.grossSalary / workingDays;
                const lopDeduction = Math.round(unpaidDays * perDayWage);
                const fixedDeds = calculated.pfEmployee + calculated.pfEmployer + calculated.employeeEsic + calculated.employerEsic + calculated.pt + calculated.bonusMonthly + (slip.tds || 0) + (slip.loanEmi || 0);
                const totalDeds = fixedDeds + lopDeduction;
                const netSal = Math.max(0, calculated.grossSalary - totalDeds);
                await tx.payslip.update({
                    where: { id: slip.id },
                    data: {
                        grossSalary: calculated.grossSalary,
                        basicSalary: calculated.basicDa,
                        hra: calculated.hra,
                        totalEarnings: calculated.grossSalary,
                        pf: calculated.pfEmployee,
                        employerPf: calculated.pfEmployer,
                        esic: calculated.employeeEsic,
                        employerEsic: calculated.employerEsic,
                        pt: calculated.pt,
                        diwaliBonusDeduction: calculated.bonusMonthly,
                        lopDeduction,
                        totalDeductions: totalDeds,
                        netSalary: netSal,
                        monthlyCtc: calculated.grossSalary,
                    },
                });
            }
            return {
                monthRow,
                resolvedSource,
            };
        });
        await AuditService.record({
            companyId,
            event: 'CTC_MODIFIED',
            category: 'payroll',
            action: scope === 'from_this_month' ? 'revision' : 'override',
            targetType: 'employee_ctc',
            targetId: employeeId,
            targetName: employee.user?.name || employee.employeeCode,
            summary: `Modified CTC for ${monthName} ${year} (${scope}): Monthly ₹${calculated.monthlyCtc}, Net ₹${calculated.netSalary}. Reason: ${data.reason}`,
            result: 'success',
            source: 'ui',
            payload: {
                employeeId,
                periodKey: normalizedPeriod,
                scope,
                oldCtc: previousCtc,
                newMonthlyCtc: calculated.monthlyCtc,
                newGross: calculated.grossSalary,
                newNet: calculated.netSalary,
                reason: data.reason,
            },
        }).catch(() => { });
        return {
            structure: {
                ...calculated,
                source: result.resolvedSource,
                periodKey: normalizedPeriod,
                employeeId,
                companyId,
                reason: data.reason.trim(),
                structureId: result.monthRow.id,
            },
            payslipStatus: existingPayslip?.status,
            requiresRegeneration: existingPayslip?.status === 'processed',
            message: `CTC successfully updated for ${monthName} ${year} (${scope === 'this_month' ? 'This month only' : 'From this month onward'}).`,
        };
    }
    /**
     * Recalculates CTC structure for all active employees under the new client calculation spec.
     * Default: dry run returning preview diff table.
     * If apply = true: writes SalaryRevision and SalaryStructureMonth in an atomic transaction.
     */
    static async recalculateAllStructures(companyId, options) {
        const { effectiveMonth, apply = false, createdById } = options;
        const { periodKey, monthName, year, monthIdx } = this.normalizePeriod(effectiveMonth);
        const monthStart = new Date(Date.UTC(year, monthIdx, 1, 0, 0, 0, 0));
        // Check if paid payslips exist for this month
        const paidSlips = await prisma.payslip.findMany({
            where: {
                companyId,
                year,
                status: 'paid',
                OR: [
                    { month: { contains: monthName } },
                    { periodKey },
                ],
            },
            select: { id: true, employeeId: true },
        });
        if (paidSlips.length > 0 && apply) {
            throw new Error(`Cannot recalculate CTC for ${monthName} ${year}: ${paidSlips.length} employees already have disbursed/paid payslips for this month.`);
        }
        const employees = await prisma.employee.findMany({
            where: {
                companyId,
                status: 'active',
            },
            include: {
                user: { select: { name: true, email: true } },
                salaryStructure: true,
                bonusRecords: { where: { year } },
            },
            orderBy: { employeeCode: 'asc' },
        });
        const diffRows = [];
        let grossChangedCount = 0;
        let netChangedCount = 0;
        let unchangedCount = 0;
        let missingCtcCount = 0;
        for (const emp of employees) {
            const s = emp.salaryStructure;
            if (!s || (!s.ctc && !s.grossSalary)) {
                missingCtcCount++;
                continue;
            }
            const monthlyCtc = s.grossSalary > 0
                ? s.grossSalary
                : (s.ctc > 80000 ? Math.round(s.ctc / 12) : s.ctc);
            const oldGross = s.grossSalary || 0;
            const oldBasic = s.basicSalary || 0;
            const oldPf = s.pfApplicable ? (s.pfType === 'amount' ? s.pfValue : (oldBasic >= 25000 ? 3000 : Math.round(oldBasic * 0.12))) : 0;
            const oldPt = s.ptApplicable ? (s.ptAmount || 200) : 0;
            const isEsicApp = s.esicApplicable !== undefined && s.esicApplicable !== null
                ? Boolean(s.esicApplicable)
                : false;
            const oldEsic = isEsicApp
                ? (s.esicType === 'amount' ? (s.esicValue || 0) : Math.round(oldBasic * ((s.esicValue ?? 0.75) / 100)))
                : 0;
            const oldEmployerEsic = (isEsicApp && s.employerEsicApplicable)
                ? (s.employerEsicType === 'amount' ? (s.employerEsicValue || 0) : Math.round(oldBasic * ((s.employerEsicValue ?? 3.25) / 100)))
                : 0;
            const oldDiwali = s.diwaliBonusApplicable !== false ? (s.diwaliBonusMonthlyDeduction || Math.round(oldBasic * 0.0833)) : 0;
            const oldNet = Math.round(oldGross - (oldPf + oldPt + oldEsic + oldEmployerEsic + oldDiwali));
            const bonusAnnual = s.diwaliBonusApplicable === false
                ? 0
                : emp.bonusRecords?.[0]?.totalAmount || (s.diwaliBonusMonthlyDeduction ? s.diwaliBonusMonthlyDeduction * 12 : 0);
            const computed = this.calculateStructureFromBase(monthlyCtc, s, { bonusAnnual });
            const grossDiff = computed.grossSalary - oldGross;
            const netDiff = computed.netSalary - oldNet;
            if (grossDiff !== 0)
                grossChangedCount++;
            if (netDiff !== 0)
                netChangedCount++;
            if (grossDiff === 0 && netDiff === 0)
                unchangedCount++;
            diffRows.push({
                employeeId: emp.id,
                employeeCode: emp.employeeCode,
                employeeName: emp.user?.name || emp.employeeCode,
                department: emp.department,
                designation: emp.designation,
                monthlyCtc,
                oldGross,
                newGross: computed.grossSalary,
                grossDiff,
                oldNet,
                newNet: computed.netSalary,
                netDiff,
                newBasicDa: computed.basicDa,
                newHra: computed.hra,
                pfEmployee: computed.pfEmployee,
                pfEmployer: computed.pfEmployer,
                pt: computed.pt,
                bonusMonthly: computed.bonusMonthly,
                employerEsic: computed.employerEsic,
                employeeEsic: computed.employeeEsic,
                employerContribution: computed.employerContribution,
                totalDeductions: computed.totalDeductions,
            });
        }
        if (apply) {
            await prisma.$transaction(async (tx) => {
                for (const row of diffRows) {
                    // 1. Create SalaryRevision
                    await tx.salaryRevision.create({
                        data: {
                            companyId,
                            employeeId: row.employeeId,
                            ctc: row.monthlyCtc,
                            basicSalary: row.newBasicDa,
                            hra: row.newHra,
                            pfEmployee: row.pfEmployee,
                            pfEmployer: row.pfEmployer,
                            pt: row.pt,
                            bonus: row.bonusMonthly,
                            effectiveFrom: monthStart,
                            status: 'active',
                            remarks: `Global CTC calculation alignment applied for ${monthName} ${year}`,
                        },
                    });
                    // 2. Upsert SalaryStructureMonth
                    await tx.salaryStructureMonth.upsert({
                        where: {
                            employeeId_periodKey: {
                                employeeId: row.employeeId,
                                periodKey,
                            },
                        },
                        create: {
                            companyId,
                            employeeId: row.employeeId,
                            periodKey,
                            monthlyCtc: row.monthlyCtc,
                            yearlyCtc: row.monthlyCtc * 12,
                            basicDa: row.newBasicDa,
                            hra: row.newHra,
                            grossSalary: row.newGross,
                            pfEmployee: row.pfEmployee,
                            pfEmployer: row.pfEmployer,
                            pt: row.pt,
                            bonusAnnual: row.bonusMonthly * 12,
                            bonusMonthly: row.bonusMonthly,
                            employerEsic: row.employerEsic,
                            employeeEsic: row.employeeEsic,
                            employerContribution: row.employerContribution,
                            totalDeductions: row.totalDeductions,
                            netSalary: row.newNet,
                            source: 'revision',
                            reason: `Batch recalculation for ${monthName} ${year}`,
                            createdById,
                        },
                        update: {
                            monthlyCtc: row.monthlyCtc,
                            yearlyCtc: row.monthlyCtc * 12,
                            basicDa: row.newBasicDa,
                            hra: row.newHra,
                            grossSalary: row.newGross,
                            pfEmployee: row.pfEmployee,
                            pfEmployer: row.pfEmployer,
                            pt: row.pt,
                            bonusAnnual: row.bonusMonthly * 12,
                            bonusMonthly: row.bonusMonthly,
                            employerEsic: row.employerEsic,
                            employeeEsic: row.employeeEsic,
                            employerContribution: row.employerContribution,
                            totalDeductions: row.totalDeductions,
                            netSalary: row.newNet,
                            source: 'revision',
                            reason: `Batch recalculation for ${monthName} ${year}`,
                            createdById,
                        },
                    });
                    // 3. Update base SalaryStructure
                    await tx.salaryStructure.updateMany({
                        where: { employeeId: row.employeeId },
                        data: {
                            ctc: row.monthlyCtc * 12,
                            grossSalary: row.newGross,
                            basicSalary: row.newBasicDa,
                            hra: row.newHra,
                            pfValue: row.pfEmployee,
                            pfType: 'amount',
                            employerPfValue: row.pfEmployer,
                            employerPfType: 'amount',
                            ptAmount: row.pt,
                            diwaliBonusMonthlyDeduction: row.bonusMonthly,
                        },
                    });
                }
            });
            await AuditService.record({
                companyId,
                event: 'CTC_BATCH_RECALCULATED',
                category: 'payroll',
                action: 'recalculate',
                targetType: 'payroll_batch',
                targetName: `${monthName} ${year}`,
                summary: `Applied CTC recalculation for ${diffRows.length} active employees for ${monthName} ${year}`,
                result: 'success',
                source: 'ui',
                payload: {
                    periodKey,
                    appliedCount: diffRows.length,
                    grossChangedCount,
                    netChangedCount,
                },
            }).catch(() => { });
        }
        return {
            periodKey,
            monthName,
            year,
            applied: apply,
            summary: {
                totalActiveEmployees: employees.length,
                evaluatedCount: diffRows.length,
                grossChangedCount,
                netChangedCount,
                unchangedCount,
                missingCtcCount,
            },
            rows: diffRows,
        };
    }
}
function monthRowHra(row) {
    if (row.hra && row.hra > 0)
        return row.hra;
    return Math.max(0, row.grossSalary - row.basicDa);
}
