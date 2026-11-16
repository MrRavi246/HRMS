import crypto from 'crypto';
import xlsx from 'xlsx';
import { prisma } from '../config/prisma.js';
import { assertBalanceInvariant } from '../utils/balanceInvariant.js';
export class BulkLeaveUploadService {
    /**
     * Helper to normalize headers
     */
    static normalizeHeader(val) {
        if (!val)
            return '';
        return String(val).toLowerCase().replace(/[\s_\-\.\*\/]+/g, ' ').trim();
    }
    /**
     * Parses number cleanly
     */
    static parseNumber(val) {
        if (val === undefined || val === null || val === '')
            return 0;
        const cleaned = String(val).replace(/[^0-9\.\-]/g, '');
        const num = parseFloat(cleaned);
        return isNaN(num) ? 0 : Math.round(num * 10) / 10;
    }
    /**
     * Generates downloadable Excel template with active employees pre-filled.
     */
    static async generateTemplate(companyId) {
        const currentYear = new Date().getFullYear();
        const employees = await prisma.employee.findMany({
            where: { companyId, status: { in: ['active', 'probation', 'on_leave'] } },
            include: {
                user: { select: { name: true } },
                leaveBalances: {
                    where: { year: currentYear },
                    orderBy: { createdAt: 'desc' },
                },
            },
            orderBy: { employeeCode: 'asc' },
        });
        const dataRows = employees.map((emp) => {
            const bal = emp.leaveBalances[0];
            const allocated = bal?.allocated ?? 0;
            const used = bal?.used ?? 0;
            const pending = bal?.pending ?? 0;
            const balance = bal?.remaining ?? Math.max(0, allocated - used - pending);
            return {
                'Employee Code': emp.employeeCode || '',
                'Employee Name': emp.user?.name || '',
                'Department': emp.department || '',
                'Current Allocated': allocated,
                'Current Used': used,
                'Current Pending': pending,
                'Current Balance': balance,
                'New Used Leaves': '',
                'New Balance Leaves': '',
                'Adjustment Reason': '',
            };
        });
        const worksheet = xlsx.utils.json_to_sheet(dataRows);
        worksheet['!cols'] = [
            { wch: 16 }, // Employee Code
            { wch: 25 }, // Employee Name
            { wch: 20 }, // Department
            { wch: 18 }, // Current Allocated
            { wch: 14 }, // Current Used
            { wch: 16 }, // Current Pending
            { wch: 16 }, // Current Balance
            { wch: 18 }, // New Used Leaves
            { wch: 20 }, // New Balance Leaves
            { wch: 30 }, // Adjustment Reason
        ];
        const workbook = xlsx.utils.book_new();
        xlsx.utils.book_append_sheet(workbook, worksheet, 'Leave Balances');
        return xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    }
    /**
     * Scans and parses uploaded .xlsx / .xls / .csv buffer.
     * Matches both standard template and client custom layouts (e.g. 'Full Name - Code', 'Used Leaves', 'Balance Leaves').
     */
    static async scanFile(options) {
        const { companyId, fileBuffer, fileName, mode = 'set_balance', uploadedById, defaultReason } = options;
        if (fileBuffer.length > 5 * 1024 * 1024) {
            throw new Error('File exceeds maximum size of 5MB');
        }
        const workbook = xlsx.read(fileBuffer, { type: 'buffer' });
        const firstSheetName = workbook.SheetNames[0];
        if (!firstSheetName) {
            throw new Error('Spreadsheet has no sheets');
        }
        const worksheet = workbook.Sheets[firstSheetName];
        const rawRows = xlsx.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
        if (rawRows.length < 2) {
            throw new Error('Uploaded file is empty or missing data rows');
        }
        // Detect header row index within first 10 rows
        let headerIdx = -1;
        let colMap = {};
        for (let r = 0; r < Math.min(10, rawRows.length); r++) {
            const row = rawRows[r];
            if (!Array.isArray(row))
                continue;
            const normRow = row.map(this.normalizeHeader);
            const codeIdx = normRow.findIndex((h) => ['employee code', 'emp code', 'code', 'emp id', 'id', 'full name code', 'name code'].some((k) => h.includes(k)));
            const usedIdx = normRow.findIndex((h) => ['used leaves', 'used leave', 'used', 'leaves used', 'availed'].some((k) => h.includes(k)));
            const balIdx = normRow.findIndex((h) => ['balance leaves', 'balance leave', 'balance', 'remaining leaves', 'remaining'].some((k) => h.includes(k)));
            if ((codeIdx !== -1 && (usedIdx !== -1 || balIdx !== -1)) || normRow.some((h) => h.includes('balance') || h.includes('leave'))) {
                headerIdx = r;
                normRow.forEach((header, idx) => {
                    if (['employee code', 'emp code', 'code', 'emp id', 'id'].some((k) => header.includes(k)))
                        colMap.code = idx;
                    if (['full name code', 'name code'].some((k) => header.includes(k)))
                        colMap.fullNameCode = idx;
                    if (['employee name', 'emp name', 'name', 'full name', 'staff name'].some((k) => header.includes(k)) && colMap.fullNameCode !== idx)
                        colMap.name = idx;
                    if (['new used leaves', 'used leaves', 'used leave', 'used', 'leaves used'].some((k) => header.includes(k)))
                        colMap.used = idx;
                    if (['new balance leaves', 'balance leaves', 'balance leave', 'balance', 'remaining leaves', 'remaining'].some((k) => header.includes(k)))
                        colMap.balance = idx;
                    if (['allocated leaves', 'allocated', 'total leaves'].some((k) => header.includes(k)))
                        colMap.allocated = idx;
                    if (['reason', 'remarks', 'comment', 'adjustment reason'].some((k) => header.includes(k)))
                        colMap.reason = idx;
                });
                break;
            }
        }
        if (headerIdx === -1) {
            throw new Error('Could not detect valid headers in uploaded file. Please ensure sheet includes Employee Code (or Name - Code) and Used/Balance columns.');
        }
        // Query active employees and leave balances in company
        const currentYear = new Date().getFullYear();
        const employees = await prisma.employee.findMany({
            where: { companyId },
            include: {
                user: { select: { name: true } },
                leaveBalances: {
                    where: { year: currentYear },
                    orderBy: { createdAt: 'desc' },
                },
            },
        });
        // Build lookup maps for robust matching
        const empByCode = new Map();
        const empByNumCode = new Map();
        const empByName = new Map();
        for (const emp of employees) {
            if (emp.employeeCode) {
                const rawCode = emp.employeeCode.trim().toLowerCase();
                empByCode.set(rawCode, emp);
                const parsedNum = parseInt(rawCode, 10);
                if (!isNaN(parsedNum)) {
                    empByNumCode.set(parsedNum, emp);
                }
            }
            if (emp.user?.name) {
                empByName.set(emp.user.name.trim().toLowerCase(), emp);
            }
        }
        const matched = [];
        const unmatched = [];
        let warningCount = 0;
        for (let r = headerIdx + 1; r < rawRows.length; r++) {
            const row = rawRows[r];
            if (!Array.isArray(row) || row.every((c) => c === '' || c === undefined || c === null)) {
                continue;
            }
            let rawCode = '';
            let rawName = '';
            if (colMap.fullNameCode !== undefined && row[colMap.fullNameCode]) {
                const combined = String(row[colMap.fullNameCode]).trim();
                // E.g. "Ravi Sharma - 100" or "Amit Kumar - 07"
                if (combined.includes('-')) {
                    const parts = combined.split('-');
                    rawCode = parts.pop()?.trim() || '';
                    rawName = parts.join('-').trim();
                }
                else {
                    rawCode = combined;
                }
            }
            if (colMap.code !== undefined && row[colMap.code]) {
                rawCode = String(row[colMap.code]).trim();
            }
            if (colMap.name !== undefined && row[colMap.name]) {
                rawName = String(row[colMap.name]).trim();
            }
            if (!rawCode && !rawName)
                continue;
            // Find matching employee
            let matchedEmp = undefined;
            if (rawCode) {
                matchedEmp = empByCode.get(rawCode.toLowerCase());
                if (!matchedEmp) {
                    const numCode = parseInt(rawCode, 10);
                    if (!isNaN(numCode)) {
                        matchedEmp = empByNumCode.get(numCode);
                    }
                }
            }
            if (!matchedEmp && rawName) {
                matchedEmp = empByName.get(rawName.toLowerCase());
            }
            const fileUsed = colMap.used !== undefined && row[colMap.used] !== '' ? this.parseNumber(row[colMap.used]) : undefined;
            const fileBalance = colMap.balance !== undefined && row[colMap.balance] !== '' ? this.parseNumber(row[colMap.balance]) : undefined;
            const rowReason = colMap.reason !== undefined && row[colMap.reason] ? String(row[colMap.reason]).trim() : defaultReason || 'Bulk leave upload';
            if (!matchedEmp) {
                unmatched.push({
                    rowNumber: r + 1,
                    rawCode,
                    rawName,
                    used: fileUsed,
                    balance: fileBalance,
                    reason: 'Employee code or name not found in active company staff',
                });
                continue;
            }
            // Existing balance
            const existingBal = matchedEmp.leaveBalances[0];
            const beforeAllocated = existingBal?.allocated ?? 0;
            const beforeUsed = existingBal?.used ?? 0;
            const beforePending = existingBal?.pending ?? 0;
            const beforeRemaining = existingBal?.remaining ?? Math.max(0, beforeAllocated - beforeUsed - beforePending);
            let afterAllocated = beforeAllocated;
            let afterUsed = beforeUsed;
            const afterPending = beforePending;
            let afterRemaining = beforeRemaining;
            let delta = 0;
            const warnings = [];
            if (mode === 'set_balance') {
                if (fileUsed !== undefined)
                    afterUsed = fileUsed;
                if (fileBalance !== undefined)
                    afterRemaining = fileBalance;
                // Invariant: remaining = allocated - used - pending => allocated = used + pending + remaining
                afterAllocated = Math.round((afterUsed + afterPending + afterRemaining) * 10) / 10;
                delta = Math.round((afterRemaining - beforeRemaining) * 10) / 10;
            }
            else {
                // Adjust mode: fileBalance represents delta to remaining/allocated
                delta = fileBalance !== undefined ? fileBalance : 0;
                afterAllocated = Math.round((beforeAllocated + delta) * 10) / 10;
                afterRemaining = Math.round((beforeRemaining + delta) * 10) / 10;
            }
            if (afterRemaining < 0) {
                warnings.push(`Warning: Balance will become negative (${afterRemaining})`);
                warningCount++;
            }
            matched.push({
                rowNumber: r + 1,
                employeeId: matchedEmp.id,
                employeeCode: matchedEmp.employeeCode || '',
                employeeName: matchedEmp.user?.name || '',
                department: matchedEmp.department || '',
                leaveBalanceId: existingBal?.id || '',
                beforeAllocated,
                beforeUsed,
                beforePending,
                beforeRemaining,
                afterAllocated,
                afterUsed,
                afterPending,
                afterRemaining,
                delta,
                reason: rowReason,
                warnings,
            });
        }
        // Generate staging token valid for 1 hour
        const token = crypto.randomBytes(16).toString('hex');
        const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
        await prisma.bulkLeaveUpload.create({
            data: {
                companyId,
                token,
                fileName,
                uploadedBy: uploadedById,
                status: 'scanned',
                mode,
                asOfDate: new Date(),
                rowsJson: JSON.stringify(matched),
                totalRows: matched.length + unmatched.length,
                matchedCount: matched.length,
                unmatchedCount: unmatched.length,
                warningCount,
                expiresAt,
            },
        });
        return {
            token,
            fileName,
            mode,
            totalRows: matched.length + unmatched.length,
            matchedCount: matched.length,
            unmatchedCount: unmatched.length,
            warningCount,
            expiresAt: expiresAt.toISOString(),
            matched,
            unmatched,
        };
    }
    /**
     * Applies staged bulk upload token atomically with LeaveAdjustment records and AuditLog.
     */
    static async applyUpload(options) {
        const { companyId, token, appliedById } = options;
        const staged = await prisma.bulkLeaveUpload.findFirst({
            where: { companyId, token },
        });
        if (!staged) {
            throw new Error('STAGING_TOKEN_NOT_FOUND: Upload staging session not found');
        }
        if (staged.status === 'applied') {
            throw new Error('UPLOAD_ALREADY_APPLIED: This upload batch has already been applied');
        }
        if (new Date() > staged.expiresAt) {
            throw new Error('UPLOAD_SESSION_EXPIRED: Staging session has expired. Please re-upload the file.');
        }
        const rows = JSON.parse(staged.rowsJson || '[]');
        const currentYear = new Date().getFullYear();
        const result = await prisma.$transaction(async (tx) => {
            let appliedCount = 0;
            for (const row of rows) {
                let balId = row.leaveBalanceId;
                let existingBal = null;
                if (balId) {
                    existingBal = await tx.leaveBalance.findUnique({ where: { id: balId } });
                }
                if (!existingBal) {
                    existingBal = await tx.leaveBalance.findFirst({
                        where: {
                            employeeId: row.employeeId,
                            year: currentYear,
                        },
                        orderBy: { createdAt: 'desc' },
                    });
                }
                if (existingBal) {
                    balId = existingBal.id;
                    const updatedBal = await tx.leaveBalance.update({
                        where: { id: balId },
                        data: {
                            allocated: row.afterAllocated,
                            used: row.afterUsed,
                            pending: row.afterPending,
                            remaining: row.afterRemaining,
                            updatedAt: new Date(),
                        },
                    });
                    assertBalanceInvariant(updatedBal, `Bulk Upload Update Balance ${row.employeeCode}`);
                }
                else {
                    const createdBal = await tx.leaveBalance.create({
                        data: {
                            companyId,
                            employeeId: row.employeeId,
                            type: 'LEAVE',
                            name: 'Monthly Leave (1.5 Days/Mo)',
                            allocated: row.afterAllocated,
                            used: row.afterUsed,
                            pending: row.afterPending,
                            remaining: row.afterRemaining,
                            monthlyAccrual: 1.5,
                            year: currentYear,
                        },
                    });
                    balId = createdBal.id;
                    assertBalanceInvariant(createdBal, `Bulk Upload New Balance ${row.employeeCode}`);
                }
                // Create LeaveAdjustment record
                await tx.leaveAdjustment.create({
                    data: {
                        companyId,
                        employeeId: row.employeeId,
                        leaveBalanceId: balId,
                        type: 'bulk_upload',
                        mode: staged.mode,
                        beforeAllocated: row.beforeAllocated,
                        beforeUsed: row.beforeUsed,
                        beforePending: row.beforePending,
                        beforeRemaining: row.beforeRemaining,
                        afterAllocated: row.afterAllocated,
                        afterUsed: row.afterUsed,
                        afterPending: row.afterPending,
                        afterRemaining: row.afterRemaining,
                        delta: row.delta,
                        reason: row.reason || 'Bulk leave upload update',
                        asOfDate: staged.asOfDate,
                        bulkUploadId: staged.id,
                        createdById: appliedById,
                    },
                });
                appliedCount++;
            }
            // Mark staged upload as applied
            await tx.bulkLeaveUpload.update({
                where: { id: staged.id },
                data: {
                    status: 'applied',
                    appliedAt: new Date(),
                },
            });
            // Write audit log
            await tx.auditLog.create({
                data: {
                    companyId,
                    userId: appliedById,
                    event: 'BULK_LEAVE_UPLOAD_APPLIED',
                    payload: {
                        fileName: staged.fileName,
                        appliedCount,
                        mode: staged.mode,
                        uploadId: staged.id,
                    },
                },
            });
            return { appliedCount };
        });
        return result;
    }
    /**
     * Single employee manual balance adjustment.
     */
    static async adjustSingleEmployee(options) {
        const { companyId, employeeId, mode, newAllocated, newUsed, newRemaining, delta = 0, reason, createdById } = options;
        if (!reason || reason.trim().length < 3) {
            throw new Error('A mandatory reason (at least 3 characters) is required for manual balance adjustments.');
        }
        const currentYear = new Date().getFullYear();
        const balance = await prisma.leaveBalance.findFirst({
            where: { companyId, employeeId, year: currentYear },
            orderBy: { createdAt: 'desc' },
        });
        const beforeAllocated = balance?.allocated ?? 0;
        const beforeUsed = balance?.used ?? 0;
        const beforePending = balance?.pending ?? 0;
        const beforeRemaining = balance?.remaining ?? Math.max(0, beforeAllocated - beforeUsed - beforePending);
        let afterAllocated = beforeAllocated;
        let afterUsed = beforeUsed;
        const afterPending = beforePending;
        let afterRemaining = beforeRemaining;
        let effectiveDelta = delta;
        if (mode === 'set_balance') {
            afterUsed = newUsed !== undefined ? Math.round(newUsed * 10) / 10 : beforeUsed;
            afterRemaining = newRemaining !== undefined ? Math.round(newRemaining * 10) / 10 : beforeRemaining;
            // Invariant: remaining = allocated - used - pending => allocated = used + pending + remaining
            afterAllocated = Math.round((afterUsed + afterPending + afterRemaining) * 10) / 10;
            effectiveDelta = Math.round((afterRemaining - beforeRemaining) * 10) / 10;
        }
        else {
            // Adjust mode (+ or - delta days)
            effectiveDelta = Math.round(delta * 10) / 10;
            afterAllocated = Math.round((beforeAllocated + effectiveDelta) * 10) / 10;
            afterRemaining = Math.round((beforeRemaining + effectiveDelta) * 10) / 10;
        }
        const result = await prisma.$transaction(async (tx) => {
            let balId = balance?.id;
            let existingBal = balance;
            if (!existingBal) {
                existingBal = await tx.leaveBalance.findFirst({
                    where: { employeeId, year: currentYear },
                    orderBy: { createdAt: 'desc' },
                });
            }
            if (existingBal) {
                balId = existingBal.id;
                const updatedBal = await tx.leaveBalance.update({
                    where: { id: balId },
                    data: {
                        allocated: afterAllocated,
                        used: afterUsed,
                        pending: afterPending,
                        remaining: afterRemaining,
                        updatedAt: new Date(),
                    },
                });
                assertBalanceInvariant(updatedBal, `Manual Adjust Update Balance ${employeeId}`);
            }
            else {
                const createdBal = await tx.leaveBalance.create({
                    data: {
                        companyId,
                        employeeId,
                        type: 'LEAVE',
                        name: 'Monthly Leave (1.5 Days/Mo)',
                        allocated: afterAllocated,
                        used: afterUsed,
                        pending: afterPending,
                        remaining: afterRemaining,
                        monthlyAccrual: 1.5,
                        year: currentYear,
                    },
                });
                balId = createdBal.id;
                assertBalanceInvariant(createdBal, `Manual Adjust New Balance ${employeeId}`);
            }
            // Record adjustment log
            const adjustment = await tx.leaveAdjustment.create({
                data: {
                    companyId,
                    employeeId,
                    leaveBalanceId: balId,
                    type: 'manual',
                    mode,
                    beforeAllocated,
                    beforeUsed,
                    beforePending,
                    beforeRemaining,
                    afterAllocated,
                    afterUsed,
                    afterPending,
                    afterRemaining,
                    delta: effectiveDelta,
                    reason,
                    asOfDate: new Date(),
                    createdById,
                },
            });
            // Audit log
            await tx.auditLog.create({
                data: {
                    companyId,
                    userId: createdById,
                    event: 'LEAVE_BALANCE_MANUALLY_ADJUSTED',
                    payload: {
                        employeeId,
                        before: { allocated: beforeAllocated, used: beforeUsed, remaining: beforeRemaining },
                        after: { allocated: afterAllocated, used: afterUsed, remaining: afterRemaining },
                        delta: effectiveDelta,
                        reason,
                        balanceId: balId,
                    },
                },
            });
            return adjustment;
        });
        return result;
    }
    /**
     * Get history of leave adjustments for audit and transparency.
     */
    static async getAdjustments(companyId, options) {
        const where = { companyId };
        if (options?.employeeId)
            where.employeeId = options.employeeId;
        if (options?.type)
            where.type = options.type;
        const adjustments = await prisma.leaveAdjustment.findMany({
            where,
            include: {
                employee: {
                    select: {
                        employeeCode: true,
                        department: true,
                        user: { select: { name: true, email: true } },
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
            take: options?.limit || 100,
        });
        return adjustments.map((a) => ({
            id: a.id,
            employeeId: a.employeeId,
            employeeCode: a.employee.employeeCode,
            employeeName: a.employee.user?.name || 'Staff Member',
            department: a.employee.department,
            type: a.type,
            mode: a.mode,
            beforeAllocated: a.beforeAllocated,
            beforeUsed: a.beforeUsed,
            beforePending: a.beforePending,
            beforeRemaining: a.beforeRemaining,
            afterAllocated: a.afterAllocated,
            afterUsed: a.afterUsed,
            afterPending: a.afterPending,
            afterRemaining: a.afterRemaining,
            delta: a.delta,
            reason: a.reason,
            asOfDate: a.asOfDate.toISOString().split('T')[0],
            createdAt: a.createdAt.toISOString(),
            createdById: a.createdById,
        }));
    }
}
