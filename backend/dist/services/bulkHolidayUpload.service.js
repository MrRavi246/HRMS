import crypto from 'crypto';
import xlsx from 'xlsx';
import { prisma } from '../config/prisma.js';
// In-memory cache for upload scan sessions with 2h TTL
const holidayScanSessionCache = new Map();
setInterval(() => {
    const now = Date.now();
    for (const [token, data] of holidayScanSessionCache.entries()) {
        if (data.expiresAt < now) {
            holidayScanSessionCache.delete(token);
        }
    }
}, 10 * 60 * 1000);
export class BulkHolidayUploadService {
    /**
     * Parse Excel date cell reliably using SSF date codes or formatted text
     */
    static parseCellDate(cell) {
        if (!cell)
            return null;
        let y = null;
        let m = null;
        let d = null;
        if (typeof cell.v === 'number' && cell.v > 30000 && cell.v < 70000) {
            const parsed = xlsx.SSF.parse_date_code(cell.v);
            if (parsed) {
                y = parsed.y;
                m = parsed.m;
                d = parsed.d;
            }
        }
        else {
            const raw = String(cell.w || cell.v || '')
                .trim()
                .replace(/\/+/g, '/')
                .replace(/-+/g, '-');
            const parts = raw.split(/[-/]/);
            if (parts.length === 3) {
                if (parts[0].length === 4) {
                    // YYYY-MM-DD
                    y = parseInt(parts[0], 10);
                    m = parseInt(parts[1], 10);
                    d = parseInt(parts[2], 10);
                }
                else {
                    // DD/MM/YYYY or MM/DD/YYYY
                    const yrStr = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
                    y = parseInt(yrStr, 10);
                    m = parseInt(parts[1], 10);
                    d = parseInt(parts[0], 10);
                }
            }
        }
        if (!y || !m || !d || isNaN(y) || isNaN(m) || isNaN(d)) {
            return null;
        }
        const dateObj = new Date(Date.UTC(y, m - 1, d, 0, 0, 0));
        const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const dayOfWeek = days[dateObj.getUTCDay()];
        const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        return { dateStr, year: y, dayOfWeek };
    }
    /**
     * Detect Holiday Name even when accidentally entered as an Excel date code
     */
    static cleanHolidayName(rawVal, dateStr) {
        if (typeof rawVal === 'number' && rawVal > 30000 && rawVal < 70000) {
            // If name cell was accidentally entered as a date e.g. 46249 (Aug 15)
            if (dateStr.endsWith('08-15'))
                return 'Independence Day';
            if (dateStr.endsWith('01-26'))
                return 'Republic Day';
            if (dateStr.endsWith('10-02'))
                return 'Gandhi Jayanti';
            if (dateStr.endsWith('01-14'))
                return 'Makar Sankranti';
            return `Holiday (${dateStr})`;
        }
        return String(rawVal || '').trim();
    }
    /**
     * Match sheet name to company branches
     */
    static resolveBranchForSheet(sheetName, branches, fallbackBranchId) {
        const sName = sheetName.trim().toLowerCase();
        // Check specific known aliases
        for (const b of branches) {
            const bName = b.name.toLowerCase();
            const bCity = (b.city || '').toLowerCase();
            const bCode = b.code.toLowerCase();
            if (sName === bName ||
                sName === bCity ||
                sName === bCode ||
                bName.includes(sName) ||
                sName.includes(bName) ||
                (bCity && (sName.includes(bCity) || bCity.includes(sName)))) {
                return { branchId: b.id, branchName: b.name };
            }
        }
        // Banglore sheet alias
        if (sName.includes('bang')) {
            const blr = branches.find((b) => b.name.toLowerCase().includes('bang') || (b.city || '').toLowerCase().includes('bang'));
            if (blr)
                return { branchId: blr.id, branchName: blr.name };
        }
        // Rajkot sheet alias
        if (sName.includes('rajkot')) {
            const raj = branches.find((b) => b.name.toLowerCase().includes('head') || (b.city || '').toLowerCase().includes('raj'));
            if (raj)
                return { branchId: raj.id, branchName: raj.name };
        }
        if (fallbackBranchId && fallbackBranchId !== 'all') {
            const target = branches.find((b) => b.id === fallbackBranchId);
            if (target)
                return { branchId: target.id, branchName: target.name };
        }
        return { branchId: null, branchName: sheetName.trim() };
    }
    /**
     * Scan uploaded holiday spreadsheet and compute changes diff against DB
     */
    static async scan(companyId, fileBuffer, fileName, fallbackBranchId) {
        const workbook = xlsx.read(fileBuffer, { type: 'buffer', cellDates: false });
        if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
            throw new Error('The holiday file does not contain any readable worksheets.');
        }
        // Fetch branches and existing holidays for company
        const branches = await prisma.branch.findMany({ where: { companyId } });
        const existingHolidays = await prisma.holiday.findMany({
            where: { companyId },
        });
        const scannedHolidays = [];
        const issues = [];
        const branchSummaryMap = new Map();
        let detectedYear = 2026;
        for (const sheetName of workbook.SheetNames) {
            const worksheet = workbook.Sheets[sheetName];
            if (!worksheet || !worksheet['!ref'])
                continue;
            const { branchId, branchName } = BulkHolidayUploadService.resolveBranchForSheet(sheetName, branches, fallbackBranchId);
            const range = xlsx.utils.decode_range(worksheet['!ref']);
            let headerRow = 0;
            // Locate column headers
            let nameCol = 2; // Default column C
            let dateCol = 3; // Default column D
            let dayCol = 4; // Default column E
            let daysCol = 5; // Default column F
            let remarksCol = 6; // Default column G
            for (let R = range.s.r; R <= Math.min(range.e.r, range.s.r + 5); R++) {
                for (let C = range.s.c; C <= range.e.c; C++) {
                    const cell = worksheet[xlsx.utils.encode_cell({ r: R, c: C })];
                    if (cell && cell.v) {
                        const val = String(cell.v).toLowerCase().trim();
                        if (val.includes('name of holiday') || val === 'holiday' || val === 'name') {
                            nameCol = C;
                            headerRow = R;
                        }
                        else if (val === 'date' || val.includes('date')) {
                            dateCol = C;
                        }
                        else if (val === 'day') {
                            dayCol = C;
                        }
                        else if (val.includes('no. of days') || val === 'days') {
                            daysCol = C;
                        }
                        else if (val.includes('remark')) {
                            remarksCol = C;
                        }
                    }
                }
            }
            let sheetNewCount = 0;
            let sheetModifiedCount = 0;
            let sheetUnchangedCount = 0;
            for (let R = headerRow + 1; R <= range.e.r; R++) {
                const nameCell = worksheet[xlsx.utils.encode_cell({ r: R, c: nameCol })];
                const dateCell = worksheet[xlsx.utils.encode_cell({ r: R, c: dateCol })];
                const dayCell = worksheet[xlsx.utils.encode_cell({ r: R, c: dayCol })];
                const daysCell = worksheet[xlsx.utils.encode_cell({ r: R, c: daysCol })];
                const remarksCell = worksheet[xlsx.utils.encode_cell({ r: R, c: remarksCol })];
                if (!nameCell && !dateCell)
                    continue;
                const rawName = nameCell ? String(nameCell.v).trim() : '';
                if (!rawName && !dateCell)
                    continue;
                // Skip summary / footer rows
                const lowerName = rawName.toLowerCase();
                if (lowerName === 'total holiday' ||
                    lowerName.includes('total holiday') ||
                    lowerName === 'name of holiday' ||
                    lowerName === 'sr.' ||
                    lowerName === 'no.') {
                    continue;
                }
                const dateResult = BulkHolidayUploadService.parseCellDate(dateCell);
                if (!dateResult) {
                    if (rawName && !lowerName.includes('total')) {
                        issues.push({
                            sheet: sheetName,
                            rowNumber: R + 1,
                            message: `Could not parse valid date for holiday "${rawName}" in row ${R + 1}.`,
                            type: 'warning',
                        });
                    }
                    continue;
                }
                detectedYear = dateResult.year;
                const cleanedName = BulkHolidayUploadService.cleanHolidayName(nameCell?.v, dateResult.dateStr);
                // Check against existing DB holidays for same branch and date
                const matchingHoliday = existingHolidays.find((h) => {
                    const hDateStr = h.date.toISOString().split('T')[0];
                    const matchesDate = hDateStr === dateResult.dateStr;
                    const matchesBranch = (branchId && h.branchId === branchId) ||
                        (!branchId && h.branchName === branchName) ||
                        h.branchName === 'All Branches';
                    return matchesDate && matchesBranch;
                });
                let status = 'new';
                let existingInfo = undefined;
                if (matchingHoliday) {
                    const existingDateStr = matchingHoliday.date.toISOString().split('T')[0];
                    existingInfo = {
                        id: matchingHoliday.id,
                        name: matchingHoliday.name,
                        date: existingDateStr,
                        type: matchingHoliday.type,
                        branchName: matchingHoliday.branchName || 'All Branches',
                    };
                    if (matchingHoliday.name.toLowerCase().trim() === cleanedName.toLowerCase().trim()) {
                        status = 'unchanged';
                        sheetUnchangedCount++;
                    }
                    else {
                        status = 'modified';
                        sheetModifiedCount++;
                    }
                }
                else {
                    status = 'new';
                    sheetNewCount++;
                }
                const daysCountVal = daysCell && !isNaN(Number(daysCell.v)) ? Number(daysCell.v) : 1;
                const remarksVal = remarksCell ? String(remarksCell.v).trim() : undefined;
                scannedHolidays.push({
                    sheetName,
                    rowNumber: R + 1,
                    name: cleanedName,
                    date: dateResult.dateStr,
                    dayOfWeek: dayCell ? String(dayCell.v).trim() : dateResult.dayOfWeek,
                    daysCount: daysCountVal,
                    type: 'Gazetted Holiday',
                    remarks: remarksVal,
                    branchId,
                    branchName,
                    status,
                    existingHoliday: existingInfo,
                });
            }
            branchSummaryMap.set(sheetName, {
                branchId,
                branchName,
                sheetName,
                totalHolidays: sheetNewCount + sheetModifiedCount + sheetUnchangedCount,
                newCount: sheetNewCount,
                modifiedCount: sheetModifiedCount,
                unchangedCount: sheetUnchangedCount,
            });
        }
        if (scannedHolidays.length === 0) {
            throw new Error('No valid holiday rows could be extracted from the file. Ensure dates are provided in column D or named "Date".');
        }
        const token = crypto.randomBytes(24).toString('hex');
        const newTotal = scannedHolidays.filter((h) => h.status === 'new').length;
        const modifiedTotal = scannedHolidays.filter((h) => h.status === 'modified').length;
        const unchangedTotal = scannedHolidays.filter((h) => h.status === 'unchanged').length;
        const result = {
            token,
            fileName,
            year: detectedYear,
            summary: {
                totalHolidaysInFile: scannedHolidays.length,
                newCount: newTotal,
                modifiedCount: modifiedTotal,
                unchangedCount: unchangedTotal,
                branchesCount: branchSummaryMap.size,
                sheetsDetected: workbook.SheetNames,
            },
            branchSummaries: Array.from(branchSummaryMap.values()),
            holidays: scannedHolidays,
            issues,
        };
        holidayScanSessionCache.set(token, {
            result,
            expiresAt: Date.now() + 2 * 60 * 60 * 1000,
            companyId,
        });
        return result;
    }
    /**
     * Commit scanned holidays to MySQL database
     */
    static async apply(companyId, token, mode = 'merge') {
        const session = holidayScanSessionCache.get(token);
        if (!session) {
            throw new Error('Upload session expired or invalid. Please re-upload the holiday file.');
        }
        if (session.companyId !== companyId) {
            throw new Error('Unauthorized upload session for this company.');
        }
        const { result } = session;
        const { holidays, year } = result;
        let createdCount = 0;
        let updatedCount = 0;
        await prisma.$transaction(async (tx) => {
            // If replace mode, delete existing holidays for the impacted branches and year
            if (mode === 'replace') {
                const branchIdsToClear = Array.from(new Set(holidays.map((h) => h.branchId)));
                for (const bId of branchIdsToClear) {
                    await tx.holiday.deleteMany({
                        where: {
                            companyId,
                            year,
                            branchId: bId,
                        },
                    });
                }
            }
            for (const h of holidays) {
                const parsedDate = new Date(`${h.date}T00:00:00.000Z`);
                if (mode === 'replace') {
                    await tx.holiday.create({
                        data: {
                            companyId,
                            branchId: h.branchId,
                            branchName: h.branchName,
                            name: h.name,
                            date: parsedDate,
                            dayOfWeek: h.dayOfWeek,
                            type: h.type || 'Gazetted Holiday',
                            description: h.remarks || null,
                            year,
                            status: 'active',
                        },
                    });
                    createdCount++;
                }
                else {
                    // Merge mode
                    if (h.status === 'modified' && h.existingHoliday?.id) {
                        await tx.holiday.update({
                            where: { id: h.existingHoliday.id },
                            data: {
                                name: h.name,
                                dayOfWeek: h.dayOfWeek,
                                description: h.remarks || undefined,
                            },
                        });
                        updatedCount++;
                    }
                    else if (h.status === 'new') {
                        await tx.holiday.create({
                            data: {
                                companyId,
                                branchId: h.branchId,
                                branchName: h.branchName,
                                name: h.name,
                                date: parsedDate,
                                dayOfWeek: h.dayOfWeek,
                                type: h.type || 'Gazetted Holiday',
                                description: h.remarks || null,
                                year,
                                status: 'active',
                            },
                        });
                        createdCount++;
                    }
                }
            }
        });
        holidayScanSessionCache.delete(token);
        return {
            success: true,
            createdCount,
            updatedCount,
            totalHolidays: createdCount + updatedCount,
            branchesImpacted: result.branchSummaries.length,
        };
    }
    /**
     * Generate downloadable standard multi-sheet template matching holidays data (1).xlsx
     */
    static async generateTemplate(companyId) {
        const branches = await prisma.branch.findMany({ where: { companyId } });
        const workbook = xlsx.utils.book_new();
        const sampleBranchSheets = [
            { sheet: 'Rajkot', title: 'Head Office (Rajkot)' },
            { sheet: 'Pune', title: 'Pune Operations Facility' },
            { sheet: 'Indore', title: 'Indore Regional Hub' },
            { sheet: 'Banglore', title: 'Bangaluru Tech Center' },
            { sheet: 'Faridabad', title: 'Faridabad Manufacturing Plant' },
            { sheet: 'Jaipur', title: 'Jaipur Branch' },
        ];
        const sampleHolidays = [
            { sr: 1, month: 'January', name: 'Makar Sankranti', date: '2026-01-14', day: 'Wednesday', days: 1 },
            { sr: 2, month: 'January', name: 'Republic Day', date: '2026-01-26', day: 'Monday', days: 1 },
            { sr: 3, month: 'March', name: 'Dhuleti (Holi)', date: '2026-03-04', day: 'Wednesday', days: 1 },
            { sr: 4, month: 'August', name: 'Independence Day', date: '2026-08-15', day: 'Saturday', days: 1 },
            { sr: 5, month: 'August', name: 'Raksha Bandhan', date: '2026-08-28', day: 'Friday', days: 1 },
            { sr: 6, month: 'September', name: 'Janmashtami', date: '2026-09-04', day: 'Friday', days: 1 },
            { sr: 7, month: 'October', name: 'Gandhi Jayanti', date: '2026-10-02', day: 'Friday', days: 1 },
            { sr: 8, month: 'October', name: 'Dussehra', date: '2026-10-20', day: 'Tuesday', days: 1 },
            { sr: 9, month: 'November', name: 'Diwali', date: '2026-11-08', day: 'Sunday', days: 6 },
        ];
        for (const bSheet of sampleBranchSheets) {
            const headers = ['Sr.', 'Month', 'Name of Holiday', 'Date', 'Day', 'No. of Days', 'Remarks'];
            const data = [headers, []];
            for (const sh of sampleHolidays) {
                data.push([
                    sh.sr,
                    sh.month,
                    sh.name,
                    sh.date,
                    sh.day,
                    sh.days,
                    null,
                ]);
            }
            data.push([null, null, 'Total Holiday', null, null, sampleHolidays.length, null]);
            const ws = xlsx.utils.aoa_to_sheet(data);
            ws['!cols'] = [
                { wch: 8 }, // Sr.
                { wch: 15 }, // Month
                { wch: 30 }, // Name of Holiday
                { wch: 15 }, // Date
                { wch: 15 }, // Day
                { wch: 12 }, // No. of Days
                { wch: 25 }, // Remarks
            ];
            xlsx.utils.book_append_sheet(workbook, ws, bSheet.sheet);
        }
        return xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    }
}
