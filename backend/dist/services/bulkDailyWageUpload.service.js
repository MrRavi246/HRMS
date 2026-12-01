import crypto from 'crypto';
import xlsx from 'xlsx';
import { prisma } from '../config/prisma.js';
import { AuditService } from './audit.service.js';
import { CompanyPolicyService, isSchemaNotPatchedError } from './companyPolicy.service.js';
import { formatPeriodKeyToMonthLabel, MAX_DAILY_WAGE_RATE, resolveEffectivePayTypeForMonth, } from '../utils/workerPolicy.js';
import { isEmployedInMonth } from '../utils/employmentWindow.js';
function stripLeadingZeros(code) {
    const trimmed = code.trim().toLowerCase();
    const stripped = trimmed.replace(/^0+/, '');
    return stripped || '0';
}
function parseNumericWage(raw) {
    if (raw === null || raw === undefined || raw === '')
        return null;
    if (typeof raw === 'number')
        return Number.isFinite(raw) ? raw : NaN;
    const cleaned = String(raw).replace(/[₹,\s]/g, '').trim();
    if (!cleaned)
        return null;
    const val = Number(cleaned);
    return Number.isFinite(val) ? val : NaN;
}
function normalizeHeaderCell(cell) {
    return String(cell || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}
export class BulkDailyWageUploadService {
    static parseWorkbook(fileBuffer) {
        const workbook = xlsx.read(fileBuffer, { type: 'buffer' });
        const rows = [];
        const parseIssues = [];
        for (const sheetName of workbook.SheetNames) {
            const sheet = workbook.Sheets[sheetName];
            const matrix = xlsx.utils.sheet_to_json(sheet, { header: 1, defval: '' });
            if (!matrix || matrix.length === 0)
                continue;
            let headerRowIdx = -1;
            let codeCol = -1;
            let nameCol = -1;
            let wageCol = -1;
            const limit = Math.min(10, matrix.length);
            for (let r = 0; r < limit; r++) {
                const row = matrix[r] || [];
                let cIdx = -1;
                let nIdx = -1;
                let wIdx = -1;
                for (let c = 0; c < row.length; c++) {
                    const h = normalizeHeaderCell(row[c]);
                    if (!h)
                        continue;
                    if (h.includes('employee code') || h === 'code' || h === 'emp code' || h === 'id') {
                        cIdx = c;
                    }
                    else if (h.includes('name')) {
                        nIdx = c;
                    }
                    else if (h.includes('daily wage') || h.includes('wage') || h.includes('rate per day') || h === 'rate') {
                        wIdx = c;
                    }
                }
                if (cIdx >= 0 && wIdx >= 0) {
                    headerRowIdx = r;
                    codeCol = cIdx;
                    nameCol = nIdx;
                    wageCol = wIdx;
                    break;
                }
            }
            if (headerRowIdx < 0) {
                parseIssues.push({
                    sheet: sheetName,
                    rowNumber: 1,
                    code: '',
                    name: '',
                    type: 'error',
                    message: `Sheet "${sheetName}" is missing required headers ("Employee Code" and "Daily Wage").`,
                });
                continue;
            }
            for (let r = headerRowIdx + 1; r < matrix.length; r++) {
                const row = matrix[r] || [];
                const rawCode = row[codeCol];
                const rawName = nameCol >= 0 ? row[nameCol] : '';
                const rawWage = row[wageCol];
                const codeStr = rawCode !== null && rawCode !== undefined ? String(rawCode).trim() : '';
                const nameStr = rawName !== null && rawName !== undefined ? String(rawName).trim() : '';
                const wageEmpty = rawWage === null || rawWage === undefined || String(rawWage).trim() === '';
                if (!codeStr && !nameStr && wageEmpty)
                    continue;
                if (codeStr.toLowerCase().startsWith('note') || codeStr.toLowerCase().startsWith('instruction'))
                    continue;
                rows.push({
                    sheetName,
                    rowNumber: r + 1,
                    employeeCode: codeStr,
                    employeeName: nameStr,
                    dailyWageRaw: rawWage,
                    dailyWage: parseNumericWage(rawWage),
                });
            }
        }
        return { rows, parseIssues };
    }
    /**
     * Generates a blank daily-wage template .xlsx pre-filled with all current daily-wage workers
     * for the selected YYYY-MM month. Daily Wage column is intentionally left blank (never pre-seeded).
     */
    static async generateTemplate(companyId, periodKey) {
        const [yStr, mStr] = periodKey.split('-');
        const year = parseInt(yStr, 10);
        const monthIdx = parseInt(mStr, 10) - 1;
        const employees = await prisma.employee.findMany({
            where: {
                companyId,
                status: { in: ['active', 'probation', 'on_leave'] },
            },
            include: {
                user: { select: { name: true } },
                payTypeHistories: true,
                lifecycleEvents: true,
            },
            orderBy: { employeeCode: 'asc' },
        });
        const workers = employees.filter((e) => isEmployedInMonth(e, monthIdx, year) &&
            resolveEffectivePayTypeForMonth(e, periodKey) === 'daily_wage');
        const sheetRows = [
            ['Employee Code', 'Name (reference only)', 'Daily Wage'],
            ...workers.map((w) => [w.employeeCode, w.user?.name || w.employeeCode, '']),
        ];
        const wb = xlsx.utils.book_new();
        const ws = xlsx.utils.aoa_to_sheet(sheetRows);
        ws['!cols'] = [{ wch: 18 }, { wch: 30 }, { wch: 16 }];
        xlsx.utils.book_append_sheet(wb, ws, 'Daily Wages');
        return xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
    }
    /**
     * Scans an uploaded .xlsx / .csv file and stages a token-backed preview.
     * Rejects negative/zero/>100000 wages, unknown codes, non-worker codes, duplicates, and ambiguous leading zeros.
     */
    static async scanFile(companyId, periodKey, fileBuffer, fileName, uploadedById) {
        if (fileBuffer.length > 5 * 1024 * 1024) {
            throw new Error('File exceeds the 5 MB maximum size limit.');
        }
        const { rows, parseIssues } = this.parseWorkbook(fileBuffer);
        if (rows.length === 0) {
            throw new Error('No valid worker rows found in uploaded file. Check columns: Employee Code, Name, Daily Wage.');
        }
        if (rows.length > 5000) {
            throw new Error(`File contains ${rows.length} rows, exceeding the 5,000-row limit.`);
        }
        const [yStr, mStr] = periodKey.split('-');
        const year = parseInt(yStr, 10);
        const monthIdx = parseInt(mStr, 10) - 1;
        const monthLabel = formatPeriodKeyToMonthLabel(periodKey);
        const allEmps = await prisma.employee.findMany({
            where: { companyId },
            include: {
                user: { select: { name: true } },
                payTypeHistories: true,
                lifecycleEvents: true,
                dailyWageRates: {
                    where: { periodKey },
                    take: 1,
                },
            },
            orderBy: { employeeCode: 'asc' },
        });
        const exactCodeMap = new Map();
        const strippedCodeMap = new Map();
        for (const emp of allEmps) {
            const exactKey = emp.employeeCode.trim().toLowerCase();
            exactCodeMap.set(exactKey, emp);
            const stripped = stripLeadingZeros(exactKey);
            const bucket = strippedCodeMap.get(stripped) || [];
            bucket.push(emp);
            strippedCodeMap.set(stripped, bucket);
        }
        // Track duplicate normalized codes in the uploaded file
        const fileCodeCounts = new Map();
        for (const r of rows) {
            if (!r.employeeCode)
                continue;
            const key = stripLeadingZeros(r.employeeCode);
            fileCodeCounts.set(key, (fileCodeCounts.get(key) || 0) + 1);
        }
        const issues = [...parseIssues];
        const matched = [];
        const notFound = [];
        const notWorkers = [];
        const seenEmpIds = new Set();
        let duplicateCount = 0;
        let invalidWageCount = 0;
        for (const r of rows) {
            if (!r.employeeCode) {
                issues.push({
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: '',
                    name: r.employeeName,
                    type: 'error',
                    message: `Row ${r.rowNumber}: Employee Code is blank.`,
                });
                invalidWageCount++;
                continue;
            }
            const exactKey = r.employeeCode.trim().toLowerCase();
            const strippedKey = stripLeadingZeros(r.employeeCode);
            let rowHasError = false;
            if ((fileCodeCounts.get(strippedKey) || 0) > 1) {
                duplicateCount++;
                issues.push({
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    name: r.employeeName,
                    type: 'error',
                    message: `Duplicate Employee Code "${r.employeeCode}" (including leading-zero match) appears multiple times in file.`,
                });
                rowHasError = true;
            }
            // Resolve employee: exact match first, otherwise leading-zero normalized match (flagged when ambiguous!)
            let dbEmp = exactCodeMap.get(exactKey) || null;
            let matchedViaLeadingZero = false;
            if (!dbEmp) {
                const candidates = strippedCodeMap.get(strippedKey) || [];
                if (candidates.length > 1) {
                    issues.push({
                        sheet: r.sheetName,
                        rowNumber: r.rowNumber,
                        code: r.employeeCode,
                        name: r.employeeName,
                        type: 'error',
                        message: `Employee Code "${r.employeeCode}" is ambiguous across multiple codes differing by leading zeros (${candidates.map((c) => c.employeeCode).join(', ')}).`,
                    });
                    rowHasError = true;
                }
                else if (candidates.length === 1) {
                    dbEmp = candidates[0];
                    matchedViaLeadingZero = true;
                }
            }
            if (!dbEmp) {
                notFound.push({
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    name: r.employeeName,
                    dailyWage: r.dailyWageRaw,
                });
                issues.push({
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    name: r.employeeName,
                    type: 'error',
                    message: `Employee Code "${r.employeeCode}" not found in company directory.`,
                });
                continue;
            }
            const effectivePayType = resolveEffectivePayTypeForMonth(dbEmp, periodKey);
            if (effectivePayType !== 'daily_wage') {
                notWorkers.push({
                    rowNumber: r.rowNumber,
                    code: dbEmp.employeeCode,
                    name: dbEmp.user?.name || r.employeeName,
                    designation: dbEmp.designation,
                    payType: effectivePayType,
                });
                issues.push({
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: dbEmp.employeeCode,
                    name: dbEmp.user?.name || r.employeeName,
                    type: 'warning',
                    message: `Skipped "${dbEmp.employeeCode}": currently on ${effectivePayType} pay (not a daily-wage worker for ${monthLabel}).`,
                });
                continue;
            }
            // Validate daily wage (> 0 and <= 100000)
            if (r.dailyWage === null || Number.isNaN(r.dailyWage) || r.dailyWage <= 0 || r.dailyWage > MAX_DAILY_WAGE_RATE) {
                invalidWageCount++;
                issues.push({
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: dbEmp.employeeCode,
                    name: dbEmp.user?.name || r.employeeName,
                    type: 'error',
                    message: `Invalid daily wage "${r.dailyWageRaw}" for "${dbEmp.employeeCode}". Must be > ₹0 and ≤ ₹${MAX_DAILY_WAGE_RATE.toLocaleString('en-IN')}.`,
                });
                rowHasError = true;
            }
            if (rowHasError)
                continue;
            if (matchedViaLeadingZero) {
                issues.push({
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: dbEmp.employeeCode,
                    name: dbEmp.user?.name || r.employeeName,
                    type: 'warning',
                    message: `Code "${r.employeeCode}" matched "${dbEmp.employeeCode}" after normalizing leading zeros.`,
                });
            }
            const existingRate = dbEmp.dailyWageRates?.[0]?.ratePerDay ?? null;
            const newRate = Math.round(Number(r.dailyWage) * 100) / 100;
            seenEmpIds.add(dbEmp.id);
            matched.push({
                sheet: r.sheetName,
                rowNumber: r.rowNumber,
                employeeId: dbEmp.id,
                code: dbEmp.employeeCode,
                matchedViaLeadingZero,
                name: dbEmp.user?.name || dbEmp.employeeCode,
                department: dbEmp.department,
                designation: dbEmp.designation,
                previousRate: existingRate,
                newRate,
                delta: existingRate !== null ? Math.round((newRate - existingRate) * 100) / 100 : null,
            });
        }
        // Active daily-wage workers employed this month who were omitted from the file
        const missingWorkers = allEmps
            .filter((e) => e.status !== 'terminated' &&
            e.status !== 'resigned' &&
            isEmployedInMonth(e, monthIdx, year) &&
            resolveEffectivePayTypeForMonth(e, periodKey) === 'daily_wage' &&
            !seenEmpIds.has(e.id))
            .map((e) => ({
            employeeId: e.id,
            code: e.employeeCode,
            name: e.user?.name || e.employeeCode,
            department: e.department,
            designation: e.designation,
            currentRate: e.dailyWageRates?.[0]?.ratePerDay ?? null,
        }));
        const token = crypto.randomBytes(24).toString('hex');
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
        const errorCount = issues.filter((i) => i.type === 'error').length;
        const warningCount = issues.filter((i) => i.type === 'warning').length;
        const scanResult = {
            token,
            periodKey,
            monthLabel,
            fileName,
            summary: {
                rowsInFile: rows.length,
                matchedCount: matched.length,
                notFoundCount: notFound.length,
                notWorkerCount: notWorkers.length,
                duplicateCount,
                invalidWageCount,
                missingWorkersCount: missingWorkers.length,
                errorCount,
                warningCount,
            },
            matched,
            notFound,
            notWorkers,
            missingWorkers,
            issues,
            expiresAt: expiresAt.toISOString(),
        };
        try {
            await prisma.bulkDailyWageUpload.create({
                data: {
                    companyId,
                    token,
                    uploadedById: uploadedById || null,
                    fileName,
                    periodKey,
                    status: 'scanned',
                    rowsInFile: rows.length,
                    matchedCount: matched.length,
                    missingCount: missingWorkers.length,
                    notInSystemCount: notFound.length,
                    notWorkerCount: notWorkers.length,
                    errorCount,
                    payloadJson: JSON.stringify(scanResult),
                    expiresAt,
                },
            });
        }
        catch (err) {
            if (isSchemaNotPatchedError(err)) {
                throw new Error('Daily wage database tables are not yet patched. Run the schema patch SQL first.');
            }
            throw err;
        }
        // Ensure policy is read if needed (keeps CompanyPolicy warmed)
        await CompanyPolicyService.getWorkerPolicy(companyId);
        return scanResult;
    }
    /**
     * Atomically applies a scanned daily wage upload by token, writing DailyWageRate +
     * DailyWageAdjustment before/after rows and an AuditLog entry. Blocks double-apply and expired tokens.
     */
    static async applyBulkUpload(companyId, token, actor) {
        const upload = await prisma.bulkDailyWageUpload.findFirst({
            where: { companyId, token },
        });
        if (!upload) {
            throw new Error('UPLOAD_TOKEN_NOT_FOUND');
        }
        if (upload.status === 'applied') {
            throw new Error('UPLOAD_ALREADY_APPLIED');
        }
        if (new Date() > new Date(upload.expiresAt)) {
            await prisma.bulkDailyWageUpload.update({
                where: { id: upload.id },
                data: { status: 'expired' },
            }).catch(() => { });
            throw new Error('UPLOAD_TOKEN_EXPIRED');
        }
        const parsed = JSON.parse(upload.payloadJson || '{}');
        const matched = Array.isArray(parsed.matched) ? parsed.matched : [];
        const periodKey = upload.periodKey;
        if (matched.length === 0) {
            throw new Error('NO_VALID_MATCHED_ROWS');
        }
        const empIds = matched.map((m) => m.employeeId);
        const [paidSlips, currentEmps, currentRates] = await Promise.all([
            prisma.payslip.findMany({
                where: {
                    companyId,
                    employeeId: { in: empIds },
                    status: 'paid',
                    OR: [{ periodKey }, { month: formatPeriodKeyToMonthLabel(periodKey) }],
                },
                select: { employeeId: true },
            }),
            prisma.employee.findMany({
                where: { companyId, id: { in: empIds } },
                include: { payTypeHistories: true },
            }),
            prisma.dailyWageRate.findMany({
                where: { companyId, periodKey, employeeId: { in: empIds } },
            }),
        ]);
        const paidEmpIds = new Set(paidSlips.map((p) => p.employeeId));
        const empById = new Map(currentEmps.map((e) => [e.id, e]));
        const rateByEmpId = new Map(currentRates.map((r) => [r.employeeId, r.ratePerDay]));
        let appliedCount = 0;
        let skippedPaidCount = 0;
        let skippedNotWorkerCount = 0;
        await prisma.$transaction(async (tx) => {
            for (const row of matched) {
                const emp = empById.get(row.employeeId);
                if (!emp || resolveEffectivePayTypeForMonth(emp, periodKey) !== 'daily_wage') {
                    skippedNotWorkerCount++;
                    continue;
                }
                if (paidEmpIds.has(row.employeeId)) {
                    skippedPaidCount++;
                    continue;
                }
                const beforeRate = rateByEmpId.has(row.employeeId) ? rateByEmpId.get(row.employeeId) : null;
                await tx.dailyWageRate.upsert({
                    where: {
                        employeeId_periodKey: { employeeId: row.employeeId, periodKey },
                    },
                    create: {
                        companyId,
                        employeeId: row.employeeId,
                        periodKey,
                        ratePerDay: row.newRate,
                        setById: actor?.id || null,
                    },
                    update: {
                        ratePerDay: row.newRate,
                        setById: actor?.id || null,
                    },
                });
                await tx.dailyWageAdjustment.create({
                    data: {
                        companyId,
                        employeeId: row.employeeId,
                        periodKey,
                        source: 'bulk_upload',
                        beforeRate,
                        afterRate: row.newRate,
                        bulkUploadId: upload.id,
                        reason: `Bulk daily wage upload (${upload.fileName})`,
                        changedById: actor?.id || null,
                    },
                });
                appliedCount++;
            }
            await tx.bulkDailyWageUpload.update({
                where: { id: upload.id },
                data: { status: 'applied', appliedAt: new Date() },
            });
            await AuditService.record({
                tx,
                companyId,
                actor: actor ? { id: actor.id, email: actor.email || '' } : undefined,
                event: 'daily_wage.bulk_upload_applied',
                category: 'payroll',
                action: 'bulk_upload_apply',
                summary: `Applied bulk daily wages for ${periodKey}: ${appliedCount} updated, ${skippedPaidCount} paid-locked, ${skippedNotWorkerCount} non-worker skipped`,
                result: 'success',
                source: 'ui',
                payload: {
                    uploadId: upload.id,
                    periodKey,
                    appliedCount,
                    skippedPaidCount,
                    skippedNotWorkerCount,
                },
            });
        });
        return { periodKey, appliedCount, skippedPaidCount, skippedNotWorkerCount };
    }
}
