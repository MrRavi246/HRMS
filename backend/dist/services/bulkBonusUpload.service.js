import crypto from 'crypto';
import xlsx from 'xlsx';
import { prisma } from '../config/prisma.js';
// In-memory token store with 2-hour TTL
const bonusScanSessionCache = new Map();
// Clean expired tokens periodically
setInterval(() => {
    const now = Date.now();
    for (const [token, data] of bonusScanSessionCache.entries()) {
        if (data.expiresAt < now) {
            bonusScanSessionCache.delete(token);
        }
    }
}, 10 * 60 * 1000);
export class BulkBonusUploadService {
    /**
     * Helper to normalize string for fuzzy matching
     */
    static normalizeName(str) {
        return str
            .toLowerCase()
            .replace(/\(hold\)/gi, '')
            .replace(/\(left\)/gi, '')
            .replace(/\(resigned\)/gi, '')
            .replace(/[^a-z0-9]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }
    /**
     * Format Excel serial date or month name to display string e.g. "Nov 2025"
     */
    static formatMonthColumn(cell) {
        if (typeof cell === 'number' && cell > 30000 && cell < 70000) {
            const p = xlsx.SSF.parse_date_code(cell);
            if (p) {
                const monthNames = [
                    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
                ];
                return `${monthNames[p.m - 1]} ${p.y}`;
            }
        }
        const str = String(cell || '').trim();
        return str;
    }
    /**
     * Scan and reconcile uploaded Bonus Excel file against Employee & Salary records
     */
    static async scan(companyId, fileBuffer, fileName, year = 2026, uploadedById) {
        const workbook = xlsx.read(fileBuffer, { type: 'buffer', cellDates: false });
        if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
            throw new Error('The uploaded Excel file does not contain any readable worksheets.');
        }
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rawRows = xlsx.utils.sheet_to_json(worksheet, {
            header: 1,
            defval: null,
            blankrows: false,
        });
        if (rawRows.length < 3) {
            throw new Error('The uploaded bonus spreadsheet does not contain sufficient data rows.');
        }
        // 1. Locate header row containing "NAME" or "SR. NO."
        let headerRowIdx = -1;
        for (let i = 0; i < Math.min(10, rawRows.length); i++) {
            const row = rawRows[i];
            if (row &&
                row.some((c) => String(c || '').toLowerCase().includes('name') || String(c || '').toLowerCase().includes('employee'))) {
                headerRowIdx = i;
                break;
            }
        }
        if (headerRowIdx === -1) {
            throw new Error('Could not find header row with "NAME" column in spreadsheet. Please verify file matches the standard format.');
        }
        const headerRow = rawRows[headerRowIdx];
        let nameColIdx = -1;
        let srColIdx = -1;
        let totalColIdx = -1;
        headerRow.forEach((cell, idx) => {
            const str = String(cell || '').trim().toLowerCase();
            if (str.includes('name') && nameColIdx === -1)
                nameColIdx = idx;
            if ((str.includes('sr') || str.includes('no')) && srColIdx === -1 && idx < nameColIdx)
                srColIdx = idx;
            if (str === 'total' || str.includes('total'))
                totalColIdx = idx;
        });
        if (nameColIdx === -1) {
            nameColIdx = 1; // Default fallback to column B
        }
        // Detect month columns between nameColIdx + 1 and end of header
        const monthCols = [];
        headerRow.forEach((cell, idx) => {
            if (idx > nameColIdx && idx !== totalColIdx) {
                const rawStr = String(cell || '').trim();
                if (rawStr && rawStr.toLowerCase() !== 'total') {
                    const label = BulkBonusUploadService.formatMonthColumn(cell);
                    monthCols.push({ index: idx, label, key: label });
                }
            }
        });
        // 2. Query all active employees and existing bonus records for company
        const employees = await prisma.employee.findMany({
            where: { companyId, status: { in: ['active', 'probation', 'on_leave'] } },
            include: {
                user: { select: { id: true, name: true, email: true } },
                salaryStructure: true,
                bonusRecords: {
                    where: { year },
                },
            },
        });
        // Map employees for fast lookup
        const empByCode = new Map();
        const empByName = new Map();
        employees.forEach((emp) => {
            if (emp.employeeCode) {
                empByCode.set(emp.employeeCode.toLowerCase().trim(), emp);
            }
            const normName = BulkBonusUploadService.normalizeName(emp.user.name);
            empByName.set(normName, emp);
        });
        const matched = [];
        const notInSystem = [];
        const issues = [];
        const matchedEmpIds = new Set();
        let totalFileBonus = 0;
        let totalExistingBonus = 0;
        // 3. Process data rows
        for (let r = headerRowIdx + 1; r < rawRows.length; r++) {
            const row = rawRows[r];
            if (!row || row.length === 0)
                continue;
            const rawNameCell = row[nameColIdx];
            if (!rawNameCell)
                continue;
            const nameStr = String(rawNameCell).trim();
            if (!nameStr)
                continue;
            // Ignore summary footer row "TOTAL"
            if (nameStr.toLowerCase() === 'total' || nameStr.toLowerCase().startsWith('total ')) {
                continue;
            }
            const srNo = srColIdx !== -1 && row[srColIdx] ? Number(row[srColIdx]) : r - headerRowIdx;
            // Calculate monthly amounts
            const monthlyBreakdown = [];
            const monthlyAmountsMap = {};
            let rowCalculatedTotal = 0;
            monthCols.forEach((m) => {
                const val = Number(row[m.index]) || 0;
                monthlyAmountsMap[m.label] = val;
                rowCalculatedTotal += val;
            });
            const fileExplicitTotal = totalColIdx !== -1 && row[totalColIdx] !== undefined && row[totalColIdx] !== null
                ? Number(row[totalColIdx])
                : rowCalculatedTotal;
            const effectiveNewTotal = isNaN(fileExplicitTotal) || fileExplicitTotal === 0
                ? rowCalculatedTotal
                : fileExplicitTotal;
            totalFileBonus += effectiveNewTotal;
            // Match against DB employees
            const normInputName = BulkBonusUploadService.normalizeName(nameStr);
            let matchedEmp = empByName.get(normInputName);
            // Try code match or partial name match if direct match fails
            if (!matchedEmp) {
                // Check if name string contains employee code
                for (const [code, emp] of empByCode.entries()) {
                    if (nameStr.toLowerCase().includes(code)) {
                        matchedEmp = emp;
                        break;
                    }
                }
            }
            if (!matchedEmp) {
                // Fuzzy token matching
                const inputTokens = normInputName.split(' ').filter((t) => t.length > 2);
                for (const [dbNorm, emp] of empByName.entries()) {
                    const dbTokens = dbNorm.split(' ').filter((t) => t.length > 2);
                    const common = inputTokens.filter((t) => dbTokens.includes(t));
                    if (common.length >= Math.min(2, inputTokens.length) && common.length > 0) {
                        matchedEmp = emp;
                        break;
                    }
                }
            }
            if (matchedEmp) {
                matchedEmpIds.add(matchedEmp.id);
                const existingBonus = matchedEmp.bonusRecords[0];
                const existingMonthlyDeduction = matchedEmp.salaryStructure?.diwaliBonusMonthlyDeduction || 0;
                const oldTotal = existingBonus
                    ? existingBonus.totalAmount
                    : existingMonthlyDeduction > 0
                        ? existingMonthlyDeduction * 12
                        : 0;
                totalExistingBonus += oldTotal;
                const diff = effectiveNewTotal - oldTotal;
                let rowStatus = 'unchanged';
                if (oldTotal === 0 && effectiveNewTotal > 0) {
                    rowStatus = 'new';
                }
                else if (Math.abs(diff) > 0.01) {
                    rowStatus = 'modified';
                }
                // Build monthly breakdown with diffs
                const existingMonthlyMap = existingBonus && typeof existingBonus.monthlyAmounts === 'object'
                    ? existingBonus.monthlyAmounts
                    : {};
                monthCols.forEach((m) => {
                    const newVal = monthlyAmountsMap[m.label] || 0;
                    const oldVal = existingMonthlyMap[m.label] !== undefined
                        ? Number(existingMonthlyMap[m.label])
                        : existingMonthlyDeduction;
                    monthlyBreakdown.push({
                        month: m.label,
                        oldAmount: oldVal,
                        newAmount: newVal,
                        diff: newVal - oldVal,
                    });
                });
                const warnings = [];
                if (Math.abs(rowCalculatedTotal - fileExplicitTotal) > 1 && fileExplicitTotal > 0) {
                    warnings.push(`Sum of 12 months (₹${rowCalculatedTotal.toLocaleString('en-IN')}) differs from Total column (₹${fileExplicitTotal.toLocaleString('en-IN')}). Using ₹${effectiveNewTotal.toLocaleString('en-IN')}.`);
                }
                matched.push({
                    rowNumber: r + 1,
                    srNo,
                    fileEmployeeName: nameStr,
                    matchedEmployeeId: matchedEmp.id,
                    matchedEmployeeName: matchedEmp.user.name,
                    matchedEmployeeCode: matchedEmp.employeeCode,
                    department: matchedEmp.department,
                    designation: matchedEmp.designation,
                    branch: matchedEmp.branch || 'Head Office',
                    status: rowStatus,
                    oldTotal,
                    newTotal: effectiveNewTotal,
                    difference: diff,
                    monthlyBreakdown,
                    monthlyAmountsMap,
                    warnings,
                });
            }
            else {
                notInSystem.push({
                    rowNumber: r + 1,
                    name: nameStr,
                    srNo,
                    total: effectiveNewTotal,
                    reason: 'Employee name was not found in active workforce roster',
                });
                issues.push({
                    rowNumber: r + 1,
                    name: nameStr,
                    type: 'warning',
                    message: `Employee "${nameStr}" in row ${r + 1} could not be matched with any employee profile in the database.`,
                });
            }
        }
        // 4. Identify missing active employees
        const missingFrom = [];
        employees.forEach((emp) => {
            if (!matchedEmpIds.has(emp.id)) {
                const sal = emp.salaryStructure;
                const bonusRec = emp.bonusRecords[0];
                const annualBonus = bonusRec ? bonusRec.totalAmount : (sal?.diwaliBonusMonthlyDeduction || 0) * 12;
                missingFrom.push({
                    employeeId: emp.id,
                    employeeCode: emp.employeeCode,
                    name: emp.user.name,
                    department: emp.department,
                    designation: emp.designation,
                    branch: emp.branch || 'Head Office',
                    currentAnnualBonus: annualBonus,
                    currentMonthlyDeduction: sal?.diwaliBonusMonthlyDeduction || 0,
                });
            }
        });
        const newCount = matched.filter((m) => m.status === 'new').length;
        const modifiedCount = matched.filter((m) => m.status === 'modified').length;
        const unchangedCount = matched.filter((m) => m.status === 'unchanged').length;
        const token = crypto.randomBytes(24).toString('hex');
        const result = {
            token,
            year,
            cycleName: `Diwali Bonus - ${year}`,
            fileName,
            summary: {
                rowsInFile: matched.length + notInSystem.length,
                matchedCount: matched.length,
                newCount,
                modifiedCount,
                unchangedCount,
                missingCount: missingFrom.length,
                notInSystemCount: notInSystem.length,
                totalFileBonus,
                totalExistingBonus,
                bonusDifference: totalFileBonus - totalExistingBonus,
                monthColumns: monthCols.map((m) => m.label),
            },
            matched,
            missingFrom,
            notInSystem,
            issues,
        };
        // Cache in session
        bonusScanSessionCache.set(token, {
            result,
            expiresAt: Date.now() + 2 * 60 * 60 * 1000,
            companyId,
        });
        return result;
    }
    /**
     * Apply scanned bonus changes to database
     * @param mode 'add' (merge and keep other employees) or 'replace' (strictly only count employees in uploaded file)
     */
    static async apply(companyId, token, mode = 'add', updatedById) {
        const session = bonusScanSessionCache.get(token);
        if (!session) {
            throw new Error('Upload session expired or invalid. Please re-upload the bonus file.');
        }
        if (session.companyId !== companyId) {
            throw new Error('Unauthorized upload session for this company.');
        }
        const { result } = session;
        const { matched, year, cycleName } = result;
        if (matched.length === 0) {
            throw new Error('No matched employee bonus records to apply.');
        }
        const matchedEmployeeIds = matched.map((m) => m.matchedEmployeeId);
        let removedCount = 0;
        await prisma.$transaction(async (tx) => {
            if (mode === 'replace') {
                // 1. Delete all existing BonusRecords for this year where employee is NOT in the uploaded file
                const deleted = await tx.bonusRecord.deleteMany({
                    where: {
                        companyId,
                        year,
                        employeeId: { notIn: matchedEmployeeIds },
                    },
                });
                removedCount = deleted.count;
                // 2. Reset salaryStructure.diwaliBonusMonthlyDeduction to 0 for all employees NOT in the uploaded file
                await tx.salaryStructure.updateMany({
                    where: {
                        companyId,
                        employeeId: { notIn: matchedEmployeeIds },
                    },
                    data: {
                        diwaliBonusMonthlyDeduction: 0,
                    },
                });
            }
            for (const row of matched) {
                // Upsert BonusRecord
                await tx.bonusRecord.upsert({
                    where: {
                        companyId_employeeId_year: {
                            companyId,
                            employeeId: row.matchedEmployeeId,
                            year,
                        },
                    },
                    update: {
                        employeeName: row.matchedEmployeeName,
                        employeeCode: row.matchedEmployeeCode,
                        cycleName,
                        monthlyAmounts: row.monthlyAmountsMap,
                        totalAmount: row.newTotal,
                        status: 'active',
                        remarks: `Bulk uploaded (${mode === 'replace' ? 'Replace Mode' : 'Add Mode'}) from "${result.fileName}" on ${new Date().toISOString().split('T')[0]}`,
                    },
                    create: {
                        companyId,
                        employeeId: row.matchedEmployeeId,
                        employeeName: row.matchedEmployeeName,
                        employeeCode: row.matchedEmployeeCode,
                        year,
                        cycleName,
                        monthlyAmounts: row.monthlyAmountsMap,
                        totalAmount: row.newTotal,
                        status: 'active',
                        remarks: `Bulk uploaded (${mode === 'replace' ? 'Replace Mode' : 'Add Mode'}) from "${result.fileName}" on ${new Date().toISOString().split('T')[0]}`,
                    },
                });
                // Update employee's salaryStructure.diwaliBonusMonthlyDeduction for payroll sync
                const avgMonthly = Math.round(row.newTotal / 12);
                const existingStructure = await tx.salaryStructure.findUnique({
                    where: { employeeId: row.matchedEmployeeId },
                });
                if (existingStructure) {
                    await tx.salaryStructure.update({
                        where: { employeeId: row.matchedEmployeeId },
                        data: {
                            diwaliBonusMonthlyDeduction: avgMonthly,
                            diwaliBonusApplicable: true,
                        },
                    });
                }
            }
        });
        bonusScanSessionCache.delete(token);
        return {
            success: true,
            appliedCount: matched.length,
            newCount: result.summary.newCount,
            modifiedCount: result.summary.modifiedCount,
            removedCount,
            totalAmount: result.summary.totalFileBonus,
            year,
            mode,
        };
    }
    /**
     * Get active bonus records for Diwali Register
     */
    static async getBonusList(companyId, year = 2026) {
        const bonusRecords = await prisma.bonusRecord.findMany({
            where: { companyId, year },
            include: {
                employee: {
                    include: {
                        user: { select: { name: true, email: true, avatar: true } },
                        salaryStructure: true,
                    },
                },
            },
            orderBy: { employeeCode: 'asc' },
        });
        return bonusRecords.map((b) => ({
            id: b.id,
            employeeId: b.employeeId,
            employeeName: b.employee.user.name,
            employeeCode: b.employee.employeeCode,
            department: b.employee.department,
            designation: b.employee.designation,
            branch: b.employee.branch,
            avatar: b.employee.user.avatar,
            year: b.year,
            cycleName: b.cycleName,
            totalBonusAmount: b.totalAmount,
            monthlyDeduction: Math.round(b.totalAmount / 12),
            monthlyAmounts: b.monthlyAmounts,
            status: b.status,
            updatedAt: b.updatedAt,
        }));
    }
    /**
     * Generate downloadable standard template matching 26 BONUS.xlsx
     */
    static async generateTemplate(companyId, year = 2026) {
        const employees = await prisma.employee.findMany({
            where: { companyId, status: { in: ['active', 'probation', 'on_leave'] } },
            include: {
                user: { select: { name: true } },
                salaryStructure: true,
                bonusRecords: { where: { year } },
            },
            orderBy: { employeeCode: 'asc' },
        });
        const months = [
            'Nov 2025', 'Dec 2025', 'Jan 2026', 'Feb 2026', 'Mar 2026', 'Apr 2026',
            'May 2026', 'Jun 2026', 'Jul 2026', 'Aug 2026', 'Sep 2026', 'Oct 2026',
        ];
        const data = [];
        // Row 1: Company Title
        data.push(['CMK ELECTRO POWER PVT LTD', ...Array(months.length + 2).fill(null)]);
        // Row 2: Subtitle
        data.push([`BONUS  - ${year}`, ...Array(months.length + 2).fill(null)]);
        // Row 3: Column Headers
        data.push(['SR. NO.', 'NAME', ...months, 'TOTAL']);
        let sr = 1;
        let grandTotal = 0;
        for (const emp of employees) {
            const existingRec = emp.bonusRecords[0];
            const monthlyDeduction = emp.salaryStructure?.diwaliBonusMonthlyDeduction || 0;
            const amountsMap = existingRec?.monthlyAmounts || {};
            const monthVals = [];
            let rowTotal = 0;
            months.forEach((m) => {
                const val = amountsMap[m] !== undefined ? Number(amountsMap[m]) : monthlyDeduction;
                monthVals.push(val);
                rowTotal += val;
            });
            grandTotal += rowTotal;
            data.push([
                sr++,
                emp.user.name,
                ...monthVals,
                rowTotal,
            ]);
        }
        // Bottom TOTAL Row
        data.push([null, 'TOTAL', ...Array(months.length).fill(null), grandTotal]);
        const worksheet = xlsx.utils.aoa_to_sheet(data);
        // Set column widths
        worksheet['!cols'] = [
            { wch: 10 }, // SR. NO.
            { wch: 32 }, // NAME
            ...months.map(() => ({ wch: 12 })), // Months
            { wch: 15 }, // TOTAL
        ];
        const workbook = xlsx.utils.book_new();
        xlsx.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
        return xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    }
}
