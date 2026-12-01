import crypto from 'crypto';
import xlsx from 'xlsx';
import { prisma } from '../config/prisma.js';
import { AuditService } from './audit.service.js';
import { calculateCtcStructure } from './ctcCalculator.service.js';
import { getCurrentISTPeriodKey, getNextPeriodKey, resolveEffectivePayTypeForMonth } from '../utils/workerPolicy.js';
const ALIASES = {
    employeeCode: [
        'code',
        'employeecode',
        'employee code',
        'emp code',
        'emp_code',
        'empcode',
        'id',
        'staff code',
        'worker code',
    ],
    employeeName: [
        'employee name',
        'employeename',
        'name',
        'emp name',
        'emp_name',
        'staff name',
        'worker name',
        'full name',
    ],
    branch: ['branch', 'location', 'office', 'site'],
    department: ['department', 'dept', 'dept.'],
    designation: ['designation', 'desig', 'role', 'title', 'post'],
    employeeType: [
        'employee type',
        'employeetype',
        'type',
        'category',
        'staff/worker',
        'worker/staff',
        'emp type',
    ],
    gross: [
        'total gross',
        'gross salary',
        'monthly gross',
        'gross',
        'gross_salary',
    ],
    ctc: [
        'monthly ctc / gross salary*',
        'monthly ctc / gross salary',
        'ctc (per month)*',
        'ctc (per month)',
        'per month ctc',
        'ctc per month',
        'ctc (monthly)*',
        'ctc (monthly)',
        'ctc',
        'monthly ctc',
        'ctc monthly',
        'monthly',
        'monthly wage',
        'monthly salary',
        'ctc pm',
        'ctc / month',
        'ctc / mo',
    ],
    basic: [
        'basic*',
        'basic',
        'basic salary',
        'basic pay',
        'basic_salary',
    ],
    hra: [
        'hra',
        'h.r.a',
        'h.r.a.',
        'house rent allowance',
    ],
    otherAllowance: [
        'special allowance',
        'special allowance*',
        'special_allowance',
        'spl allowance',
        'spl_allowance',
        'special',
        'spl',
        'other allowance',
        'other allowances',
        'other_allowance',
        'allowance',
        'allowances',
        'other',
    ],
    pfEmployee: [
        'pf employee',
        'pf_employee',
        'employee pf',
        'pf (employee)',
        'pf emp',
        'pf',
        'epf',
    ],
    pfEmployer: [
        'pf employer',
        'pf_employer',
        'employer pf',
        'pf (employer)',
        'pf er',
    ],
    pt: [
        'professional tax',
        'p.tax',
        'p.tax.',
        'pt',
        'p tax',
        'ptax',
    ],
    tds: [
        'tds',
        'tax deducted at source',
        'monthly tds',
        'it',
        'income tax',
    ],
    bonus: [
        'bonus',
        'diwali bonus',
        'annual bonus',
        'festive bonus',
    ],
    perDay: [
        'per day',
        'per day ',
        'perday',
        'daily wage',
        'daily rate',
        'daily',
    ],
};
export class BulkCtcUploadService {
    /**
     * Helper to normalize a string for header matching
     */
    static normalizeHeader(val) {
        if (val === undefined || val === null)
            return '';
        return String(val).toLowerCase().replace(/[\s_\-\.\*\/]+/g, ' ').trim();
    }
    /**
     * Finds the header row index (0-based) within the first 10 rows of a sheet.
     */
    static detectHeaderRowIndex(rawRows) {
        const maxSearch = Math.min(10, rawRows.length);
        for (let r = 0; r < maxSearch; r++) {
            const row = rawRows[r];
            if (!Array.isArray(row) || row.length === 0)
                continue;
            const columnMap = {};
            let matches = 0;
            for (let c = 0; c < row.length; c++) {
                const rawCell = row[c];
                if (rawCell === undefined || rawCell === null)
                    continue;
                const normalized = this.normalizeHeader(rawCell);
                if (!normalized)
                    continue;
                for (const [key, aliasList] of Object.entries(ALIASES)) {
                    if (columnMap[key] === undefined) {
                        const isMatch = aliasList.some((alias) => {
                            const normAlias = this.normalizeHeader(alias);
                            return normalized === normAlias || normalized.startsWith(normAlias + ' ') || normalized.endsWith(' ' + normAlias);
                        });
                        if (isMatch) {
                            columnMap[key] = c;
                            matches++;
                            break;
                        }
                    }
                }
            }
            // If at least employeeCode or (ctc and employeeName) found, accept as header
            if (columnMap.employeeCode !== undefined || (columnMap.ctc !== undefined && columnMap.employeeName !== undefined)) {
                return { headerIndex: r, columnMap };
            }
        }
        return { headerIndex: -1, columnMap: {} };
    }
    /**
     * Parses raw value to number safely
     */
    static parseNumber(val) {
        if (val === undefined || val === null || val === '')
            return 0;
        if (typeof val === 'number')
            return isNaN(val) ? 0 : val;
        const clean = String(val).replace(/,/g, '').trim();
        const num = parseFloat(clean);
        return isNaN(num) ? 0 : num;
    }
    /**
     * Parses all sheets in workbook buffer and extracts structured rows
     */
    static parseWorkbook(buffer) {
        const workbook = xlsx.read(buffer, { type: 'buffer' });
        const parsedRows = [];
        const parseIssues = [];
        for (const sheetName of workbook.SheetNames) {
            const sheet = workbook.Sheets[sheetName];
            if (!sheet)
                continue;
            const rawRows = xlsx.utils.sheet_to_json(sheet, { header: 1, blankrows: false });
            if (rawRows.length === 0)
                continue;
            const { headerIndex, columnMap } = this.detectHeaderRowIndex(rawRows);
            if (headerIndex === -1) {
                // Sheet has no recognizable header, skip
                continue;
            }
            const isWorkerSheet = sheetName.toLowerCase().includes('worker');
            for (let r = headerIndex + 1; r < rawRows.length; r++) {
                const row = rawRows[r];
                if (!Array.isArray(row) || row.length === 0)
                    continue;
                const rawCodeVal = columnMap.employeeCode !== undefined ? row[columnMap.employeeCode] : undefined;
                if (rawCodeVal === undefined || rawCodeVal === null) {
                    // Total row or blank row at bottom
                    continue;
                }
                const rawCodeStr = String(rawCodeVal).trim();
                if (!rawCodeStr)
                    continue;
                // Skip obvious summary / total rows
                const lowerCode = rawCodeStr.toLowerCase();
                if (lowerCode === 'total' ||
                    lowerCode === 'grand total' ||
                    lowerCode === 'sub total' ||
                    lowerCode.includes('total')) {
                    continue;
                }
                // Must look like an employee code (string or numeric)
                const rowNumber = r + 1;
                const rawName = columnMap.employeeName !== undefined ? String(row[columnMap.employeeName] || '').trim() : '';
                const branch = columnMap.branch !== undefined ? String(row[columnMap.branch] || '').trim() : '';
                const department = columnMap.department !== undefined ? String(row[columnMap.department] || '').trim() : '';
                const designation = columnMap.designation !== undefined ? String(row[columnMap.designation] || '').trim() : '';
                let empType = columnMap.employeeType !== undefined ? String(row[columnMap.employeeType] || '').trim() : '';
                if (!empType) {
                    empType = isWorkerSheet ? 'Worker' : 'Staff';
                }
                const grossVal = columnMap.gross !== undefined ? this.parseNumber(row[columnMap.gross]) : 0;
                const fileCtcVal = columnMap.ctc !== undefined ? this.parseNumber(row[columnMap.ctc]) : 0;
                const perDayVal = columnMap.perDay !== undefined ? this.parseNumber(row[columnMap.perDay]) : 0;
                // Rule: In bulk upload, CTC from file is counted as Monthly CTC / Gross Salary
                let ctcVal = fileCtcVal > 0 ? fileCtcVal : (grossVal > 0 ? grossVal : 0);
                if (ctcVal === 0 && isWorkerSheet && perDayVal > 0) {
                    ctcVal = Math.round(perDayVal * 26);
                }
                // If file had both CTC and Gross with a difference, file CTC is counted as Monthly CTC / Gross Salary
                if (fileCtcVal > 0 && grossVal > 0 && Math.abs(fileCtcVal - grossVal) > 1) {
                    parseIssues.push({
                        sheet: sheetName,
                        rowNumber,
                        code: rawCodeStr,
                        name: rawName,
                        type: 'warning',
                        message: `File CTC (₹${fileCtcVal}) counted as Monthly CTC / Gross Salary (file gross was ₹${grossVal}).`,
                    });
                }
                let basicVal = columnMap.basic !== undefined ? this.parseNumber(row[columnMap.basic]) : 0;
                let hraVal = columnMap.hra !== undefined ? this.parseNumber(row[columnMap.hra]) : 0;
                let otherAllowanceVal = columnMap.otherAllowance !== undefined ? this.parseNumber(row[columnMap.otherAllowance]) : 0;
                let pfEmployee = columnMap.pfEmployee !== undefined ? this.parseNumber(row[columnMap.pfEmployee]) : 0;
                let pfEmployer = columnMap.pfEmployer !== undefined ? this.parseNumber(row[columnMap.pfEmployer]) : 0;
                let pt = columnMap.pt !== undefined ? this.parseNumber(row[columnMap.pt]) : 0;
                const tds = columnMap.tds !== undefined ? this.parseNumber(row[columnMap.tds]) : 0;
                const bonus = columnMap.bonus !== undefined ? this.parseNumber(row[columnMap.bonus]) : 0;
                // Auto-absorb remainder into HRA if basic was provided without HRA/special allowance
                if (basicVal > 0 && hraVal === 0 && otherAllowanceVal === 0 && ctcVal > basicVal) {
                    hraVal = ctcVal - basicVal;
                }
                // When only CTC is supplied (or basic is 0), derive structure using calculateCtcStructure
                if (basicVal === 0 && ctcVal > 0) {
                    try {
                        const computed = calculateCtcStructure({ monthlyCtc: ctcVal, bonusAnnual: bonus * 12 });
                        basicVal = computed.basicDa;
                        hraVal = computed.hra;
                        otherAllowanceVal = 0;
                        if (pfEmployee === 0)
                            pfEmployee = computed.pfEmployee;
                        if (pfEmployer === 0)
                            pfEmployer = computed.pfEmployer;
                        if (pt === 0)
                            pt = computed.pt;
                    }
                    catch {
                        basicVal = Math.round(ctcVal * 0.6);
                        hraVal = Math.max(0, ctcVal - basicVal);
                        otherAllowanceVal = 0;
                    }
                }
                parsedRows.push({
                    sheetName,
                    rowNumber,
                    rawCode: rawCodeStr,
                    employeeCode: rawCodeStr,
                    employeeName: rawName,
                    branch,
                    department,
                    designation,
                    employeeType: empType,
                    ctc: ctcVal,
                    basic: basicVal,
                    hra: hraVal,
                    otherAllowance: otherAllowanceVal,
                    pfEmployee,
                    pfEmployer,
                    pt,
                    tds,
                    bonus,
                    perDay: perDayVal,
                });
            }
        }
        return { rows: parsedRows, parseIssues };
    }
    /**
     * Scans and reconciles uploaded buffer against all company employees
     */
    static async scanFile(companyId, fileBuffer, fileName, mode, uploadedById) {
        // 1. File size / row limits check
        if (fileBuffer.length > 5 * 1024 * 1024) {
            throw new Error('File exceeds the 5 MB maximum size limit.');
        }
        // 2. Parse workbook
        const { rows, parseIssues } = this.parseWorkbook(fileBuffer);
        if (rows.length === 0) {
            throw new Error('No valid employee records found in the uploaded file. Please ensure sheet has correct headers.');
        }
        if (rows.length > 5000) {
            throw new Error(`File contains ${rows.length} rows, exceeding the 5,000 rows safety threshold.`);
        }
        // 3. Fetch all employees in company (including payTypeHistories so daily-wage workers can be skipped cleanly)
        const allDbEmployees = await prisma.employee.findMany({
            where: { companyId },
            include: {
                user: { select: { id: true, name: true, email: true } },
                salaryStructure: true,
                payTypeHistories: {
                    orderBy: [{ effectiveFromMonth: 'desc' }, { createdAt: 'desc' }],
                },
            },
        });
        const curPeriod = getCurrentISTPeriodKey();
        const targetPeriodKey = mode === 'next_month' ? getNextPeriodKey(curPeriod) : curPeriod;
        const dbEmpMap = new Map();
        for (const emp of allDbEmployees) {
            dbEmpMap.set(emp.employeeCode.trim().toLowerCase(), emp);
        }
        // 4. Duplicate code detection in file
        const codeCounts = new Map();
        for (const r of rows) {
            const norm = r.employeeCode.toLowerCase();
            codeCounts.set(norm, (codeCounts.get(norm) || 0) + 1);
        }
        const issues = [...parseIssues];
        const seenCodesInFile = new Set();
        const matched = [];
        const notInSystem = [];
        const skippedWorkers = [];
        for (const r of rows) {
            const normCode = r.employeeCode.toLowerCase();
            seenCodesInFile.add(normCode);
            let rowHasError = false;
            // Duplicate check
            if ((codeCounts.get(normCode) || 0) > 1) {
                issues.push({
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    name: r.employeeName,
                    type: 'error',
                    message: `Duplicate employee code "${r.employeeCode}" found across multiple rows in file.`,
                });
                rowHasError = true;
            }
            // CTC missing / negative
            if (r.ctc <= 0) {
                issues.push({
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    name: r.employeeName,
                    type: 'error',
                    message: `CTC is missing, non-numeric, or less than or equal to zero (value: ${r.ctc}).`,
                });
                rowHasError = true;
            }
            // Employee type check
            const normalizedType = r.employeeType.toLowerCase();
            if (normalizedType && !['staff', 'worker'].includes(normalizedType)) {
                issues.push({
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    name: r.employeeName,
                    type: 'error',
                    message: `Unknown Employee Type "${r.employeeType}". Must be Staff or Worker.`,
                });
                rowHasError = true;
            }
            // DB employee match
            const dbEmp = dbEmpMap.get(normCode);
            if (!dbEmp) {
                notInSystem.push({
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    name: r.employeeName,
                    ctc: r.ctc,
                    department: r.department,
                    designation: r.designation,
                });
                issues.push({
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    name: r.employeeName,
                    type: 'error',
                    message: `Employee Code "${r.employeeCode}" not found in HRMS database.`,
                });
                rowHasError = true;
                continue;
            }
            // Skip daily-wage workers cleanly instead of creating/updating a monthly CTC structure
            if (resolveEffectivePayTypeForMonth(dbEmp, targetPeriodKey) === 'daily_wage') {
                const skipReason = `Daily-wage worker ("${dbEmp.designation}") — skipped by Bulk CTC Upload; manage daily wages in Salary Processing.`;
                skippedWorkers.push({
                    code: dbEmp.employeeCode,
                    name: dbEmp.user?.name || r.employeeName,
                    designation: dbEmp.designation,
                    reason: skipReason,
                });
                issues.push({
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: dbEmp.employeeCode,
                    name: dbEmp.user?.name || r.employeeName,
                    type: 'warning',
                    message: skipReason,
                });
                continue;
            }
            // Warnings:
            const rowWarnings = [];
            // 1. Basic + HRA + Other Allowance check (tolerance 1)
            const sumBreakdown = r.basic + r.hra + r.otherAllowance;
            if (Math.abs(sumBreakdown - r.ctc) > 1) {
                const warnMsg = `Components sum (Basic ₹${r.basic} + HRA ₹${r.hra} + Other ₹${r.otherAllowance} = ₹${sumBreakdown}) differs from CTC (₹${r.ctc}).`;
                issues.push({
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    name: r.employeeName,
                    type: 'warning',
                    message: warnMsg,
                });
                rowWarnings.push(warnMsg);
            }
            // 2. Name discrepancy check
            const dbName = dbEmp.user?.name || '';
            if (r.employeeName && dbName && r.employeeName.toLowerCase() !== dbName.toLowerCase()) {
                const warnMsg = `Name in file ("${r.employeeName}") differs from database name ("${dbName}").`;
                issues.push({
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    name: r.employeeName,
                    type: 'warning',
                    message: warnMsg,
                });
                rowWarnings.push(warnMsg);
            }
            if (!rowHasError) {
                // Matched row
                const currentStructure = dbEmp.salaryStructure;
                const oldCtc = currentStructure
                    ? (currentStructure.grossSalary > 0
                        ? currentStructure.grossSalary
                        : (currentStructure.ctc > 50000 ? Math.round(currentStructure.ctc / 12) : currentStructure.ctc))
                    : 0;
                const oldBasic = currentStructure ? currentStructure.basicSalary : 0;
                matched.push({
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: dbEmp.employeeCode,
                    employeeId: dbEmp.id,
                    employeeName: r.employeeName || dbName,
                    dbName,
                    branch: dbEmp.branch || r.branch,
                    department: dbEmp.department || r.department,
                    designation: dbEmp.designation || r.designation,
                    employeeType: r.employeeType || (r.sheetName.toLowerCase().includes('worker') ? 'Worker' : 'Staff'),
                    oldCtc,
                    newCtc: r.ctc,
                    difference: r.ctc - oldCtc,
                    oldBasic,
                    newBasic: r.basic,
                    hra: r.hra,
                    otherAllowance: r.otherAllowance,
                    pfEmployee: r.pfEmployee,
                    pfEmployer: r.pfEmployer,
                    pt: r.pt,
                    tds: r.tds,
                    bonus: r.bonus,
                    warnings: rowWarnings,
                });
            }
        }
        // 5. Missing from file calculation
        const missingFrom = [];
        for (const emp of allDbEmployees) {
            const norm = emp.employeeCode.trim().toLowerCase();
            if (!seenCodesInFile.has(norm)) {
                const curCtc = emp.salaryStructure
                    ? (emp.salaryStructure.grossSalary > 0
                        ? emp.salaryStructure.grossSalary
                        : (emp.salaryStructure.ctc > 50000 ? Math.round(emp.salaryStructure.ctc / 12) : emp.salaryStructure.ctc))
                    : 0;
                missingFrom.push({
                    code: emp.employeeCode,
                    name: emp.user?.name || 'Staff Member',
                    branch: emp.branch,
                    department: emp.department,
                    designation: emp.designation,
                    status: emp.status,
                    isActive: emp.status === 'active',
                    currentCtc: curCtc,
                });
            }
        }
        // Sort missingFrom so active employees appear first (highlighting potential omissions)
        missingFrom.sort((a, b) => (a.isActive === b.isActive ? a.code.localeCompare(b.code) : a.isActive ? -1 : 1));
        // Omit missing-from warning list for daily-wage workers (they do not use monthly CTC)
        const missingFromFiltered = [];
        for (const m of missingFrom) {
            const emp = dbEmpMap.get(m.code.trim().toLowerCase());
            if (emp && resolveEffectivePayTypeForMonth(emp, targetPeriodKey) === 'daily_wage') {
                continue;
            }
            missingFromFiltered.push(m);
        }
        // 6. Token generation and temporary storage in DB (30 min validity)
        const token = crypto.randomBytes(24).toString('hex');
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
        const errorCount = issues.filter((i) => i.type === 'error').length;
        const warningCount = issues.filter((i) => i.type === 'warning').length;
        const scanResult = {
            token,
            mode,
            fileName,
            summary: {
                rowsInFile: rows.length,
                matchedCount: matched.length,
                missingFromCount: missingFromFiltered.length,
                notInSystemCount: notInSystem.length,
                skippedWorkersCount: skippedWorkers.length,
                errorCount,
                warningCount,
            },
            matched,
            missingFrom: missingFromFiltered,
            notInSystem,
            skippedWorkers,
            issues,
            expiresAt: expiresAt.toISOString(),
        };
        await prisma.bulkCtcUpload.create({
            data: {
                companyId,
                token,
                uploadedById: uploadedById || null,
                fileName,
                mode,
                status: 'scanned',
                rowsInFile: rows.length,
                matchedCount: matched.length,
                missingCount: missingFrom.length,
                notInSystemCount: notInSystem.length,
                errorCount,
                payloadJson: JSON.stringify(scanResult),
                expiresAt,
            },
        });
        return scanResult;
    }
    /**
     * Applies validated CTC records atomically
     */
    static async applyBulkUpload(companyId, token, modeOverride, appliedById) {
        const uploadRecord = await prisma.bulkCtcUpload.findUnique({
            where: { token },
        });
        if (!uploadRecord) {
            throw new Error('Upload session not found. Please upload and scan your file again.');
        }
        if (uploadRecord.companyId !== companyId) {
            throw new Error('Unauthorized upload session for this organization.');
        }
        if (uploadRecord.status === 'applied') {
            throw new Error('This bulk CTC upload batch has already been applied.');
        }
        if (new Date() > new Date(uploadRecord.expiresAt)) {
            throw new Error('Upload session expired (30 minute validity). Please upload and scan again.');
        }
        if (!uploadRecord.payloadJson) {
            throw new Error('Invalid or empty upload payload.');
        }
        const payload = JSON.parse(uploadRecord.payloadJson);
        const mode = modeOverride || uploadRecord.mode;
        const matchedRowsRaw = payload.matched || [];
        const checkPeriodKey = mode === 'next_month' ? getNextPeriodKey(getCurrentISTPeriodKey()) : getCurrentISTPeriodKey();
        const matchedEmpsCheck = matchedRowsRaw.length > 0
            ? await prisma.employee.findMany({
                where: { companyId, id: { in: matchedRowsRaw.map((m) => m.employeeId) } },
                include: { payTypeHistories: true },
            })
            : [];
        const workerIdsSet = new Set(matchedEmpsCheck
            .filter((e) => resolveEffectivePayTypeForMonth(e, checkPeriodKey) === 'daily_wage')
            .map((e) => e.id));
        const matchedRows = matchedRowsRaw.filter((m) => !workerIdsSet.has(m.employeeId));
        if (matchedRows.length === 0) {
            throw new Error('No valid monthly-salaried matched employee records to apply.');
        }
        // 1. Check payroll lock constraints
        const now = new Date();
        const currentYear = now.getFullYear();
        const currentMonthIdx = now.getMonth();
        const monthNames = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];
        const currentMonthName = monthNames[currentMonthIdx];
        const matchedEmpIds = matchedRows.map((m) => m.employeeId);
        let existingPaidPayslipCount = 0;
        let existingProcessedPayslipCount = 0;
        // Check if payroll records exist for current month
        if (mode === 'current_month') {
            const existingPayslips = await prisma.payslip.findMany({
                where: {
                    companyId,
                    employeeId: { in: matchedEmpIds },
                    year: currentYear,
                    month: { contains: currentMonthName },
                },
                select: { id: true, employeeId: true, status: true },
            });
            existingPaidPayslipCount = existingPayslips.filter((p) => p.status === 'paid').length;
            existingProcessedPayslipCount = existingPayslips.filter((p) => p.status === 'processed').length;
        }
        // Check if payroll is already disbursed/locked for all time mode
        if (mode === 'all_time') {
            const lockedPayslips = await prisma.payslip.findMany({
                where: {
                    companyId,
                    employeeId: { in: matchedEmpIds },
                    status: 'paid',
                },
                select: { month: true, year: true },
                distinct: ['month', 'year'],
            });
            if (lockedPayslips.length > 0) {
                const affectedMonths = lockedPayslips.map((p) => `${p.month} ${p.year}`).slice(0, 5).join(', ');
                throw new Error(`Cannot apply CTC for "All Time": Payroll records already disbursed/locked for months: ${affectedMonths}. Overwriting past revisions is blocked to preserve audited history.`);
            }
        }
        // 2. Compute effective dates based on mode
        let effectiveFrom = null;
        let previousEffectiveTo = null;
        if (mode === 'next_month') {
            // 1st of next month
            effectiveFrom = new Date(Date.UTC(currentYear, currentMonthIdx + 1, 1, 0, 0, 0));
            // Close previous revision at end of current month
            previousEffectiveTo = new Date(Date.UTC(currentYear, currentMonthIdx + 1, 0, 23, 59, 59));
        }
        else if (mode === 'current_month') {
            // 1st of current month
            effectiveFrom = new Date(Date.UTC(currentYear, currentMonthIdx, 1, 0, 0, 0));
            previousEffectiveTo = new Date(Date.UTC(currentYear, currentMonthIdx, 0, 23, 59, 59));
        }
        else if (mode === 'all_time') {
            // All time: no start limit
            effectiveFrom = null;
        }
        // 3. Execute all modifications in ONE atomic database transaction
        await prisma.$transaction(async (tx) => {
            for (const row of matchedRows) {
                // Fetch current active revision
                const currentActive = await tx.salaryRevision.findFirst({
                    where: {
                        employeeId: row.employeeId,
                        status: 'active',
                    },
                    orderBy: { createdAt: 'desc' },
                });
                if (mode === 'all_time') {
                    // Supersede all existing revisions
                    await tx.salaryRevision.updateMany({
                        where: { employeeId: row.employeeId },
                        data: { status: 'superseded' },
                    });
                    // Create single all-time revision
                    await tx.salaryRevision.create({
                        data: {
                            companyId,
                            employeeId: row.employeeId,
                            ctc: row.newCtc,
                            basicSalary: row.newBasic,
                            hra: row.hra,
                            otherAllowance: row.otherAllowance,
                            pfEmployee: row.pfEmployee,
                            pfEmployer: row.pfEmployer,
                            pt: row.pt,
                            tds: row.tds,
                            bonus: row.bonus,
                            employeeType: row.employeeType,
                            effectiveFrom: null,
                            effectiveTo: null,
                            status: 'active',
                            remarks: `Bulk CTC upload (All time) applied from ${uploadRecord.fileName}`,
                        },
                    });
                }
                else {
                    // Close existing revision if active
                    if (currentActive) {
                        await tx.salaryRevision.update({
                            where: { id: currentActive.id },
                            data: {
                                effectiveTo: previousEffectiveTo,
                                status: 'closed',
                            },
                        });
                    }
                    // Insert new revision
                    await tx.salaryRevision.create({
                        data: {
                            companyId,
                            employeeId: row.employeeId,
                            ctc: row.newCtc,
                            basicSalary: row.newBasic,
                            hra: row.hra,
                            otherAllowance: row.otherAllowance,
                            pfEmployee: row.pfEmployee,
                            pfEmployer: row.pfEmployer,
                            pt: row.pt,
                            tds: row.tds,
                            bonus: row.bonus,
                            employeeType: row.employeeType,
                            effectiveFrom,
                            effectiveTo: null,
                            status: 'active',
                            remarks: `Bulk CTC upload (${mode}) applied from ${uploadRecord.fileName}`,
                        },
                    });
                }
                // Synchronize live SalaryStructure model for active calculations
                const grossSalary = row.newCtc;
                await tx.salaryStructure.upsert({
                    where: { employeeId: row.employeeId },
                    create: {
                        companyId,
                        employeeId: row.employeeId,
                        ctc: row.newCtc * 12,
                        grossSalary,
                        basicSalary: row.newBasic,
                        hra: row.hra,
                        specialAllowance: row.otherAllowance,
                        pfApplicable: row.pfEmployee > 0,
                        pfType: 'amount',
                        pfValue: row.pfEmployee || 1800,
                        employerPfApplicable: row.pfEmployer > 0,
                        employerPfType: 'amount',
                        employerPfValue: row.pfEmployer || 1950,
                        ptApplicable: row.pt > 0,
                        ptAmount: row.pt || 200,
                        tdsMonthly: row.tds,
                        diwaliBonusApplicable: row.bonus > 0,
                    },
                    update: {
                        ctc: row.newCtc * 12,
                        grossSalary,
                        basicSalary: row.newBasic,
                        hra: row.hra,
                        specialAllowance: row.otherAllowance,
                        pfApplicable: row.pfEmployee > 0,
                        pfType: 'amount',
                        pfValue: row.pfEmployee,
                        employerPfApplicable: row.pfEmployer > 0,
                        employerPfType: 'amount',
                        employerPfValue: row.pfEmployer,
                        ptApplicable: row.pt > 0,
                        ptAmount: row.pt,
                        tdsMonthly: row.tds,
                        diwaliBonusApplicable: row.bonus > 0,
                    },
                });
                // Record month-level structure
                const targetPeriodKey = effectiveFrom
                    ? `${effectiveFrom.getUTCFullYear()}-${String(effectiveFrom.getUTCMonth() + 1).padStart(2, '0')}`
                    : `${currentYear}-${String(currentMonthIdx + 1).padStart(2, '0')}`;
                try {
                    await tx.salaryStructureMonth.upsert({
                        where: {
                            employeeId_periodKey: {
                                employeeId: row.employeeId,
                                periodKey: targetPeriodKey,
                            },
                        },
                        create: {
                            companyId,
                            employeeId: row.employeeId,
                            periodKey: targetPeriodKey,
                            monthlyCtc: row.newCtc,
                            yearlyCtc: row.newCtc * 12,
                            basicDa: row.newBasic,
                            hra: row.hra,
                            grossSalary,
                            pfEmployee: row.pfEmployee,
                            pfEmployer: row.pfEmployer,
                            pt: row.pt,
                            bonusAnnual: row.bonus * 12,
                            bonusMonthly: row.bonus,
                            employerContribution: row.pfEmployer + row.bonus,
                            totalDeductions: row.pfEmployee + row.pt,
                            netSalary: grossSalary - (row.pfEmployee + row.pt),
                            source: 'bulk_upload',
                            reason: `Bulk upload (${mode}) from ${uploadRecord.fileName}`,
                            createdById: appliedById || null,
                        },
                        update: {
                            monthlyCtc: row.newCtc,
                            yearlyCtc: row.newCtc * 12,
                            basicDa: row.newBasic,
                            hra: row.hra,
                            grossSalary,
                            pfEmployee: row.pfEmployee,
                            pfEmployer: row.pfEmployer,
                            pt: row.pt,
                            bonusAnnual: row.bonus * 12,
                            bonusMonthly: row.bonus,
                            employerContribution: row.pfEmployer + row.bonus,
                            totalDeductions: row.pfEmployee + row.pt,
                            netSalary: grossSalary - (row.pfEmployee + row.pt),
                            source: 'bulk_upload',
                            reason: `Bulk upload (${mode}) from ${uploadRecord.fileName}`,
                            createdById: appliedById || null,
                        },
                    });
                }
                catch (monthErr) {
                    if (monthErr?.code !== 'P2021') {
                        throw monthErr;
                    }
                }
                // If mode is current_month, synchronize open draft ('processed') payslips for this employee
                if (mode === 'current_month') {
                    await tx.payslip.updateMany({
                        where: {
                            companyId,
                            employeeId: row.employeeId,
                            year: currentYear,
                            month: { contains: currentMonthName },
                            status: 'processed',
                        },
                        data: {
                            basicSalary: row.newBasic,
                            hra: row.hra,
                            specialAllowance: row.otherAllowance,
                            grossSalary,
                        },
                    });
                }
                // Record per-employee change audit
                await tx.ctcChangeHistory.create({
                    data: {
                        companyId,
                        employeeId: row.employeeId,
                        bulkUploadId: uploadRecord.id,
                        previousCtc: row.oldCtc,
                        newCtc: row.newCtc,
                        previousBasic: row.oldBasic,
                        newBasic: row.newBasic,
                        effectiveFrom,
                        reason: `Bulk upload (${mode}) from ${uploadRecord.fileName}`,
                        changedById: appliedById || null,
                    },
                });
            }
            // Mark upload batch as applied
            await tx.bulkCtcUpload.update({
                where: { id: uploadRecord.id },
                data: {
                    status: 'applied',
                    appliedAt: new Date(),
                },
            });
            // Master audit trail for the bulk CTC upload batch
            await AuditService.record({
                tx,
                companyId,
                actor: appliedById ? { id: appliedById } : undefined,
                event: 'BULK_CTC_APPLIED',
                category: 'payroll',
                action: 'bulk_upload',
                targetType: 'bulk_ctc_upload',
                targetId: uploadRecord.id,
                targetName: uploadRecord.fileName,
                summary: `Bulk CTC revisions applied to ${matchedRows.length} employees (${mode}) from '${uploadRecord.fileName}'`,
                result: 'success',
                source: 'bulk_import',
                payload: {
                    token,
                    fileName: uploadRecord.fileName,
                    mode,
                    appliedCount: matchedRows.length,
                    appliedById,
                },
            });
        });
        let message = `Successfully applied CTC structure revisions to ${matchedRows.length} employees (${mode.replace('_', ' ')}).`;
        if (mode === 'current_month') {
            if (existingProcessedPayslipCount > 0) {
                message += ` Synchronized ${existingProcessedPayslipCount} open draft payroll records for ${currentMonthName} ${currentYear}.`;
            }
            if (existingPaidPayslipCount > 0) {
                message += ` Note: ${existingPaidPayslipCount} employee(s) had already disbursed payslips; active salary structure updated for upcoming cycles and adjustments.`;
            }
        }
        return {
            appliedCount: matchedRows.length,
            message,
            mode,
        };
    }
    /**
     * Generates a clean Excel template with data sheet & instructions sheet
     */
    static async generateTemplate(companyId) {
        const sampleEmployees = await prisma.employee.findMany({
            where: { companyId },
            include: {
                user: { select: { name: true } },
                salaryStructure: true,
            },
            take: 5,
        });
        const headers = [
            'Employee Code*',
            'Employee Name',
            'Branch',
            'Department',
            'Designation',
            'Employee Type (Staff/Worker)',
            'Monthly CTC / Gross Salary*',
            'Basic*',
            'HRA',
            'Special Allowance',
            'PF Employee',
            'PF Employer',
            'Professional Tax',
            'TDS',
            'Bonus',
        ];
        const dataRows = [headers];
        if (sampleEmployees.length > 0) {
            for (const emp of sampleEmployees) {
                const sal = emp.salaryStructure;
                const monthlyCtc = sal ? (sal.grossSalary > 0 ? sal.grossSalary : (sal.ctc > 50000 ? Math.round(sal.ctc / 12) : sal.ctc || 45000)) : 45000;
                const basic = sal ? sal.basicSalary || Math.round(monthlyCtc * 0.6) : 27000;
                const hra = sal ? (sal.hra ?? Math.round(monthlyCtc * 0.4)) : 18000;
                const special = sal ? (sal.specialAllowance ?? 0) : 0;
                dataRows.push([
                    emp.employeeCode,
                    emp.user?.name || '',
                    emp.branch || 'Head Office',
                    emp.department || 'OPERATIONS',
                    emp.designation || 'EXECUTIVE',
                    'Staff',
                    monthlyCtc,
                    basic,
                    hra,
                    special,
                    sal?.pfValue || 1800,
                    sal?.employerPfValue || 1950,
                    sal?.ptAmount || 200,
                    sal?.tdsMonthly || 0,
                    0,
                ]);
            }
        }
        else {
            // Default fallback sample row
            dataRows.push([
                '1001',
                'Sample Employee',
                'Head Office',
                'PRODUCTION',
                'MANAGER',
                'Staff',
                45000,
                22500,
                13500,
                9000,
                1800,
                1950,
                200,
                0,
                0,
            ]);
        }
        const instructionsData = [
            ['Column Name', 'Required', 'Description & Guidance'],
            ['Employee Code*', 'Yes (Mandatory)', 'Unique employee identifier in HRMS. Matches DB employee code exactly.'],
            ['Employee Name', 'Optional', 'Staff name. Display only; system matches employees strictly by code.'],
            ['Branch', 'Optional', 'Branch name (e.g. Head Office, Factory).'],
            ['Department', 'Optional', 'Department designation.'],
            ['Designation', 'Optional', 'Employee designation.'],
            ['Employee Type (Staff/Worker)', 'Optional', 'Must be Staff or Worker. Defaults to Staff unless on Worker sheet.'],
            ['CTC (Per Month)*', 'Yes (Mandatory)', 'Total monthly Cost to Company (Per Month CTC) in INR. Must be a positive numeric value.'],
            ['Basic*', 'Yes (Mandatory)', 'Basic monthly salary component. Typically ~50% of monthly CTC.'],
            ['HRA', 'Optional', 'House Rent Allowance component. Typically ~30% of monthly CTC.'],
            ['Special Allowance', 'Optional', 'Special allowance component. Note: Basic + HRA + Special Allowance should equal CTC (Per Month).'],
            ['PF Employee', 'Optional', 'Employee provident fund monthly deduction (e.g. 1800 or 12% basic).'],
            ['PF Employer', 'Optional', 'Employer provident fund contribution.'],
            ['Professional Tax', 'Optional', 'State PT deduction (standard ₹200).'],
            ['TDS', 'Optional', 'Monthly income tax deduction at source.'],
            ['Bonus', 'Optional', 'Monthly festive / Diwali bonus allocation.'],
            ['', '', ''],
            ['General Rules:', '', ''],
            ['1. Do NOT include formulas, merged cells, or totals rows in data sheets.'],
            ['2. Take Home and Total Deductions are calculated automatically by HRMS.'],
            ['3. File size limit is 5 MB, supporting .xlsx, .xls, and .csv formats.'],
            ['4. Worker sheets with "Monthly" column will automatically map to CTC.'],
        ];
        const wb = xlsx.utils.book_new();
        const wsData = xlsx.utils.aoa_to_sheet(dataRows);
        wsData['!cols'] = [
            { wch: 16 }, // Code
            { wch: 26 }, // Name
            { wch: 16 }, // Branch
            { wch: 18 }, // Dept
            { wch: 22 }, // Desig
            { wch: 28 }, // Type
            { wch: 16 }, // CTC
            { wch: 14 }, // Basic
            { wch: 14 }, // HRA
            { wch: 18 }, // Other
            { wch: 14 }, // PF Emp
            { wch: 14 }, // PF Er
            { wch: 18 }, // PT
            { wch: 12 }, // TDS
            { wch: 12 }, // Bonus
        ];
        const wsInstructions = xlsx.utils.aoa_to_sheet(instructionsData);
        wsInstructions['!cols'] = [{ wch: 30 }, { wch: 18 }, { wch: 70 }];
        xlsx.utils.book_append_sheet(wb, wsData, 'CTC Upload');
        xlsx.utils.book_append_sheet(wb, wsInstructions, 'Instructions');
        const outputBuffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
        return outputBuffer;
    }
}
