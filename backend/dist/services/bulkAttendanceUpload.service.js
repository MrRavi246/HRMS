import crypto from 'crypto';
import xlsx from 'xlsx';
import { prisma } from '../config/prisma.js';
import { AuditService } from './audit.service.js';
import { isEmployedOn } from '../utils/employmentWindow.js';
const ALIASES = {
    employeeCode: [
        'employee code',
        'employeecode',
        'code',
        'emp code',
        'emp_code',
        'empcode',
        'id',
        'staff code',
        'worker code',
        'employee id',
        'empid',
    ],
    date: [
        'attendance date',
        'attendancedate',
        'date',
        'work date',
        'workdate',
        'attendance_date',
        'att date',
        'punch date',
    ],
    status: [
        'attendance status',
        'attendancestatus',
        'status',
        'state',
        'att status',
        'presence',
    ],
    employeeName: [
        'employee name',
        'employeename',
        'name',
        'emp name',
        'staff name',
        'worker name',
        'full name',
    ],
    punchIn: [
        'check in',
        'checkin',
        'punch in',
        'punchin',
        'in time',
        'intime',
        'clock in',
        'clockin',
        'in',
        'arrival',
    ],
    punchOut: [
        'check out',
        'checkout',
        'punch out',
        'punchout',
        'out time',
        'outtime',
        'clock out',
        'clockout',
        'out',
        'departure',
    ],
    breakMinutes: [
        'break minutes',
        'break',
        'break min',
        'break_minutes',
        'lunch minutes',
        'lunch',
        'lunch min',
    ],
    remarks: [
        'remarks',
        'remark',
        'notes',
        'note',
        'comments',
        'comment',
        'reason',
    ],
};
const VALID_STATUSES = {
    present: 'present',
    p: 'present',
    absent: 'absent',
    a: 'absent',
    'half day': 'half_day',
    half_day: 'half_day',
    'half-day': 'half_day',
    halfday: 'half_day',
    hd: 'half_day',
    late: 'late',
    l: 'late',
    'on leave': 'on_leave',
    on_leave: 'on_leave',
    leave: 'on_leave',
    holiday: 'holiday',
    h: 'holiday',
    'weekly off': 'weekly_off',
    weekly_off: 'weekly_off',
    weekoff: 'weekly_off',
    wo: 'weekly_off',
    off: 'weekly_off',
};
export function isRecordManuallyProtected(record) {
    if (!record)
        return false;
    if (record.isManualOverride === true)
        return true;
    if (record.source === 'manual')
        return true;
    if (record.regularizationStatus === 'approved')
        return true;
    if (typeof record.location === 'string' && record.location.includes('Manual Override'))
        return true;
    if (record.approvedById && record.regularizationReason)
        return true;
    return false;
}
export class BulkAttendanceUploadService {
    /**
     * Normalize a header string for tolerant comparison
     */
    static normalizeHeader(val) {
        if (val === undefined || val === null)
            return '';
        return String(val).toLowerCase().replace(/[\s_\-\.\*\/]+/g, ' ').trim();
    }
    /**
     * Automatically locate header row index in the first 10 rows
     */
    static detectHeaderRowIndex(rawRows) {
        const maxSearch = Math.min(10, rawRows.length);
        for (let r = 0; r < maxSearch; r++) {
            const row = rawRows[r];
            if (!Array.isArray(row) || row.length === 0)
                continue;
            const columnMap = {};
            row.forEach((cell, colIdx) => {
                const norm = this.normalizeHeader(cell);
                if (!norm)
                    return;
                for (const [canonicalField, aliasList] of Object.entries(ALIASES)) {
                    if (columnMap[canonicalField] === undefined) {
                        if (aliasList.includes(norm) || norm.startsWith(canonicalField.toLowerCase())) {
                            columnMap[canonicalField] = colIdx;
                            break;
                        }
                    }
                }
            });
            // Valid header requires at least employeeCode and date or status
            if (columnMap.employeeCode !== undefined && (columnMap.date !== undefined || columnMap.status !== undefined)) {
                return { headerIndex: r, columnMap };
            }
        }
        return { headerIndex: -1, columnMap: {} };
    }
    /**
     * Parse various date representations into YYYY-MM-DD
     */
    static parseDateString(raw) {
        if (raw === undefined || raw === null || raw === '') {
            return { dateStr: '', error: 'Attendance date is required' };
        }
        // 1. JavaScript Date object
        if (raw instanceof Date && !isNaN(raw.getTime())) {
            const year = raw.getFullYear();
            const month = String(raw.getMonth() + 1).padStart(2, '0');
            const day = String(raw.getDate()).padStart(2, '0');
            return { dateStr: `${year}-${month}-${day}` };
        }
        // 2. Excel serial number (days since 1900-01-01)
        if (typeof raw === 'number' && raw > 30000 && raw < 80000) {
            const utcDays = Math.floor(raw - 25569);
            const utcValue = utcDays * 86400 * 1000;
            const dateInfo = new Date(utcValue);
            const year = dateInfo.getUTCFullYear();
            const month = String(dateInfo.getUTCMonth() + 1).padStart(2, '0');
            const day = String(dateInfo.getUTCDate()).padStart(2, '0');
            return { dateStr: `${year}-${month}-${day}` };
        }
        const str = String(raw).trim();
        // 3. YYYY-MM-DD or YYYY/MM/DD
        const isoMatch = str.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
        if (isoMatch) {
            const year = isoMatch[1];
            const month = isoMatch[2].padStart(2, '0');
            const day = isoMatch[3].padStart(2, '0');
            return { dateStr: `${year}-${month}-${day}` };
        }
        // 4. DD/MM/YYYY or DD-MM-YYYY
        const dmyMatch = str.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
        if (dmyMatch) {
            const day = dmyMatch[1].padStart(2, '0');
            const month = dmyMatch[2].padStart(2, '0');
            const year = dmyMatch[3];
            return { dateStr: `${year}-${month}-${day}` };
        }
        // 5. Fallback Date.parse
        const parsed = new Date(str);
        if (!isNaN(parsed.getTime())) {
            const year = parsed.getFullYear();
            const month = String(parsed.getMonth() + 1).padStart(2, '0');
            const day = String(parsed.getDate()).padStart(2, '0');
            return { dateStr: `${year}-${month}-${day}` };
        }
        return { dateStr: '', error: `Invalid date format: "${str}". Please use YYYY-MM-DD or DD/MM/YYYY.` };
    }
    /**
     * Parse status string to canonical status
     */
    static parseStatus(raw) {
        if (raw === undefined || raw === null || raw === '') {
            return { status: '', error: 'Status is required' };
        }
        const str = String(raw).toLowerCase().trim();
        const mapped = VALID_STATUSES[str];
        if (mapped) {
            return { status: mapped };
        }
        return {
            status: '',
            error: `Unsupported attendance status: "${raw}". Permitted values: Present, Absent, Half Day, Late, On Leave, Holiday, Weekly Off.`,
        };
    }
    /**
     * Parse time string to clean HH:MM format
     */
    static parseTime(raw) {
        if (raw === undefined || raw === null || raw === '' || raw === '--:--') {
            return null;
        }
        // Excel fraction of day (e.g. 0.375 for 09:00)
        if (typeof raw === 'number' && raw >= 0 && raw < 1) {
            const totalMinutes = Math.round(raw * 24 * 60);
            const hours = Math.floor(totalMinutes / 60);
            const minutes = totalMinutes % 60;
            return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
        }
        const str = String(raw).trim();
        // 12-hour format e.g. 09:00 AM or 6:30 PM
        const match12 = str.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?$/i);
        if (match12) {
            let hours = parseInt(match12[1], 10);
            const minutes = match12[2];
            const meridiem = match12[3]?.toLowerCase();
            if (meridiem === 'pm' && hours < 12)
                hours += 12;
            if (meridiem === 'am' && hours === 12)
                hours = 0;
            if (hours >= 0 && hours <= 23 && parseInt(minutes, 10) <= 59) {
                return `${String(hours).padStart(2, '0')}:${minutes}`;
            }
        }
        // 24-hour format e.g. 18:30
        const match24 = str.match(/^(\d{1,2}):(\d{2})$/);
        if (match24) {
            const hours = parseInt(match24[1], 10);
            const minutes = match24[2];
            if (hours >= 0 && hours <= 23 && parseInt(minutes, 10) <= 59) {
                return `${String(hours).padStart(2, '0')}:${minutes}`;
            }
        }
        return str; // Fallback to raw string if recognized
    }
    /**
     * Calculate duration string between two times
     */
    static calculateDuration(inTime, outTime, status) {
        if (!inTime || !outTime) {
            if (status === 'absent' || status === 'holiday' || status === 'weekly_off')
                return '0 hrs';
            if (status === 'half_day')
                return '4.5 hrs';
            if (status === 'present' || status === 'late')
                return '9 hrs';
            return '0 hrs';
        }
        const parseToMin = (t) => {
            const clean = (t || '').trim();
            const m12 = clean.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i);
            if (m12) {
                let h = parseInt(m12[1], 10);
                const m = parseInt(m12[2], 10);
                if (m12[3].toUpperCase() === 'PM' && h !== 12)
                    h += 12;
                if (m12[3].toUpperCase() === 'AM' && h === 12)
                    h = 0;
                return h * 60 + m;
            }
            const m24 = clean.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
            if (m24) {
                return parseInt(m24[1], 10) * 60 + parseInt(m24[2], 10);
            }
            return 0;
        };
        const inMin = parseToMin(inTime);
        const outMin = parseToMin(outTime);
        let diff = outMin - inMin;
        if (diff < 0)
            diff += 24 * 60; // Next-day rollover
        const hrs = Math.floor(diff / 60);
        const mins = diff % 60;
        if (mins === 0)
            return `${hrs} hrs`;
        return `${hrs} hrs ${mins} mins`;
    }
    /**
     * Today in IST Date object
     */
    static getISTDate(date = new Date()) {
        const istOffset = 5.5 * 60 * 60 * 1000;
        const utc = date.getTime() + date.getTimezoneOffset() * 60000;
        const istTime = new Date(utc + istOffset);
        return new Date(Date.UTC(istTime.getFullYear(), istTime.getMonth(), istTime.getDate(), 0, 0, 0, 0));
    }
    /**
     * Endpoint 1: Scan and reconcile uploaded spreadsheet
     */
    static async scanFile(companyId, buffer, fileName, policy = 'protect_manual', actorUserId) {
        let workbook;
        try {
            workbook = xlsx.read(buffer, { type: 'buffer', cellDates: true });
        }
        catch (err) {
            throw new Error(`Failed to read spreadsheet file: ${err.message || 'Corrupted or unreadable format'}`);
        }
        if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
            throw new Error('Spreadsheet has no sheets to process.');
        }
        const parsedRows = [];
        const parseIssues = [];
        // Search across sheets for attendance data
        for (const sheetName of workbook.SheetNames) {
            // Skip instructions sheets
            if (sheetName.toLowerCase().includes('instruction') || sheetName.toLowerCase().includes('guideline')) {
                continue;
            }
            const sheet = workbook.Sheets[sheetName];
            const rawRows = xlsx.utils.sheet_to_json(sheet, {
                header: 1,
                defval: '',
                blankrows: false,
            });
            if (!rawRows || rawRows.length < 2)
                continue;
            const { headerIndex, columnMap } = this.detectHeaderRowIndex(rawRows);
            if (headerIndex === -1)
                continue;
            for (let r = headerIndex + 1; r < rawRows.length; r++) {
                const row = rawRows[r];
                if (!Array.isArray(row) || row.every((c) => c === '' || c === undefined || c === null)) {
                    continue;
                }
                const rawCode = String(row[columnMap.employeeCode] || '').trim();
                if (!rawCode || rawCode.startsWith('#')) {
                    continue; // Skip comment/example rows
                }
                const rawDate = columnMap.date !== undefined ? row[columnMap.date] : '';
                const rawStatus = columnMap.status !== undefined ? row[columnMap.status] : '';
                const rawName = columnMap.employeeName !== undefined ? String(row[columnMap.employeeName] || '').trim() : undefined;
                const rawIn = columnMap.punchIn !== undefined ? row[columnMap.punchIn] : undefined;
                const rawOut = columnMap.punchOut !== undefined ? row[columnMap.punchOut] : undefined;
                const rawBreak = columnMap.breakMinutes !== undefined ? row[columnMap.breakMinutes] : undefined;
                const rawRemarks = columnMap.remarks !== undefined ? String(row[columnMap.remarks] || '').trim() : undefined;
                const dateParse = this.parseDateString(rawDate);
                const statusParse = this.parseStatus(rawStatus);
                let rowError;
                if (dateParse.error) {
                    rowError = dateParse.error;
                }
                else if (statusParse.error) {
                    rowError = statusParse.error;
                }
                parsedRows.push({
                    sheetName,
                    rowNumber: r + 1,
                    rawCode,
                    employeeCode: rawCode,
                    rawDate,
                    dateStr: dateParse.dateStr,
                    rawStatus: String(rawStatus),
                    normalizedStatus: statusParse.status,
                    employeeName: rawName,
                    punchIn: this.parseTime(rawIn),
                    punchOut: this.parseTime(rawOut),
                    lunchMinutes: typeof rawBreak === 'number' ? rawBreak : rawBreak ? parseInt(String(rawBreak), 10) : null,
                    remarks: rawRemarks || null,
                    parseError: rowError,
                });
            }
        }
        if (parsedRows.length === 0) {
            throw new Error('No valid attendance rows found in the uploaded file. Please ensure your spreadsheet has headers like "Employee Code", "Attendance Date", and "Status".');
        }
        if (parsedRows.length > 5000) {
            throw new Error(`File exceeds maximum limit of 5,000 rows (found ${parsedRows.length} rows). Please upload in smaller batches.`);
        }
        // Load registered company employees
        const dbEmployees = await prisma.employee.findMany({
            where: { companyId },
            include: {
                user: { select: { id: true, name: true, email: true, avatar: true } },
                lifecycleEvents: true,
            },
        });
        const empByCode = new Map();
        dbEmployees.forEach((e) => {
            empByCode.set(e.employeeCode.toLowerCase().trim(), e);
        });
        // Detect duplicate (employeeCode, date) combinations in file
        const codeDateCounts = new Map();
        parsedRows.forEach((r) => {
            if (r.employeeCode && r.dateStr) {
                const key = `${r.employeeCode.toLowerCase().trim()}_${r.dateStr}`;
                codeDateCounts.set(key, (codeDateCounts.get(key) || 0) + 1);
            }
        });
        // Extract all unique dates to load existing attendance
        const validDates = Array.from(new Set(parsedRows.filter((r) => r.dateStr).map((r) => r.dateStr)));
        const dateObjects = validDates.map((d) => new Date(d));
        const existingAttendances = await prisma.attendance.findMany({
            where: {
                companyId,
                date: { in: dateObjects },
            },
            select: {
                id: true,
                employeeId: true,
                date: true,
                status: true,
                punchIn: true,
                punchOut: true,
                workingHours: true,
                location: true,
                regularizationStatus: true,
                regularizationReason: true,
                approvedById: true,
                isManualOverride: true,
                manualModifiedAt: true,
                manualModifiedById: true,
                manualRemarks: true,
                source: true,
                updatedAt: true,
            },
        });
        // Map existing attendance by `employeeId_YYYY-MM-DD`
        const existingAttMap = new Map();
        existingAttendances.forEach((att) => {
            const year = att.date.getUTCFullYear();
            const month = String(att.date.getUTCMonth() + 1).padStart(2, '0');
            const day = String(att.date.getUTCDate()).padStart(2, '0');
            const dStr = `${year}-${month}-${day}`;
            existingAttMap.set(`${att.employeeId}_${dStr}`, att);
        });
        // Load actor user details for admin display
        const actorUserIds = Array.from(new Set(existingAttendances.map((a) => a.manualModifiedById || a.approvedById).filter(Boolean)));
        const adminUsers = actorUserIds.length > 0
            ? await prisma.user.findMany({
                where: { id: { in: actorUserIds } },
                select: { id: true, name: true },
            })
            : [];
        const adminUserMap = new Map();
        adminUsers.forEach((u) => adminUserMap.set(u.id, u.name));
        // Load locked/paid payslips for payroll constraint checks
        const targetMonthsYears = new Set();
        validDates.forEach((d) => {
            const dt = new Date(d);
            if (!isNaN(dt.getTime())) {
                const monthName = dt.toLocaleString('en-US', { month: 'long' });
                const year = dt.getFullYear();
                targetMonthsYears.add(`${monthName}_${year}`);
            }
        });
        const paidPayslips = await prisma.payslip.findMany({
            where: {
                companyId,
                status: 'paid',
            },
            select: {
                employeeId: true,
                month: true,
                year: true,
            },
        });
        const paidPayslipSet = new Set();
        paidPayslips.forEach((p) => {
            paidPayslipSet.add(`${p.employeeId}_${p.month}_${p.year}`);
        });
        const todayIst = this.getISTDate();
        const scanRows = [];
        const issues = [...parseIssues];
        for (const r of parsedRows) {
            const rowId = `${r.sheetName}_${r.rowNumber}`;
            const normCode = r.employeeCode.toLowerCase().trim();
            const dbEmp = empByCode.get(normCode);
            // Check parse errors
            if (r.parseError) {
                issues.push({
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    date: r.dateStr || 'N/A',
                    name: r.employeeName,
                    severity: 'error',
                    message: r.parseError,
                });
                scanRows.push({
                    id: rowId,
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    date: r.dateStr || 'N/A',
                    nameInFile: r.employeeName,
                    uploadedStatus: r.rawStatus || 'Invalid',
                    proposedStatus: 'Invalid',
                    classification: 'error_blocked',
                    isManuallyProtected: false,
                    decision: 'keep_manual',
                    reason: r.parseError,
                    warnings: [r.parseError],
                });
                continue;
            }
            // Check duplicate employee/date in file
            const dupKey = `${normCode}_${r.dateStr}`;
            if ((codeDateCounts.get(dupKey) || 0) > 1) {
                const dupMsg = `Duplicate entry for employee code "${r.employeeCode}" on date ${r.dateStr} in file.`;
                issues.push({
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    date: r.dateStr,
                    name: r.employeeName,
                    severity: 'error',
                    message: dupMsg,
                });
                scanRows.push({
                    id: rowId,
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    date: r.dateStr,
                    nameInFile: r.employeeName,
                    uploadedStatus: r.normalizedStatus,
                    proposedStatus: r.normalizedStatus,
                    classification: 'error_blocked',
                    isManuallyProtected: false,
                    decision: 'keep_manual',
                    reason: dupMsg,
                    warnings: [dupMsg],
                });
                continue;
            }
            // Check Employee not in system
            if (!dbEmp) {
                const notFoundMsg = `Employee code "${r.employeeCode}" does not match any registered employee in HRMS.`;
                issues.push({
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    date: r.dateStr,
                    name: r.employeeName,
                    severity: 'error',
                    message: notFoundMsg,
                });
                scanRows.push({
                    id: rowId,
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    date: r.dateStr,
                    nameInFile: r.employeeName,
                    uploadedStatus: r.normalizedStatus,
                    proposedStatus: r.normalizedStatus,
                    classification: 'employee_not_found',
                    isManuallyProtected: false,
                    decision: 'keep_manual',
                    reason: notFoundMsg,
                    warnings: [notFoundMsg],
                });
                continue;
            }
            // Check date bounds: Future dates
            const targetDate = new Date(r.dateStr);
            const normalizedTarget = isNaN(targetDate.getTime()) ? todayIst : this.getISTDate(targetDate);
            if (normalizedTarget.getTime() > todayIst.getTime()) {
                const futureMsg = `Cannot record or import attendance for future date ${r.dateStr}.`;
                issues.push({
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    date: r.dateStr,
                    name: dbEmp.user?.name || r.employeeName,
                    severity: 'error',
                    message: futureMsg,
                });
                scanRows.push({
                    id: rowId,
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    date: r.dateStr,
                    nameInFile: r.employeeName,
                    dbName: dbEmp.user?.name,
                    department: dbEmp.department,
                    designation: dbEmp.designation,
                    branch: dbEmp.branch,
                    employeeId: dbEmp.id,
                    uploadedStatus: r.normalizedStatus,
                    proposedStatus: r.normalizedStatus,
                    classification: 'error_blocked',
                    isManuallyProtected: false,
                    decision: 'keep_manual',
                    reason: futureMsg,
                    warnings: [futureMsg],
                });
                continue;
            }
            // Check employment lifecycle (joining and exit dates)
            if (!isEmployedOn(dbEmp, normalizedTarget)) {
                const exitMsg = `Cannot record attendance for employee "${dbEmp.user?.name}" (${r.employeeCode}) on ${r.dateStr}: outside active employment period (exit/joining date constraint).`;
                issues.push({
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    date: r.dateStr,
                    name: dbEmp.user?.name,
                    severity: 'error',
                    message: exitMsg,
                });
                scanRows.push({
                    id: rowId,
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    date: r.dateStr,
                    nameInFile: r.employeeName,
                    dbName: dbEmp.user?.name,
                    department: dbEmp.department,
                    designation: dbEmp.designation,
                    branch: dbEmp.branch,
                    employeeId: dbEmp.id,
                    uploadedStatus: r.normalizedStatus,
                    proposedStatus: r.normalizedStatus,
                    classification: 'error_blocked',
                    isManuallyProtected: false,
                    decision: 'keep_manual',
                    reason: exitMsg,
                    warnings: [exitMsg],
                });
                continue;
            }
            // Check payroll lock constraint
            const monthName = normalizedTarget.toLocaleString('en-US', { month: 'long' });
            const year = normalizedTarget.getFullYear();
            if (paidPayslipSet.has(`${dbEmp.id}_${monthName}_${year}`)) {
                const lockMsg = `Attendance locked: Payroll for ${monthName} ${year} has already been paid and disbursed for this employee.`;
                issues.push({
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    date: r.dateStr,
                    name: dbEmp.user?.name,
                    severity: 'error',
                    message: lockMsg,
                });
                scanRows.push({
                    id: rowId,
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    date: r.dateStr,
                    nameInFile: r.employeeName,
                    dbName: dbEmp.user?.name,
                    department: dbEmp.department,
                    designation: dbEmp.designation,
                    branch: dbEmp.branch,
                    employeeId: dbEmp.id,
                    uploadedStatus: r.normalizedStatus,
                    proposedStatus: r.normalizedStatus,
                    classification: 'error_blocked',
                    isManuallyProtected: false,
                    decision: 'keep_manual',
                    reason: lockMsg,
                    warnings: [lockMsg],
                });
                continue;
            }
            // Existing record check
            const existing = existingAttMap.get(`${dbEmp.id}_${r.dateStr}`);
            const isManual = isRecordManuallyProtected(existing);
            const uploadedIn = r.punchIn || null;
            const uploadedOut = r.punchOut || null;
            const proposedIn = uploadedIn !== null ? uploadedIn : existing ? existing.punchIn : null;
            const proposedOut = uploadedOut !== null ? uploadedOut : existing ? existing.punchOut : null;
            const proposedHours = this.calculateDuration(proposedIn, proposedOut, r.normalizedStatus);
            const warnings = [];
            if (r.employeeName && dbEmp.user?.name && r.employeeName.toLowerCase() !== dbEmp.user.name.toLowerCase()) {
                warnings.push(`Name in file ("${r.employeeName}") differs from registered name ("${dbEmp.user.name}"). Matched by code.`);
            }
            // Check Rule D: Identical / Unchanged
            if (existing) {
                const statusMatch = existing.status === r.normalizedStatus;
                const inMatch = (uploadedIn === null && existing.punchIn !== null) || existing.punchIn === uploadedIn;
                const outMatch = (uploadedOut === null && existing.punchOut !== null) || existing.punchOut === uploadedOut;
                if (statusMatch && inMatch && outMatch) {
                    scanRows.push({
                        id: rowId,
                        sheet: r.sheetName,
                        rowNumber: r.rowNumber,
                        code: r.employeeCode,
                        date: r.dateStr,
                        nameInFile: r.employeeName,
                        dbName: dbEmp.user?.name,
                        department: dbEmp.department,
                        designation: dbEmp.designation,
                        branch: dbEmp.branch,
                        employeeId: dbEmp.id,
                        existingStatus: existing.status,
                        uploadedStatus: r.normalizedStatus,
                        proposedStatus: existing.status,
                        existingPunchIn: existing.punchIn,
                        existingPunchOut: existing.punchOut,
                        uploadedPunchIn: uploadedIn,
                        uploadedPunchOut: uploadedOut,
                        proposedPunchIn: existing.punchIn,
                        proposedPunchOut: existing.punchOut,
                        existingWorkingHours: existing.workingHours,
                        proposedWorkingHours: existing.workingHours,
                        classification: 'unchanged',
                        isManuallyProtected: isManual,
                        decision: 'keep_manual',
                        reason: 'Uploaded status and timings match existing database record exactly (No change required).',
                        existingRecordId: existing.id,
                        snapshotUpdatedAt: existing.updatedAt.toISOString(),
                        warnings,
                    });
                    continue;
                }
                // Check Rule C: Manual Conflict (Manual Record Has Priority)
                if (isManual) {
                    const modifierId = existing.manualModifiedById || existing.approvedById;
                    const modifierName = modifierId ? adminUserMap.get(modifierId) || 'Administrator' : 'Administrator';
                    const manualDate = existing.manualModifiedAt ? new Date(existing.manualModifiedAt).toLocaleDateString('en-GB') : '';
                    issues.push({
                        sheet: r.sheetName,
                        rowNumber: r.rowNumber,
                        code: r.employeeCode,
                        date: r.dateStr,
                        name: dbEmp.user?.name,
                        severity: 'warning',
                        message: `Manual Conflict: Existing record (${existing.status.toUpperCase()}) was manually modified by ${modifierName}. Bulk upload proposed ${r.normalizedStatus.toUpperCase()}.`,
                    });
                    scanRows.push({
                        id: rowId,
                        sheet: r.sheetName,
                        rowNumber: r.rowNumber,
                        code: r.employeeCode,
                        date: r.dateStr,
                        nameInFile: r.employeeName,
                        dbName: dbEmp.user?.name,
                        department: dbEmp.department,
                        designation: dbEmp.designation,
                        branch: dbEmp.branch,
                        employeeId: dbEmp.id,
                        existingStatus: existing.status,
                        uploadedStatus: r.normalizedStatus,
                        proposedStatus: existing.status, // Default preserves manual status
                        existingPunchIn: existing.punchIn,
                        existingPunchOut: existing.punchOut,
                        uploadedPunchIn: uploadedIn,
                        uploadedPunchOut: uploadedOut,
                        proposedPunchIn: existing.punchIn,
                        proposedPunchOut: existing.punchOut,
                        existingWorkingHours: existing.workingHours,
                        proposedWorkingHours: existing.workingHours,
                        classification: 'manual_conflict',
                        isManuallyProtected: true,
                        manualRemarks: existing.manualRemarks || existing.regularizationReason || 'Manual Admin Modification',
                        manualModifiedAt: manualDate,
                        manualModifiedByName: modifierName,
                        decision: 'keep_manual', // Default is KEEP MANUAL RECORD
                        reason: `Protected: Manually modified by ${modifierName} ("${existing.manualRemarks || existing.regularizationReason || 'Manual override'}"). Manual records have priority by default.`,
                        existingRecordId: existing.id,
                        snapshotUpdatedAt: existing.updatedAt.toISOString(),
                        warnings,
                    });
                    continue;
                }
                // Rule B: Eligible Update (Not manually protected, values differ)
                scanRows.push({
                    id: rowId,
                    sheet: r.sheetName,
                    rowNumber: r.rowNumber,
                    code: r.employeeCode,
                    date: r.dateStr,
                    nameInFile: r.employeeName,
                    dbName: dbEmp.user?.name,
                    department: dbEmp.department,
                    designation: dbEmp.designation,
                    branch: dbEmp.branch,
                    employeeId: dbEmp.id,
                    existingStatus: existing.status,
                    uploadedStatus: r.normalizedStatus,
                    proposedStatus: r.normalizedStatus,
                    existingPunchIn: existing.punchIn,
                    existingPunchOut: existing.punchOut,
                    uploadedPunchIn: uploadedIn,
                    uploadedPunchOut: uploadedOut,
                    proposedPunchIn: proposedIn,
                    proposedPunchOut: proposedOut,
                    existingWorkingHours: existing.workingHours,
                    proposedWorkingHours: proposedHours,
                    classification: 'eligible_update',
                    isManuallyProtected: false,
                    decision: 'apply_uploaded',
                    reason: `Automatic system record will be updated from ${existing.status.toUpperCase()} to ${r.normalizedStatus.toUpperCase()}.`,
                    existingRecordId: existing.id,
                    snapshotUpdatedAt: existing.updatedAt.toISOString(),
                    warnings,
                });
                continue;
            }
            // Rule A: New Record (No attendance entry exists)
            scanRows.push({
                id: rowId,
                sheet: r.sheetName,
                rowNumber: r.rowNumber,
                code: r.employeeCode,
                date: r.dateStr,
                nameInFile: r.employeeName,
                dbName: dbEmp.user?.name,
                department: dbEmp.department,
                designation: dbEmp.designation,
                branch: dbEmp.branch,
                employeeId: dbEmp.id,
                existingStatus: null,
                uploadedStatus: r.normalizedStatus,
                proposedStatus: r.normalizedStatus,
                existingPunchIn: null,
                existingPunchOut: null,
                uploadedPunchIn: uploadedIn,
                uploadedPunchOut: uploadedOut,
                proposedPunchIn: uploadedIn,
                proposedPunchOut: uploadedOut,
                existingWorkingHours: null,
                proposedWorkingHours: proposedHours,
                classification: 'new_record',
                isManuallyProtected: false,
                decision: 'apply_uploaded',
                reason: `New attendance entry will be created as ${r.normalizedStatus.toUpperCase()}.`,
                existingRecordId: null,
                snapshotUpdatedAt: null,
                warnings,
            });
        }
        // Segment into review categories
        const readyToApply = scanRows.filter((r) => r.classification === 'eligible_update' || r.classification === 'new_record');
        const manualConflicts = scanRows.filter((r) => r.classification === 'manual_conflict');
        const newRecords = scanRows.filter((r) => r.classification === 'new_record');
        const unchangedRecords = scanRows.filter((r) => r.classification === 'unchanged');
        const notInSystem = scanRows.filter((r) => r.classification === 'employee_not_found');
        const errorRows = scanRows.filter((r) => r.classification === 'error_blocked');
        const token = crypto.randomBytes(24).toString('hex');
        const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours
        const summary = {
            rowsInFile: parsedRows.length,
            validCount: scanRows.filter((r) => r.classification !== 'error_blocked' && r.classification !== 'employee_not_found').length,
            readyToApplyCount: readyToApply.length,
            newCount: newRecords.length,
            updateCount: scanRows.filter((r) => r.classification === 'eligible_update').length,
            conflictCount: manualConflicts.length,
            unchangedCount: unchangedRecords.length,
            notInSystemCount: notInSystem.length,
            errorCount: errorRows.length,
            warningCount: issues.filter((i) => i.severity === 'warning').length,
        };
        const payloadToStore = {
            token,
            policy,
            fileName,
            summary,
            scanRows,
        };
        // Store in BulkAttendanceUpload table
        await prisma.bulkAttendanceUpload.create({
            data: {
                companyId,
                token,
                uploadedById: actorUserId || null,
                fileName,
                status: 'scanned',
                rowsInFile: summary.rowsInFile,
                validCount: summary.validCount,
                newCount: summary.newCount,
                updateCount: summary.updateCount,
                unchangedCount: summary.unchangedCount,
                conflictCount: summary.conflictCount,
                missingEmpCount: summary.notInSystemCount,
                errorCount: summary.errorCount,
                payloadJson: JSON.stringify(payloadToStore),
                expiresAt,
            },
        });
        return {
            token,
            policy,
            fileName,
            summary,
            rows: scanRows,
            readyToApply,
            manualConflicts,
            newRecords,
            unchangedRecords,
            notInSystem,
            issues,
            expiresAt: expiresAt.toISOString(),
        };
    }
    /**
     * Endpoint 2: Confirm & Apply scanned attendance batch
     */
    static async applyBulkUpload(companyId, token, decisions = {}, actorUserId, userRemarks) {
        const uploadRecord = await prisma.bulkAttendanceUpload.findFirst({
            where: {
                companyId,
                token,
            },
        });
        if (!uploadRecord) {
            throw new Error('Upload session expired or not found. Please upload and scan your spreadsheet again.');
        }
        if (uploadRecord.status === 'applied') {
            throw new Error('This bulk attendance batch has already been confirmed and applied.');
        }
        if (uploadRecord.expiresAt < new Date()) {
            throw new Error('This upload preview has expired. Please upload and scan the file again.');
        }
        if (!uploadRecord.payloadJson) {
            throw new Error('Batch payload data is missing or corrupted.');
        }
        const payload = JSON.parse(uploadRecord.payloadJson);
        const scanRows = payload.scanRows || [];
        // Filter rows that are eligible to apply
        const rowsToExecute = [];
        for (const r of scanRows) {
            if (r.classification === 'new_record') {
                rowsToExecute.push({ row: r, action: 'create' });
            }
            else if (r.classification === 'eligible_update') {
                rowsToExecute.push({ row: r, action: 'update' });
            }
            else if (r.classification === 'manual_conflict') {
                // Check decision passed by user
                const decision = decisions[r.id] || decisions[`${r.code}_${r.date}`] || r.decision || 'keep_manual';
                if (decision === 'apply_uploaded') {
                    rowsToExecute.push({ row: r, action: 'manual_override' });
                }
                else {
                    rowsToExecute.push({ row: r, action: 'preserve_manual' });
                }
            }
            // 'unchanged', 'employee_not_found', and 'error_blocked' are skipped
        }
        let createdCount = 0;
        let updatedCount = 0;
        let manualPreservedCount = 0;
        let manualOverriddenCount = 0;
        let skippedCount = 0;
        const reportRows = [];
        // Execute in atomic database transaction
        await prisma.$transaction(async (tx) => {
            // Concurrency check on targeted existing records
            const existingIds = rowsToExecute
                .map((x) => x.row.existingRecordId)
                .filter(Boolean);
            let currentExistingMap = new Map();
            if (existingIds.length > 0) {
                const currentRecords = await tx.attendance.findMany({
                    where: { id: { in: existingIds } },
                    select: {
                        id: true,
                        status: true,
                        punchIn: true,
                        punchOut: true,
                        updatedAt: true,
                        isManualOverride: true,
                        regularizationStatus: true,
                        location: true,
                    },
                });
                currentRecords.forEach((c) => currentExistingMap.set(c.id, c));
            }
            for (const item of rowsToExecute) {
                const { row, action } = item;
                if (action === 'preserve_manual') {
                    manualPreservedCount++;
                    reportRows.push({
                        rowNumber: row.rowNumber,
                        code: row.code,
                        name: row.dbName || row.nameInFile,
                        date: row.date,
                        statusBefore: row.existingStatus,
                        statusAfter: row.existingStatus,
                        outcome: 'PRESERVED_MANUAL',
                        reason: 'Manual record preserved per priority policy.',
                    });
                    continue;
                }
                const targetDate = new Date(row.date);
                const normalizedTarget = new Date(Date.UTC(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 0, 0, 0, 0));
                // Concurrency Staleness Check
                if (row.existingRecordId) {
                    const current = currentExistingMap.get(row.existingRecordId);
                    if (current) {
                        // If another administrator modified this record since scan preview was generated
                        if (row.snapshotUpdatedAt && current.updatedAt.toISOString() !== row.snapshotUpdatedAt) {
                            // Re-check manual override
                            const becameManual = isRecordManuallyProtected(current);
                            if (becameManual && action !== 'manual_override') {
                                manualPreservedCount++;
                                reportRows.push({
                                    rowNumber: row.rowNumber,
                                    code: row.code,
                                    name: row.dbName || row.nameInFile,
                                    date: row.date,
                                    statusBefore: current.status,
                                    statusAfter: current.status,
                                    outcome: 'PRESERVED_MANUAL',
                                    reason: 'Record became manually modified by another administrator since preview; preserved safely.',
                                });
                                continue;
                            }
                        }
                    }
                }
                if (action === 'create') {
                    if (!row.employeeId)
                        continue;
                    await tx.attendance.create({
                        data: {
                            companyId,
                            employeeId: row.employeeId,
                            date: normalizedTarget,
                            status: row.uploadedStatus,
                            punchIn: row.proposedPunchIn || null,
                            punchOut: row.proposedPunchOut || null,
                            workingHours: row.proposedWorkingHours || '9 hrs',
                            location: 'Bulk Spreadsheet Import',
                            source: 'bulk_import',
                            isManualOverride: false,
                            regularizationStatus: 'none',
                        },
                    });
                    createdCount++;
                    reportRows.push({
                        rowNumber: row.rowNumber,
                        code: row.code,
                        name: row.dbName || row.nameInFile,
                        date: row.date,
                        statusBefore: null,
                        statusAfter: row.uploadedStatus,
                        outcome: 'CREATED',
                        reason: 'New attendance entry created.',
                    });
                }
                else if (action === 'update') {
                    if (!row.existingRecordId)
                        continue;
                    await tx.attendance.update({
                        where: { id: row.existingRecordId },
                        data: {
                            status: row.uploadedStatus,
                            punchIn: row.proposedPunchIn !== undefined ? (row.proposedPunchIn || null) : undefined,
                            punchOut: row.proposedPunchOut !== undefined ? (row.proposedPunchOut || null) : undefined,
                            workingHours: row.proposedWorkingHours || undefined,
                            location: 'Bulk Spreadsheet Import',
                            source: 'bulk_import',
                            isManualOverride: false,
                        },
                    });
                    updatedCount++;
                    reportRows.push({
                        rowNumber: row.rowNumber,
                        code: row.code,
                        name: row.dbName || row.nameInFile,
                        date: row.date,
                        statusBefore: row.existingStatus,
                        statusAfter: row.uploadedStatus,
                        outcome: 'UPDATED',
                        reason: 'Automatic record updated to uploaded values.',
                    });
                }
                else if (action === 'manual_override') {
                    if (!row.existingRecordId)
                        continue;
                    // Explicit administrator override of manual record
                    await tx.attendance.update({
                        where: { id: row.existingRecordId },
                        data: {
                            status: row.uploadedStatus,
                            punchIn: row.proposedPunchIn !== undefined ? (row.proposedPunchIn || null) : undefined,
                            punchOut: row.proposedPunchOut !== undefined ? (row.proposedPunchOut || null) : undefined,
                            workingHours: row.proposedWorkingHours || undefined,
                            location: 'Bulk Import (Authorized Admin Override)',
                            source: 'bulk_import',
                            isManualOverride: false,
                            manualRemarks: `Overridden from previous manual status (${row.existingStatus?.toUpperCase()}) via bulk upload batch by administrator.`,
                            manualModifiedAt: new Date(),
                            manualModifiedById: actorUserId || null,
                        },
                    });
                    // Enterprise Audit Log for explicit override
                    await AuditService.record({
                        tx,
                        companyId,
                        actor: actorUserId ? { id: actorUserId } : undefined,
                        event: 'ATTENDANCE_BULK_OVERRIDE',
                        category: 'bulk_attendance',
                        action: 'override',
                        targetType: 'attendance',
                        targetId: row.existingRecordId,
                        targetName: `${row.dbName || row.nameInFile || row.code} (${row.date})`,
                        summary: `Authorized manual override via bulk import for ${row.code} on ${row.date}: ${row.existingStatus} -> ${row.uploadedStatus}`,
                        previousState: {
                            status: row.existingStatus,
                            punchIn: row.existingPunchIn,
                            punchOut: row.existingPunchOut,
                        },
                        newState: {
                            status: row.uploadedStatus,
                            punchIn: row.proposedPunchIn,
                            punchOut: row.proposedPunchOut,
                        },
                        result: 'success',
                        source: 'bulk_import',
                        payload: {
                            attendanceId: row.existingRecordId,
                            employeeId: row.employeeId,
                            employeeCode: row.code,
                            date: row.date,
                            previousStatus: row.existingStatus,
                            newStatus: row.uploadedStatus,
                            previousPunchIn: row.existingPunchIn,
                            newPunchIn: row.proposedPunchIn,
                            previousPunchOut: row.existingPunchOut,
                            newPunchOut: row.proposedPunchOut,
                            actorUserId,
                            token,
                            reason: 'Explicitly authorized manual override during bulk attendance import.',
                        },
                    });
                    manualOverriddenCount++;
                    reportRows.push({
                        rowNumber: row.rowNumber,
                        code: row.code,
                        name: row.dbName || row.nameInFile,
                        date: row.date,
                        statusBefore: row.existingStatus,
                        statusAfter: row.uploadedStatus,
                        outcome: 'MANUAL_OVERRIDDEN',
                        reason: 'Explicitly authorized manual override applied by administrator.',
                    });
                }
            }
            // Mark upload batch as applied
            await tx.bulkAttendanceUpload.update({
                where: { id: uploadRecord.id },
                data: {
                    status: 'applied',
                    appliedAt: new Date(),
                },
            });
            // Master audit trail for the batch
            await AuditService.record({
                tx,
                companyId,
                actor: actorUserId ? { id: actorUserId } : undefined,
                event: 'BULK_ATTENDANCE_APPLIED',
                category: 'bulk_attendance',
                action: 'import',
                targetType: 'bulk_attendance_upload',
                targetId: uploadRecord.id,
                targetName: uploadRecord.fileName,
                summary: `Bulk attendance applied from '${uploadRecord.fileName}': ${createdCount} created, ${updatedCount} updated, ${manualOverriddenCount} manual overrides`,
                result: 'success',
                source: 'bulk_import',
                payload: {
                    token,
                    fileName: uploadRecord.fileName,
                    totalRows: uploadRecord.rowsInFile,
                    createdCount,
                    updatedCount,
                    manualPreservedCount,
                    manualOverriddenCount,
                    unchangedCount: payload.summary.unchangedCount || 0,
                    actorUserId,
                    userRemarks: userRemarks || 'Bulk Attendance Import confirmation',
                },
            });
        });
        const totalChanges = createdCount + updatedCount + manualOverriddenCount;
        const message = `Successfully applied ${totalChanges} attendance changes (${createdCount} new, ${updatedCount} updated, ${manualOverriddenCount} manual overrides, ${manualPreservedCount} manual records preserved).`;
        return {
            appliedCount: totalChanges,
            newCount: createdCount,
            updateCount: updatedCount,
            manualPreservedCount,
            manualOverriddenCount,
            unchangedCount: payload.summary.unchangedCount || 0,
            skippedCount: payload.summary.notInSystemCount + payload.summary.errorCount,
            message,
            token,
            reportRows,
        };
    }
    /**
     * Endpoint 3: Generate standard downloadable Excel template
     */
    static async generateTemplate(companyId) {
        const sampleEmployees = await prisma.employee.findMany({
            where: { companyId, status: { in: ['active', 'probation', 'on_leave'] } },
            include: {
                user: { select: { name: true } },
            },
            take: 4,
        });
        const today = new Date();
        const d1 = new Date(today.getTime() - 2 * 86400000).toISOString().split('T')[0];
        const d2 = new Date(today.getTime() - 1 * 86400000).toISOString().split('T')[0];
        const headers = [
            'Employee Code*',
            'Attendance Date*',
            'Status*',
            'Employee Name',
            'Check In',
            'Check Out',
            'Break Minutes',
            'Remarks',
        ];
        const dataRows = [headers];
        if (sampleEmployees.length > 0) {
            const e1 = sampleEmployees[0];
            const e2 = sampleEmployees[1] || sampleEmployees[0];
            dataRows.push([
                e1.employeeCode,
                d1,
                'Present',
                e1.user?.name || 'Staff Member 1',
                '09:00',
                '18:00',
                60,
                'Regular shift',
            ]);
            dataRows.push([
                e1.employeeCode,
                d2,
                'Present',
                e1.user?.name || 'Staff Member 1',
                '09:15',
                '18:15',
                60,
                '',
            ]);
            dataRows.push([
                e2.employeeCode,
                d1,
                'Half Day',
                e2.user?.name || 'Staff Member 2',
                '09:00',
                '13:30',
                0,
                'First half worked',
            ]);
            dataRows.push([
                e2.employeeCode,
                d2,
                'Absent',
                e2.user?.name || 'Staff Member 2',
                '',
                '',
                '',
                'Unannounced absence',
            ]);
        }
        else {
            dataRows.push([
                '10006',
                d1,
                'Present',
                'Example Employee 1',
                '09:00',
                '18:00',
                60,
                'Sample row',
            ]);
            dataRows.push([
                '10006',
                d2,
                'Absent',
                'Example Employee 1',
                '',
                '',
                '',
                'Sick',
            ]);
            dataRows.push([
                '2015',
                d1,
                'Half Day',
                'Example Employee 2',
                '09:00',
                '13:30',
                0,
                'Half day',
            ]);
        }
        const instructionsData = [
            ['BULK ATTENDANCE SPREADSHEET IMPORT GUIDELINES & SPECIFICATIONS'],
            [''],
            ['1. FIELD DEFINITIONS & MANDATORY COLUMNS'],
            ['Column', 'Required?', 'Format / Type', 'Description & Accepted Values'],
            ['Employee Code*', 'YES (Primary)', 'Text (e.g. 10006, EMP-001)', 'Unique identification code of the employee. Matching key.'],
            ['Attendance Date*', 'YES', 'YYYY-MM-DD or DD/MM/YYYY', 'The calendar date of attendance. Future dates are prohibited.'],
            ['Status*', 'YES', 'Standard Status String', 'Accepted: Present, Absent, Half Day, Late, On Leave, Holiday, Weekly Off.'],
            ['Employee Name', 'Optional', 'Text', 'Human-readable name for validation and review display. (Code has priority).'],
            ['Check In', 'Optional', 'HH:MM (24-hr or AM/PM)', 'Punch In time (e.g. 09:00, 09:30 AM). Blank leaves existing unchanged.'],
            ['Check Out', 'Optional', 'HH:MM (24-hr or AM/PM)', 'Punch Out time (e.g. 18:00, 06:30 PM). Blank leaves existing unchanged.'],
            ['Break Minutes', 'Optional', 'Number (0 to 180)', 'Total lunch/break duration in minutes. Default: 60.'],
            ['Remarks', 'Optional', 'Text', 'Audited modification reason or attendance memo.'],
            [''],
            ['2. MANUAL ATTENDANCE PROTECTION & CONFLICT POLICY'],
            ['* IMPORTANT: Manual attendance records created or modified by an administrator have priority.'],
            ['* If your spreadsheet contains a row where an existing manual record exists (e.g. Present vs Absent),'],
            ['  it will be flagged as a "Manual Conflict" during preview.'],
            ['* By default, the system will PRESERVE the manual record and will NOT overwrite it.'],
            ['* To overwrite a manual record with your uploaded value, you must explicitly confirm it in the review screen.'],
            [''],
            ['3. PERMITTED STATUS VALUES (CASE-INSENSITIVE)'],
            ['Status', 'Aliases / Abbreviations', 'Default Working Hours'],
            ['Present', 'P, Present', '9 hrs (or calculated from Check In/Out)'],
            ['Absent', 'A, Absent', '0 hrs'],
            ['Half Day', 'HD, Half Day, Half-Day', '4.5 hrs'],
            ['Late', 'L, Late', '9 hrs (recorded with late flag)'],
            ['On Leave', 'Leave, On Leave', '0 hrs (deducted from paid leave quota if approved)'],
            ['Holiday', 'H, Holiday', '0 hrs (paid company holiday)'],
            ['Weekly Off', 'WO, Weekoff, Weekly Off', '0 hrs (weekly off-day)'],
        ];
        const wb = xlsx.utils.book_new();
        const wsData = xlsx.utils.aoa_to_sheet(dataRows);
        wsData['!cols'] = [
            { wch: 18 }, // Code
            { wch: 18 }, // Date
            { wch: 16 }, // Status
            { wch: 24 }, // Name
            { wch: 14 }, // In
            { wch: 14 }, // Out
            { wch: 15 }, // Break
            { wch: 28 }, // Remarks
        ];
        xlsx.utils.book_append_sheet(wb, wsData, 'Attendance Data');
        const wsInst = xlsx.utils.aoa_to_sheet(instructionsData);
        wsInst['!cols'] = [{ wch: 28 }, { wch: 18 }, { wch: 28 }, { wch: 70 }];
        xlsx.utils.book_append_sheet(wb, wsInst, 'Instructions & Rules');
        return xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
    }
    /**
     * Endpoint 4: Generate Excel or CSV completion audit report
     */
    static async generateReport(companyId, token, format = 'xlsx') {
        const uploadRecord = await prisma.bulkAttendanceUpload.findFirst({
            where: { companyId, token },
        });
        if (!uploadRecord || !uploadRecord.payloadJson) {
            throw new Error('Report data not found or expired.');
        }
        const payload = JSON.parse(uploadRecord.payloadJson);
        const rows = payload.scanRows || [];
        const headers = [
            'Row #',
            'Employee Code',
            'Employee Name',
            'Attendance Date',
            'Existing Status',
            'Uploaded Status',
            'Final Proposed Status',
            'Classification',
            'Manual Protected?',
            'Action / Outcome',
            'Reason & Audit Notes',
        ];
        const dataRows = [headers];
        rows.forEach((r) => {
            dataRows.push([
                r.rowNumber,
                r.code,
                r.dbName || r.nameInFile || 'N/A',
                r.date,
                r.existingStatus || 'None (New)',
                r.uploadedStatus,
                r.proposedStatus,
                r.classification.toUpperCase(),
                r.isManuallyProtected ? 'YES' : 'NO',
                r.decision === 'apply_uploaded' ? 'APPLY UPLOAD' : 'KEEP MANUAL',
                r.reason,
            ]);
        });
        const wb = xlsx.utils.book_new();
        const ws = xlsx.utils.aoa_to_sheet(dataRows);
        ws['!cols'] = [
            { wch: 8 },
            { wch: 16 },
            { wch: 24 },
            { wch: 16 },
            { wch: 18 },
            { wch: 18 },
            { wch: 20 },
            { wch: 20 },
            { wch: 16 },
            { wch: 18 },
            { wch: 60 },
        ];
        xlsx.utils.book_append_sheet(wb, ws, 'Import Execution Report');
        return xlsx.write(wb, {
            type: 'buffer',
            bookType: format === 'csv' ? 'csv' : 'xlsx',
        });
    }
}
