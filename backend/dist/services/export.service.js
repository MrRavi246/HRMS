import { prisma } from '../config/prisma.js';
import { AttendanceService } from './attendance.service.js';
import { isEmployedInMonth } from '../utils/employmentWindow.js';
import xlsx from 'xlsx';
import { calculateCtcStructure } from './ctcCalculator.service.js';
import { SalaryStructureMonthService } from './salaryStructureMonth.service.js';
function escapeCsvField(val) {
    if (val === null || val === undefined)
        return '';
    const str = String(val).trim();
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}
function toCsv(headers, rows) {
    const headerLine = headers.map(escapeCsvField).join(',');
    const rowLines = rows.map((row) => row.map(escapeCsvField).join(','));
    return [headerLine, ...rowLines].join('\r\n');
}
export class ExportService {
    /**
     * Export all employees master data as RFC-4180 compliant CSV
     */
    static async exportEmployeesCsv(companyId) {
        const employees = await prisma.employee.findMany({
            where: { companyId },
            include: {
                user: {
                    include: { role: true },
                },
                departmentRel: true,
                designationRel: true,
                branchRel: true,
                salaryStructure: true,
            },
            orderBy: { employeeCode: 'asc' },
        });
        const headers = [
            'Sr. No.',
            'Employee Code',
            'Full Name',
            'Email',
            'Phone',
            'System Role',
            'Department',
            'Designation',
            'Branch',
            'Status',
            'Joining Date',
            'Shift',
            'Bank Name',
            'Bank Account Number',
            'IFSC Code',
            'PF Applicable',
            'ESIC Applicable',
            'PT Applicable',
        ];
        const rows = employees.map((emp, idx) => [
            idx + 1,
            emp.employeeCode,
            emp.user.name,
            emp.user.email,
            emp.user.phone || emp.phone || '',
            emp.user.role?.name || 'employee',
            emp.departmentRel?.name || emp.department || '',
            emp.designationRel?.title || emp.designation || '',
            emp.branchRel?.name || emp.branch || '',
            emp.status,
            emp.joiningDate ? emp.joiningDate.toISOString().split('T')[0] : '',
            emp.shift,
            emp.salaryStructure?.bankName || 'HDFC Bank',
            emp.salaryStructure?.accountNumber || '••••••••' + emp.employeeCode.slice(-4),
            emp.salaryStructure?.ifscCode || 'HDFC0001234',
            emp.salaryStructure?.pfApplicable ? 'YES' : 'NO',
            emp.salaryStructure?.esicApplicable ? 'YES' : 'NO',
            emp.salaryStructure?.ptApplicable ? 'YES' : 'NO',
        ]);
        return toCsv(headers, rows);
    }
    /**
     * Export monthly payroll register as CSV
     */
    static async exportPayrollRegisterCsv(companyId, month, year) {
        const cleanMonth = month.trim();
        const monthBase = cleanMonth.split(' ')[0];
        const payslips = await prisma.payslip.findMany({
            where: {
                companyId,
                year,
                OR: [
                    { month: cleanMonth },
                    { month: { contains: monthBase } },
                ],
            },
            include: {
                employee: {
                    include: {
                        user: true,
                        departmentRel: true,
                        designationRel: true,
                        lifecycleEvents: true,
                    },
                },
            },
            orderBy: { employee: { employeeCode: 'asc' } },
        });
        const validPayslips = payslips.filter((p) => isEmployedInMonth(p.employee, p.month, p.year));
        const headers = [
            'Sr. No.',
            'Employee Code',
            'Employee Name',
            'Department',
            'Designation',
            'Month',
            'Year',
            'Basic Salary',
            'HRA',
            'Advance Bonus',
            'Conveyance',
            'Special Allowance',
            'Gross Salary',
            'PF (Employee)',
            'Employer PF (ER Cut)',
            'ESIC (Employee)',
            'Employer ESIC (ER Cut)',
            'Professional Tax',
            'TDS',
            'Loan EMI Recovery',
            'Diwali Bonus Savings',
            'Loss of Pay (LOP)',
            'Total Deductions',
            'Net Payable Salary',
            'Payment Status',
            'Disbursement Date',
        ];
        if (validPayslips.length > 0) {
            const rows = validPayslips.map((p, idx) => [
                idx + 1,
                p.employee.employeeCode,
                p.employee.user.name,
                p.employee.departmentRel?.name || p.employee.department,
                p.employee.designationRel?.title || p.employee.designation,
                p.month,
                p.year,
                p.basicSalary,
                p.hra,
                p.advanceBonus || 0,
                p.conveyance,
                p.specialAllowance,
                p.grossSalary,
                p.pf,
                p.employerPf || 0,
                p.esic,
                p.employerEsic || 0,
                p.pt,
                p.tds,
                p.loanEmi,
                p.diwaliBonusDeduction,
                p.lopDeduction,
                p.totalDeductions,
                p.netSalary,
                p.status,
                p.paidOn || 'Unpaid',
            ]);
            return toCsv(headers, rows);
        }
        // Fallback: Generate prospective salary register from active employee salary structures
        const employees = await prisma.employee.findMany({
            where: {
                companyId,
                OR: [{ status: { in: ['active', 'probation', 'on_leave'] } }, { status: { in: ['resigned', 'terminated'] } }],
            },
            include: {
                user: true,
                departmentRel: true,
                designationRel: true,
                salaryStructure: true,
                lifecycleEvents: true,
            },
            orderBy: { employeeCode: 'asc' },
        });
        const eligibleEmployees = employees.filter((emp) => isEmployedInMonth(emp, monthBase, year));
        const fallbackRows = eligibleEmployees.map((emp, idx) => {
            const s = emp.salaryStructure;
            const gross = s?.grossSalary || 45000;
            const basic = s?.basicSalary || Math.round(gross * 0.6);
            const hra = s?.hra || Math.round(gross * 0.25);
            const conveyance = s?.conveyance || 0;
            const special = s?.specialAllowance || Math.max(0, gross - (basic + hra + conveyance));
            let pf = 0;
            if (s?.pfApplicable) {
                if (s?.pfType === 'amount') {
                    pf = Math.round(s.pfValue || 0);
                }
                else if (basic >= 25000) {
                    pf = 3000;
                }
                else {
                    pf = Math.round(basic * ((s?.pfValue || 12) / 100));
                }
            }
            let employerPf = 0;
            if (s?.employerPfApplicable) {
                if (s?.employerPfType === 'amount') {
                    employerPf = Math.round(s.employerPfValue || 0);
                }
                else if (basic >= 25000) {
                    employerPf = 3250;
                }
                else {
                    employerPf = Math.round(basic * ((s?.employerPfValue || 13) / 100));
                }
            }
            const advanceBonus = s?.advanceBonusApplicable ? (s?.advanceBonusAmount || 0) : 0;
            let esic = 0;
            const isEsicApp = s?.esicApplicable !== undefined && s?.esicApplicable !== null
                ? Boolean(s.esicApplicable)
                : gross <= 21000;
            if (isEsicApp) {
                if (s?.esicType === 'amount') {
                    esic = Math.round(s.esicValue || 0);
                }
                else {
                    esic = Math.round(basic * ((s?.esicValue !== undefined && s?.esicValue !== null ? s.esicValue : 0.75) / 100));
                }
            }
            let employerEsic = 0;
            if (s?.employerEsicApplicable) {
                if (s?.employerEsicType === 'amount') {
                    employerEsic = Math.round(s.employerEsicValue || 0);
                }
                else {
                    employerEsic = Math.round(basic * ((s?.employerEsicValue !== undefined && s?.employerEsicValue !== null ? s.employerEsicValue : 3.25) / 100));
                }
            }
            const pt = 200;
            const tds = s?.tdsMonthly || 0;
            const diwali = s?.diwaliBonusMonthlyDeduction !== undefined && s?.diwaliBonusMonthlyDeduction !== null ? s.diwaliBonusMonthlyDeduction : Math.round(basic * 0.0833);
            const totalDed = pf + esic + employerEsic + pt + tds + diwali;
            const net = Math.max(0, gross - totalDed);
            return [
                idx + 1,
                emp.employeeCode,
                emp.user.name,
                emp.departmentRel?.name || emp.department || '',
                emp.designationRel?.title || emp.designation || '',
                `${monthBase} ${year}`,
                year,
                basic,
                hra,
                advanceBonus,
                conveyance,
                special,
                gross,
                pf,
                employerPf,
                esic,
                employerEsic,
                pt,
                tds,
                0,
                diwali,
                0,
                totalDed,
                net,
                'calculated',
                'Pending Generation',
            ];
        });
        return toCsv(headers, fallbackRows);
    }
    /**
     * Export bank-ready NEFT / RTGS Salary Batch file
     * Standard Indian Corporate Banking format
     */
    static async exportNeftBatch(companyId, month, year) {
        const cleanMonth = month.trim();
        const monthBase = cleanMonth.split(' ')[0];
        const payslips = await prisma.payslip.findMany({
            where: {
                companyId,
                year,
                OR: [
                    { month: cleanMonth },
                    { month: { contains: monthBase } },
                ],
            },
            include: {
                employee: {
                    include: {
                        user: true,
                        salaryStructure: true,
                        lifecycleEvents: true,
                    },
                },
            },
            orderBy: { employee: { employeeCode: 'asc' } },
        });
        const validPayslips = payslips.filter((p) => isEmployedInMonth(p.employee, p.month, p.year));
        const headers = [
            'Transaction Ref',
            'Beneficiary Name',
            'Beneficiary Account Number',
            'Beneficiary IFSC',
            'Amount (INR)',
            'Narration',
            'Employee Code',
            'Bank Name',
        ];
        if (validPayslips.length > 0) {
            const rows = validPayslips.map((p, idx) => {
                const txRef = `CMK-NEFT-${year}${monthBase.substring(0, 3).toUpperCase()}-${String(idx + 1).padStart(4, '0')}`;
                const narration = `SAL-${monthBase.substring(0, 3).toUpperCase()}${year}-${p.employee.employeeCode}`;
                const bankAcc = p.employee.salaryStructure?.accountNumber || `50100${p.employee.employeeCode.replace(/\\D/g, '')}89`;
                const ifsc = p.employee.salaryStructure?.ifscCode || 'HDFC0001234';
                const bankName = p.employee.salaryStructure?.bankName || 'HDFC Bank';
                return [
                    txRef,
                    p.employee.user.name,
                    bankAcc,
                    ifsc,
                    p.netSalary.toFixed(2),
                    narration,
                    p.employee.employeeCode,
                    bankName,
                ];
            });
            return toCsv(headers, rows);
        }
        // Fallback: Generate NEFT batch for active employees based on salary structure
        const employees = await prisma.employee.findMany({
            where: {
                companyId,
                OR: [{ status: { in: ['active', 'probation', 'on_leave'] } }, { status: { in: ['resigned', 'terminated'] } }],
            },
            include: {
                user: true,
                salaryStructure: true,
                lifecycleEvents: true,
            },
            orderBy: { employeeCode: 'asc' },
        });
        const eligibleEmployees = employees.filter((emp) => isEmployedInMonth(emp, monthBase, year));
        const fallbackRows = eligibleEmployees.map((emp, idx) => {
            const s = emp.salaryStructure;
            const gross = s?.grossSalary || 45000;
            const basic = s?.basicSalary || Math.round(gross * 0.6);
            const hra = s?.hra || Math.round(gross * 0.25);
            const conveyance = s?.conveyance || 0;
            let pf = 0;
            if (s?.pfApplicable) {
                if (s?.pfType === 'amount') {
                    pf = Math.round(s.pfValue || 0);
                }
                else if (basic >= 25000) {
                    pf = 3000;
                }
                else {
                    pf = Math.round(basic * ((s?.pfValue || 12) / 100));
                }
            }
            let employerPf = 0;
            if (s?.employerPfApplicable) {
                if (s?.employerPfType === 'amount') {
                    employerPf = Math.round(s.employerPfValue || 0);
                }
                else if (basic >= 25000) {
                    employerPf = 3250;
                }
                else {
                    employerPf = Math.round(basic * ((s?.employerPfValue || 13) / 100));
                }
            }
            const isEsicApp = s?.esicApplicable !== undefined && s?.esicApplicable !== null
                ? Boolean(s.esicApplicable)
                : gross <= 21000;
            const esic = isEsicApp ? Math.round(basic * 0.0075) : 0;
            const pt = 200;
            const tds = s?.tdsMonthly || 0;
            const diwali = Math.round(basic * 0.0833);
            const net = Math.max(0, gross - (pf + esic + pt + tds + diwali));
            const txRef = `CMK-NEFT-${year}${monthBase.substring(0, 3).toUpperCase()}-${String(idx + 1).padStart(4, '0')}`;
            const narration = `SAL-${monthBase.substring(0, 3).toUpperCase()}${year}-${emp.employeeCode}`;
            const bankAcc = s?.accountNumber || `50100${emp.employeeCode.replace(/\\D/g, '')}89`;
            const ifsc = s?.ifscCode || 'HDFC0001234';
            const bankName = s?.bankName || 'HDFC Bank';
            return [
                txRef,
                emp.user.name,
                bankAcc,
                ifsc,
                net.toFixed(2),
                narration,
                emp.employeeCode,
                bankName,
            ];
        });
        return toCsv(headers, fallbackRows);
    }
    /**
     * Export monthly attendance summary register as CSV
     */
    static async exportAttendanceRegisterCsv(companyId, month, year) {
        const summary = await AttendanceService.getMonthlySummary(companyId, { month, year });
        const dayHeaders = summary.calendarDays.map((c) => `Day ${c.day} (${c.dayOfWeek})`);
        const headers = [
            'Sr. No.',
            'Employee Code',
            'Employee Name',
            'Department',
            'Designation',
            'Branch',
            'Shift',
            'Month & Year',
            'Days Present',
            'Late Marks',
            'Half Days',
            'Approved Leave Days',
            'Leave Details',
            'Days Absent',
            'Weekly Offs',
            'Holidays',
            'Total Working Hours',
            'Payable Days',
            'Attendance Rate %',
            ...dayHeaders,
        ];
        const rows = summary.employees.map((emp, idx) => {
            const leaveSummaryStr = emp.leavesTaken && emp.leavesTaken.length > 0
                ? emp.leavesTaken.map((l) => `${l.type} (${l.days}d: ${l.startDate} to ${l.endDate})`).join('; ')
                : 'None';
            const dayCells = summary.calendarDays.map((c) => {
                const dStat = emp.dailyStatus[c.day];
                if (!dStat || dStat.status === 'not_employed')
                    return '-';
                if (dStat.status === 'present')
                    return `PRESENT (${dStat.punchIn}-${dStat.punchOut})`;
                if (dStat.status === 'late')
                    return `LATE (${dStat.punchIn}-${dStat.punchOut})`;
                if (dStat.status === 'on_leave')
                    return `LEAVE: ${dStat.leaveType || 'Approved'}`;
                if (dStat.status === 'half_day')
                    return `HALF-DAY (${dStat.punchIn}-${dStat.punchOut})`;
                if (dStat.status === 'holiday')
                    return `HOLIDAY (${dStat.holidayName || 'Holiday'})`;
                if (dStat.status === 'weekly_off')
                    return 'WEEKLY OFF';
                return 'ABSENT';
            });
            return [
                idx + 1,
                emp.employeeCode,
                emp.name,
                emp.department,
                emp.designation,
                emp.branch,
                emp.shift,
                `${summary.month} ${summary.year}`,
                emp.stats.present,
                emp.stats.late,
                emp.stats.halfDay,
                emp.stats.leave,
                leaveSummaryStr,
                emp.stats.absent,
                emp.stats.weeklyOff,
                emp.stats.holiday || 0,
                emp.stats.workingHours,
                emp.stats.payableDays,
                `${emp.stats.attendanceRate}%`,
                ...dayCells,
            ];
        });
        return toCsv(headers, rows);
    }
    /**
     * Generates CTC Salary Structure Excel workbook matching reference layout
     */
    static async exportCtcStructureExcel(companyId, params) {
        let name = params.employeeName || 'Test Employee';
        let computed;
        const grossOrCtc = params.grossSalary || params.monthlyCtc;
        if (grossOrCtc && grossOrCtc > 0) {
            let struct = null;
            if (params.employeeId) {
                const emp = await prisma.employee.findUnique({
                    where: { id: params.employeeId },
                    include: { user: { select: { name: true } }, salaryStructure: true },
                });
                if (emp?.user?.name)
                    name = emp.user.name;
                struct = emp?.salaryStructure;
            }
            computed = calculateCtcStructure({
                monthlyCtc: grossOrCtc,
                basicDa: params.basicDa,
                bonusAnnual: params.bonusAnnual,
                esicApplicable: struct?.esicApplicable,
                esicType: struct?.esicType,
                esicValue: struct?.esicValue,
                employerEsicApplicable: struct?.employerEsicApplicable,
                employerEsicType: struct?.employerEsicType,
                employerEsicValue: struct?.employerEsicValue,
                advanceBonusApplicable: struct?.advanceBonusApplicable,
                advanceBonusAmount: struct?.advanceBonusAmount,
            });
        }
        else if (params.employeeId) {
            const emp = await prisma.employee.findUnique({
                where: { id: params.employeeId },
                include: { user: { select: { name: true } } },
            });
            if (emp?.user?.name)
                name = emp.user.name;
            const periodKey = params.period || SalaryStructureMonthService.normalizePeriod(new Date().getMonth(), new Date().getFullYear()).periodKey;
            computed = await SalaryStructureMonthService.getStructureForMonth(companyId, params.employeeId, periodKey);
        }
        else {
            throw new Error('Either monthlyCtc or employeeId is required to export CTC structure');
        }
        const employeeEsic = computed.employeeEsic || 0;
        const employerEsic = computed.employerEsic || 0;
        const esicTotal = computed.bifurcation?.esicTotal ?? (employeeEsic + employerEsic);
        const deductionRows = [
            ['PF', computed.pfEmployee],
            ['PT', computed.pt],
        ];
        if (employeeEsic > 0) {
            deductionRows.push(['ESIC (Employee)', employeeEsic]);
        }
        if (employerEsic > 0) {
            deductionRows.push(['ESIC (Employer Cut)', employerEsic]);
        }
        const employerRows = [
            ['PF Employer', computed.pfEmployer],
        ];
        if (employerEsic > 0) {
            employerRows.push(['ESIC Employer', employerEsic]);
        }
        employerRows.push(['Bonus (Annually)', computed.bonusAnnual]);
        const bifurcationRows = [
            ['Net Salary', computed.bifurcation?.netSalary ?? computed.netSalary],
            ['PF (Employee + Employer)', computed.bifurcation?.pfTotal ?? (computed.pfEmployee + computed.pfEmployer)],
            ['PT', computed.bifurcation?.pt ?? computed.pt],
        ];
        if (esicTotal > 0) {
            bifurcationRows.push(['ESIC (Employee + Employer)', esicTotal]);
        }
        bifurcationRows.push(['Bonus (Annual)', computed.bifurcation?.bonusAnnual ?? computed.bonusAnnual], ['Total CTC', computed.bifurcation?.monthlyCtc ?? computed.monthlyCtc]);
        const data = [
            ['CMK Electro Power Pvt. Ltd'],
            ['CTC Salary Structure'],
            [],
            ['Name of Employee', name],
            ['CTC (Monthly)', computed.monthlyCtc],
            [],
            ['Particulars', 'Amount'],
            ['Basic + DA', computed.basicDa],
            ['HRA', computed.hra],
            ...(computed.advanceBonus > 0 ? [['Advance Bonus', computed.advanceBonus]] : []),
            ['Total Gross', computed.grossSalary],
            ...deductionRows,
            ['Total Deduction', computed.totalDeductions],
            ['Net Salary', computed.netSalary],
            ...employerRows,
            ['Total Employer Contribution', computed.employerContribution],
            ['CTC (Monthly)', computed.monthlyCtc],
            ['CTC (Yearly)', computed.yearlyCtc],
            [],
            ['Salary Bifurcation', 'Amount'],
            ...bifurcationRows,
        ];
        const ws = xlsx.utils.aoa_to_sheet(data);
        ws['!cols'] = [{ wch: 32 }, { wch: 18 }];
        const wb = xlsx.utils.book_new();
        xlsx.utils.book_append_sheet(wb, ws, 'CTC Structure');
        const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
        const safeName = name.replace(/[^a-zA-Z0-9_-]/g, '_');
        const fileName = `CTC_Structure_${safeName}.xlsx`;
        return { buffer, fileName };
    }
}
