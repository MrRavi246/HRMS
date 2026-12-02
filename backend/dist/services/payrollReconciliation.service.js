import xlsx from 'xlsx';
import { prisma } from '../config/prisma.js';
import { AuditService } from './audit.service.js';
import { SalaryStructureMonthService } from './salaryStructureMonth.service.js';
const MONTH_ABBR_TO_NUM = {
    jan: '01', january: '01',
    feb: '02', february: '02',
    mar: '03', march: '03',
    apr: '04', april: '04',
    may: '05',
    jun: '06', june: '06',
    jul: '07', july: '07',
    aug: '08', august: '08',
    sep: '09', sept: '09', september: '09',
    oct: '10', october: '10',
    nov: '11', november: '11',
    dec: '12', december: '12',
};
/** Verified cross-system employee code aliases (Spine code -> normalized DB code) */
const VERIFIED_CODE_ALIASES = {
    '45': '7250', // Worker Spine #45 (Parmar Maniben Dineshbhai) <-> EMP-7250
};
export function normalizeEmployeeCode(raw) {
    const s = String(raw ?? '').trim().toUpperCase();
    if (!s)
        return '';
    const stripped = s.replace(/^EMP-?/i, '').trim();
    return stripped.replace(/^0+(?=\d)/, '');
}
function toNum(v) {
    if (v === null || v === undefined || v === '')
        return 0;
    const n = Number(String(v).replace(/,/g, '').trim());
    return Number.isFinite(n) ? n : 0;
}
function detectPeriodKeyFromText(text) {
    const m = String(text || '').match(/(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s*[-/]?\s*(20\d{2})/i);
    if (!m)
        return null;
    const mm = MONTH_ABBR_TO_NUM[m[1].toLowerCase()];
    if (!mm)
        return null;
    return `${m[2]}-${mm}`;
}
export class PayrollReconciliationService {
    static parseStaffSpineBuffer(buffer) {
        const wb = xlsx.read(buffer, { type: 'buffer' });
        let detectedPeriod = null;
        const rows = [];
        for (const sheetName of wb.SheetNames) {
            const ws = wb.Sheets[sheetName];
            const matrix = xlsx.utils.sheet_to_json(ws, { header: 1, defval: '' });
            if (!matrix || matrix.length === 0)
                continue;
            if (!detectedPeriod) {
                for (let i = 0; i < Math.min(5, matrix.length); i++) {
                    const joined = matrix[i].join(' ');
                    const found = detectPeriodKeyFromText(joined);
                    if (found) {
                        detectedPeriod = found;
                        break;
                    }
                }
            }
            let headerIdx = -1;
            for (let i = 0; i < Math.min(10, matrix.length); i++) {
                const trimmed = matrix[i].map((c) => String(c ?? '').trim());
                if (trimmed.includes('Code') && trimmed.includes('Net Paid')) {
                    headerIdx = i;
                    break;
                }
            }
            if (headerIdx === -1)
                continue;
            const headers = matrix[headerIdx].map((h) => String(h ?? '').trim());
            const col = (name) => headers.findIndex((h) => h.toLowerCase() === name.toLowerCase());
            const idxSr = 0;
            const idxCode = col('Code');
            const idxName = col('Employee Name');
            const idxBranch = col('Branch');
            const idxDept = col('Department');
            const idxDesig = col('Designation');
            const idxTotalDays = col('Total Days');
            const idxPrivLeave = col('PRIV_LEAVE');
            const idxLwp = col('leave_wo_pay');
            const idxWklyOff = col('wkly_off');
            const idxHoliday = col('paid_holiday');
            const idxAbsent = col('day_absent');
            const idxPresent = col('Days Present');
            const idxPaidDays = col('day_paid');
            const idxCtc = col('CTC');
            const idxGrossBasic = col('Gross Basic');
            const idxGrossHra = col('Gross HRA');
            const idxGrossOther = col('Gross Other Allowanc');
            const idxBasic = col('Basic');
            const idxHra = col('HRA');
            const idxOtherAllow = col('Other Allowance');
            const idxAdvBonus = col('Advance Bonus');
            const idxTotalAllow = col('Total Allowance');
            const idxPf = col('PROVFUND');
            const idxEsic = col('ESIC');
            const idxPt = col('PTax');
            const idxTds = col('TDS');
            const idxLoan = col('Loan');
            const idxAdvance = col('Salary Advance');
            const idxGratuity = col('Gratuity');
            const idxOtherDed = col('Other Deducation');
            const idxTotalDed = col('Total Deductions');
            const idxNetPaid = col('Net Paid');
            for (let i = headerIdx + 1; i < matrix.length; i++) {
                const r = matrix[i];
                const srVal = r[idxSr];
                const code = String(r[idxCode] ?? '').trim();
                const empName = String(r[idxName] ?? '').trim();
                if (!code || !empName || empName.toUpperCase().includes('TOTAL') || srVal === '' || isNaN(Number(srVal))) {
                    continue;
                }
                const ctc = toNum(r[idxCtc]);
                const grossBasic = toNum(r[idxGrossBasic]);
                const grossHra = toNum(r[idxGrossHra]);
                const grossOtherAllowance = toNum(r[idxGrossOther]);
                const basicSalary = toNum(r[idxBasic]);
                const hra = toNum(r[idxHra]);
                const otherAllowance = toNum(r[idxOtherAllow]);
                const advanceBonus = toNum(r[idxAdvBonus]);
                const grossSalary = toNum(r[idxTotalAllow]);
                const pf = toNum(r[idxPf]);
                const esic = toNum(r[idxEsic]);
                const pt = toNum(r[idxPt]);
                const tds = toNum(r[idxTds]);
                const loanEmi = toNum(r[idxLoan]);
                const salaryAdvance = toNum(r[idxAdvance]);
                const gratuity = toNum(r[idxGratuity]);
                const otherDeductions = toNum(r[idxOtherDed]);
                const totalDeductions = toNum(r[idxTotalDed]);
                const netSalary = toNum(r[idxNetPaid]);
                // Employer statutory contributions are part of CTC above Earned Gross (never deducted from Net Paid)
                const employerPf = pf > 0 ? Math.round((pf / 12) * 13) : 0;
                const employerEsic = esic > 0 ? Math.max(0, Math.round((esic / 0.75) * 3.25)) : 0;
                const rawRow = {};
                headers.forEach((h, idx) => {
                    if (h)
                        rawRow[h] = r[idx];
                });
                rows.push({
                    sourceType: 'staff_spine',
                    sourceSheet: sheetName,
                    sourceCode: code,
                    employeeName: empName,
                    branch: idxBranch >= 0 ? String(r[idxBranch] ?? '').trim() : sheetName,
                    department: idxDept >= 0 ? String(r[idxDept] ?? '').trim() : '',
                    designation: idxDesig >= 0 ? String(r[idxDesig] ?? '').trim() : '',
                    payType: 'monthly',
                    workingDays: toNum(r[idxTotalDays]) || 30,
                    paidDays: toNum(r[idxPaidDays]),
                    absentDays: toNum(r[idxAbsent]),
                    presentDays: toNum(r[idxPresent]),
                    paidLeaveDays: toNum(r[idxPrivLeave]),
                    unpaidLeaveDays: toNum(r[idxLwp]),
                    weeklyOffDays: toNum(r[idxWklyOff]),
                    holidayDays: toNum(r[idxHoliday]),
                    monthlyCtc: ctc,
                    dailyWageRate: null,
                    grossBasic,
                    grossHra,
                    grossOtherAllowance,
                    basicSalary,
                    hra,
                    otherAllowance,
                    advanceBonus,
                    grossSalary,
                    pf,
                    employerPf,
                    esic,
                    employerEsic,
                    pt,
                    tds,
                    loanEmi,
                    salaryAdvance,
                    gratuity,
                    otherDeductions,
                    totalDeductions,
                    netSalary,
                    isFnf: empName.toUpperCase().includes('F&F'),
                    rawRow,
                });
            }
        }
        return { periodKey: detectedPeriod, rows };
    }
    static parseWorkerSpineBuffer(buffer) {
        const wb = xlsx.read(buffer, { type: 'buffer' });
        const masterSheetName = wb.SheetNames.find((s) => s.trim().toLowerCase() === 'master');
        if (!masterSheetName) {
            throw new Error('Worker Salary Spine must contain a "Master" sheet.');
        }
        const ws = wb.Sheets[masterSheetName];
        const matrix = xlsx.utils.sheet_to_json(ws, { header: 1, defval: '' });
        let detectedPeriod = null;
        for (let i = 0; i < Math.min(5, matrix.length); i++) {
            const found = detectPeriodKeyFromText(matrix[i].join(' '));
            if (found) {
                detectedPeriod = found;
                break;
            }
        }
        let headerIdx = -1;
        for (let i = 0; i < Math.min(10, matrix.length); i++) {
            const trimmed = matrix[i].map((c) => String(c ?? '').trim());
            if (trimmed.includes('Code') && trimmed.includes('Net Paid')) {
                headerIdx = i;
                break;
            }
        }
        if (headerIdx === -1) {
            throw new Error('Could not locate Code / Net Paid headers in Worker Master sheet.');
        }
        const headers = matrix[headerIdx].map((h) => String(h ?? '').trim());
        const col = (name) => headers.findIndex((h) => h.toLowerCase() === name.toLowerCase());
        const idxCode = col('Code');
        const idxName = col('Employee Name');
        const idxRate = col('CTC');
        const idxWorking = col('Working Day');
        const idxAbsent = col('day_absent');
        const idxPaidDays = col('Paid Days');
        const idxBasic = col('Basic');
        const idxAdvance = col('Salary Advance');
        const idxTotalDed = col('Total Deductions');
        const idxNetPaid = col('Net Paid');
        const rows = [];
        for (let i = headerIdx + 1; i < matrix.length; i++) {
            const r = matrix[i];
            const srVal = r[0];
            const code = String(r[idxCode] ?? '').trim();
            const empName = String(r[idxName] ?? '').trim();
            if (!code || !empName || empName.toUpperCase().includes('TOTAL') || srVal === '' || isNaN(Number(srVal))) {
                continue;
            }
            const rate = toNum(r[idxRate]);
            const workingDays = toNum(r[idxWorking]) || 30;
            const absentDays = toNum(r[idxAbsent]);
            const paidDays = toNum(r[idxPaidDays]);
            const basicSalary = toNum(r[idxBasic]);
            const salaryAdvance = toNum(r[idxAdvance]);
            const totalDeductions = toNum(r[idxTotalDed]);
            const netSalary = toNum(r[idxNetPaid]);
            const rawRow = {};
            headers.forEach((h, idx) => {
                if (h)
                    rawRow[h] = r[idx];
            });
            rows.push({
                sourceType: 'worker_spine',
                sourceSheet: masterSheetName,
                sourceCode: code,
                employeeName: empName,
                payType: 'daily_wage',
                workingDays,
                paidDays,
                absentDays,
                presentDays: paidDays,
                paidLeaveDays: 0,
                unpaidLeaveDays: 0,
                weeklyOffDays: 0,
                holidayDays: 0,
                monthlyCtc: null,
                dailyWageRate: rate,
                grossBasic: basicSalary,
                grossHra: 0,
                grossOtherAllowance: 0,
                basicSalary,
                hra: 0,
                otherAllowance: 0,
                advanceBonus: 0,
                grossSalary: basicSalary,
                pf: 0,
                employerPf: 0,
                esic: 0,
                employerEsic: 0,
                pt: 0,
                tds: 0,
                loanEmi: 0,
                salaryAdvance,
                gratuity: 0,
                otherDeductions: 0,
                totalDeductions,
                netSalary,
                isFnf: empName.toUpperCase().includes('F&F'),
                rawRow,
            });
        }
        return { periodKey: detectedPeriod, rows };
    }
    static async previewReconciliation(companyId, params) {
        const parsedRows = [];
        let detectedPeriod = params.periodKey || null;
        if (params.staffBuffer) {
            const staff = this.parseStaffSpineBuffer(params.staffBuffer);
            parsedRows.push(...staff.rows);
            if (!detectedPeriod && staff.periodKey)
                detectedPeriod = staff.periodKey;
        }
        if (params.workerBuffer) {
            const worker = this.parseWorkerSpineBuffer(params.workerBuffer);
            parsedRows.push(...worker.rows);
            if (!detectedPeriod && worker.periodKey)
                detectedPeriod = worker.periodKey;
        }
        const periodKey = detectedPeriod || '2026-11';
        const normalizedPeriod = SalaryStructureMonthService.normalizePeriod(periodKey);
        const formattedMonth = `${normalizedPeriod.monthName} ${normalizedPeriod.year}`;
        const [employees, existingOverrides, existingPayslips, existingDwRates] = await Promise.all([
            prisma.employee.findMany({
                where: { companyId },
                include: {
                    user: { select: { name: true } },
                    salaryStructure: true,
                },
            }),
            prisma.payrollPeriodOverride.findMany({
                where: { companyId, periodKey },
            }),
            prisma.payslip.findMany({
                where: {
                    companyId,
                    year: normalizedPeriod.year,
                    OR: [{ periodKey }, { month: formattedMonth }, { month: normalizedPeriod.monthName }],
                },
            }),
            prisma.dailyWageRate.findMany({
                where: { companyId, periodKey },
            }),
        ]);
        const empByNormCode = new Map();
        for (const emp of employees) {
            const k = normalizeEmployeeCode(emp.employeeCode);
            if (!empByNormCode.has(k))
                empByNormCode.set(k, []);
            empByNormCode.get(k).push(emp);
        }
        const overrideByEmp = new Map(existingOverrides.map((o) => [o.employeeId, o]));
        const payslipByEmp = new Map(existingPayslips.map((p) => [p.employeeId, p]));
        const dwRateByEmp = new Map(existingDwRates.map((r) => [r.employeeId, r]));
        const previewRows = [];
        let matchedCount = 0;
        let missingEmployees = 0;
        let duplicateMappings = 0;
        let paidDaysMismatches = 0;
        let rateMismatches = 0;
        let deductionMismatches = 0;
        let netPayMismatches = 0;
        let totalSpineNetPay = 0;
        let totalHrmsNetPay = 0;
        for (const rec of parsedRows) {
            const norm = normalizeEmployeeCode(rec.sourceCode);
            let matches = empByNormCode.get(norm) || [];
            let isAlias = false;
            if (matches.length === 0 && VERIFIED_CODE_ALIASES[norm]) {
                const aliasNorm = VERIFIED_CODE_ALIASES[norm];
                matches = empByNormCode.get(aliasNorm) || [];
                if (matches.length > 0)
                    isAlias = true;
            }
            totalSpineNetPay += rec.netSalary;
            if (matches.length === 0) {
                missingEmployees++;
                netPayMismatches++;
                previewRows.push({
                    sourceType: rec.sourceType,
                    sourceSheet: rec.sourceSheet,
                    sourceCode: rec.sourceCode,
                    employeeName: rec.employeeName,
                    payType: rec.payType,
                    mappingStatus: 'missing_employee',
                    employeeId: null,
                    employeeCode: null,
                    dbEmployeeName: null,
                    dbPayType: null,
                    spinePaidDays: rec.paidDays,
                    hrmsPaidDays: null,
                    spineRate: rec.payType === 'daily_wage' ? (rec.dailyWageRate || 0) : (rec.monthlyCtc || 0),
                    hrmsRate: null,
                    spineGross: rec.grossSalary,
                    hrmsGross: null,
                    spineDeductions: rec.totalDeductions,
                    hrmsDeductions: null,
                    spineNetPay: rec.netSalary,
                    hrmsNetPay: null,
                    netDiff: -rec.netSalary,
                    mismatches: ['MISSING_EMPLOYEE'],
                    parsedRecord: rec,
                });
                continue;
            }
            if (matches.length > 1) {
                duplicateMappings++;
                previewRows.push({
                    sourceType: rec.sourceType,
                    sourceSheet: rec.sourceSheet,
                    sourceCode: rec.sourceCode,
                    employeeName: rec.employeeName,
                    payType: rec.payType,
                    mappingStatus: 'duplicate_mapping',
                    employeeId: null,
                    employeeCode: matches.map((m) => m.employeeCode).join(', '),
                    dbEmployeeName: matches.map((m) => m.user?.name || m.employeeCode).join(', '),
                    dbPayType: null,
                    spinePaidDays: rec.paidDays,
                    hrmsPaidDays: null,
                    spineRate: rec.payType === 'daily_wage' ? (rec.dailyWageRate || 0) : (rec.monthlyCtc || 0),
                    hrmsRate: null,
                    spineGross: rec.grossSalary,
                    hrmsGross: null,
                    spineDeductions: rec.totalDeductions,
                    hrmsDeductions: null,
                    spineNetPay: rec.netSalary,
                    hrmsNetPay: null,
                    netDiff: -rec.netSalary,
                    mismatches: ['DUPLICATE_EMPLOYEE_CODE'],
                    parsedRecord: rec,
                });
                continue;
            }
            matchedCount++;
            const emp = matches[0];
            const ov = overrideByEmp.get(emp.id);
            const ps = payslipByEmp.get(emp.id);
            const dw = dwRateByEmp.get(emp.id);
            const hrmsPaidDays = ov ? ov.paidDays : (ps?.paidDays ?? (ps ? ps.workingDays - ps.unpaidDays : null));
            const hrmsRate = rec.payType === 'daily_wage'
                ? (ov?.dailyWageRate ?? ps?.dailyWageRate ?? dw?.ratePerDay ?? null)
                : (ov?.monthlyCtc ?? ps?.monthlyCtc ?? emp.salaryStructure?.grossSalary ?? null);
            const hrmsGross = ov ? ov.grossSalary : (ps?.grossSalary ?? null);
            const hrmsDeductions = ov ? ov.totalDeductions : (ps?.totalDeductions ?? null);
            const hrmsNetPay = ov ? ov.netSalary : (ps?.netSalary ?? null);
            if (hrmsNetPay !== null)
                totalHrmsNetPay += hrmsNetPay;
            const mismatches = [];
            const spineRate = rec.payType === 'daily_wage' ? (rec.dailyWageRate || 0) : (rec.monthlyCtc || 0);
            if (hrmsPaidDays === null || Math.abs(hrmsPaidDays - rec.paidDays) > 0.01) {
                mismatches.push('PAID_DAYS');
                paidDaysMismatches++;
            }
            if (hrmsRate === null || Math.abs(hrmsRate - spineRate) > 0.01) {
                mismatches.push('RATE');
                rateMismatches++;
            }
            if (hrmsDeductions === null || Math.abs(hrmsDeductions - rec.totalDeductions) > 0.01) {
                mismatches.push('DEDUCTIONS');
                deductionMismatches++;
            }
            const netDiff = hrmsNetPay === null ? -rec.netSalary : Math.round((hrmsNetPay - rec.netSalary) * 100) / 100;
            if (hrmsNetPay === null || Math.abs(netDiff) > 0.01) {
                mismatches.push('NET_PAY');
                netPayMismatches++;
            }
            previewRows.push({
                sourceType: rec.sourceType,
                sourceSheet: rec.sourceSheet,
                sourceCode: rec.sourceCode,
                employeeName: rec.employeeName,
                payType: rec.payType,
                mappingStatus: isAlias ? 'alias_mapped' : 'matched',
                employeeId: emp.id,
                employeeCode: emp.employeeCode,
                dbEmployeeName: emp.user?.name || emp.employeeCode,
                dbPayType: emp.payType,
                spinePaidDays: rec.paidDays,
                hrmsPaidDays,
                spineRate,
                hrmsRate,
                spineGross: rec.grossSalary,
                hrmsGross,
                spineDeductions: rec.totalDeductions,
                hrmsDeductions,
                spineNetPay: rec.netSalary,
                hrmsNetPay,
                netDiff,
                mismatches,
                parsedRecord: rec,
            });
        }
        return {
            periodKey,
            summary: {
                totalRecords: parsedRows.length,
                totalStaff: parsedRows.filter((r) => r.sourceType === 'staff_spine').length,
                totalWorkers: parsedRows.filter((r) => r.sourceType === 'worker_spine').length,
                matchedCount,
                missingEmployees,
                duplicateMappings,
                paidDaysMismatches,
                rateMismatches,
                deductionMismatches,
                netPayMismatches,
                totalSpineNetPay: Math.round(totalSpineNetPay * 100) / 100,
                totalHrmsNetPay: Math.round(totalHrmsNetPay * 100) / 100,
                totalDifference: Math.round((totalHrmsNetPay - totalSpineNetPay) * 100) / 100,
            },
            rows: previewRows,
        };
    }
    static async applyReconciliation(companyId, actorUserId, params) {
        const periodKey = params.periodKey || '2026-11';
        const normalizedPeriod = SalaryStructureMonthService.normalizePeriod(periodKey);
        const formattedMonth = `${normalizedPeriod.monthName} ${normalizedPeriod.year}`;
        const now = new Date();
        const applicable = params.rows.filter((r) => (r.mappingStatus === 'matched' || r.mappingStatus === 'alias_mapped') && r.employeeId);
        const skippedMissing = params.rows.filter((r) => r.mappingStatus === 'missing_employee');
        const skippedDuplicate = params.rows.filter((r) => r.mappingStatus === 'duplicate_mapping');
        let appliedOverrides = 0;
        let updatedPayslips = 0;
        let skippedPaidPayslips = 0;
        await prisma.$transaction(async (tx) => {
            for (const item of applicable) {
                const empId = item.employeeId;
                const rec = item.parsedRecord;
                await tx.payrollPeriodOverride.upsert({
                    where: {
                        companyId_employeeId_periodKey: {
                            companyId,
                            employeeId: empId,
                            periodKey,
                        },
                    },
                    update: {
                        payType: rec.payType,
                        sourceCode: rec.sourceCode,
                        sourceType: rec.sourceType,
                        sourceFilename: params.sourceFilename || null,
                        workingDays: rec.workingDays,
                        paidDays: rec.paidDays,
                        absentDays: rec.absentDays,
                        presentDays: rec.presentDays,
                        paidLeaveDays: rec.paidLeaveDays,
                        unpaidLeaveDays: rec.unpaidLeaveDays,
                        weeklyOffDays: rec.weeklyOffDays,
                        holidayDays: rec.holidayDays,
                        monthlyCtc: rec.monthlyCtc,
                        dailyWageRate: rec.dailyWageRate,
                        grossBasic: rec.grossBasic,
                        grossHra: rec.grossHra,
                        grossOtherAllowance: rec.grossOtherAllowance,
                        basicSalary: rec.basicSalary,
                        hra: rec.hra,
                        otherAllowance: rec.otherAllowance,
                        advanceBonus: rec.advanceBonus,
                        grossSalary: rec.grossSalary,
                        pf: rec.pf,
                        employerPf: rec.employerPf,
                        esic: rec.esic,
                        employerEsic: rec.employerEsic,
                        pt: rec.pt,
                        tds: rec.tds,
                        loanEmi: rec.loanEmi,
                        salaryAdvance: rec.salaryAdvance,
                        gratuity: rec.gratuity,
                        otherDeductions: rec.otherDeductions,
                        totalDeductions: rec.totalDeductions,
                        netSalary: rec.netSalary,
                        isFnf: rec.isFnf,
                        componentSnapshot: rec.rawRow,
                        approvedById: actorUserId,
                        approvedAt: now,
                        importedAt: now,
                    },
                    create: {
                        companyId,
                        employeeId: empId,
                        periodKey,
                        payType: rec.payType,
                        sourceCode: rec.sourceCode,
                        sourceType: rec.sourceType,
                        sourceFilename: params.sourceFilename || null,
                        workingDays: rec.workingDays,
                        paidDays: rec.paidDays,
                        absentDays: rec.absentDays,
                        presentDays: rec.presentDays,
                        paidLeaveDays: rec.paidLeaveDays,
                        unpaidLeaveDays: rec.unpaidLeaveDays,
                        weeklyOffDays: rec.weeklyOffDays,
                        holidayDays: rec.holidayDays,
                        monthlyCtc: rec.monthlyCtc,
                        dailyWageRate: rec.dailyWageRate,
                        grossBasic: rec.grossBasic,
                        grossHra: rec.grossHra,
                        grossOtherAllowance: rec.grossOtherAllowance,
                        basicSalary: rec.basicSalary,
                        hra: rec.hra,
                        otherAllowance: rec.otherAllowance,
                        advanceBonus: rec.advanceBonus,
                        grossSalary: rec.grossSalary,
                        pf: rec.pf,
                        employerPf: rec.employerPf,
                        esic: rec.esic,
                        employerEsic: rec.employerEsic,
                        pt: rec.pt,
                        tds: rec.tds,
                        loanEmi: rec.loanEmi,
                        salaryAdvance: rec.salaryAdvance,
                        gratuity: rec.gratuity,
                        otherDeductions: rec.otherDeductions,
                        totalDeductions: rec.totalDeductions,
                        netSalary: rec.netSalary,
                        isFnf: rec.isFnf,
                        componentSnapshot: rec.rawRow,
                        approvedById: actorUserId,
                        approvedAt: now,
                        importedAt: now,
                    },
                });
                appliedOverrides++;
                // Keep DailyWageRate synced for the target period without changing Employee.payType
                if (rec.payType === 'daily_wage' && rec.dailyWageRate !== null && rec.dailyWageRate > 0) {
                    await tx.dailyWageRate.upsert({
                        where: {
                            employeeId_periodKey: {
                                employeeId: empId,
                                periodKey,
                            },
                        },
                        update: {
                            ratePerDay: rec.dailyWageRate,
                            setById: actorUserId,
                        },
                        create: {
                            companyId,
                            employeeId: empId,
                            periodKey,
                            ratePerDay: rec.dailyWageRate,
                            setById: actorUserId,
                        },
                    });
                }
                // Sync existing non-paid Payslip (or create processed payslip) so Reports & PayrollView match 100%
                const existingSlip = await tx.payslip.findFirst({
                    where: {
                        companyId,
                        employeeId: empId,
                        year: normalizedPeriod.year,
                        OR: [{ periodKey }, { month: formattedMonth }, { month: normalizedPeriod.monthName }],
                    },
                });
                if (existingSlip && existingSlip.status === 'paid') {
                    skippedPaidPayslips++;
                    continue;
                }
                const slipPayload = {
                    companyId,
                    employeeId: empId,
                    month: formattedMonth,
                    year: normalizedPeriod.year,
                    periodKey,
                    payType: rec.payType,
                    dailyWageRate: rec.dailyWageRate,
                    paidDays: rec.paidDays,
                    monthlyCtc: rec.monthlyCtc,
                    grossSalary: rec.grossSalary,
                    basicSalary: rec.basicSalary,
                    hra: rec.hra,
                    conveyance: 0,
                    specialAllowance: rec.otherAllowance,
                    advanceBonus: rec.advanceBonus,
                    overtimePay: 0,
                    diwaliBonusPayout: 0,
                    totalEarnings: rec.grossSalary,
                    pf: rec.pf,
                    employerPf: rec.employerPf,
                    esic: rec.esic,
                    employerEsic: rec.employerEsic,
                    pt: rec.pt,
                    tds: rec.tds,
                    loanEmi: rec.loanEmi,
                    salaryAdvance: rec.salaryAdvance,
                    otherDeductions: rec.otherDeductions,
                    diwaliBonusDeduction: 0,
                    bonusProvision: 0,
                    lopDeduction: 0,
                    gratuity: rec.gratuity,
                    totalDeductions: rec.totalDeductions,
                    netSalary: rec.netSalary,
                    workingDays: Math.round(rec.workingDays),
                    unpaidDays: Math.max(0, Math.round(rec.absentDays + rec.unpaidLeaveDays)),
                    payBreakdown: {
                        source: rec.sourceType,
                        sourceCode: rec.sourceCode,
                        present: rec.presentDays,
                        paidLeave: rec.paidLeaveDays,
                        unpaidLeave: rec.unpaidLeaveDays,
                        weeklyOffs: rec.weeklyOffDays,
                        holidays: rec.holidayDays,
                        absent: rec.absentDays,
                        paidDays: rec.paidDays,
                        isFnf: rec.isFnf,
                    },
                    remarks: `Reconciled from ${rec.sourceType === 'staff_spine' ? 'Staff Salary Spine' : 'Worker Master Spine'} (${rec.paidDays} paid days)`,
                    status: 'processed',
                };
                if (existingSlip) {
                    await tx.payslip.update({ where: { id: existingSlip.id }, data: slipPayload });
                }
                else {
                    await tx.payslip.create({ data: slipPayload });
                }
                updatedPayslips++;
            }
        });
        await AuditService.record({
            companyId,
            actor: { id: actorUserId },
            event: 'PAYROLL_SPINE_RECONCILED',
            category: 'payroll',
            action: 'reconcile',
            targetType: 'payroll_period',
            targetId: periodKey,
            targetName: `Payroll Reconciliation (${periodKey})`,
            summary: `Approved Spine reconciliation for ${periodKey}: ${appliedOverrides} overrides saved, ${updatedPayslips} payslips updated, ${skippedPaidPayslips} paid payslips preserved, ${skippedMissing.length} missing, ${skippedDuplicate.length} duplicates.`,
            result: 'success',
            source: 'ui',
            payload: {
                periodKey,
                appliedOverrides,
                updatedPayslips,
                skippedPaidPayslips,
                missingCodes: skippedMissing.map((m) => m.sourceCode),
                duplicateCodes: skippedDuplicate.map((d) => d.sourceCode),
            },
        });
        return {
            periodKey,
            appliedOverrides,
            updatedPayslips,
            skippedPaidPayslips,
            missingEmployees: skippedMissing,
            duplicateMappings: skippedDuplicate,
        };
    }
}
