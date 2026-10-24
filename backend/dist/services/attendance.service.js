import { prisma } from '../config/prisma.js';
import { PayrollConfigService } from './payrollConfig.service.js';
import { PayrollService } from './payroll.service.js';
import { getPunchState, getISTDateString } from '../utils/pendingPunchOut.js';
import { resolveEmployeeShift } from '../utils/facePunchRules.js';
import { SocketService } from './socket.service.js';
import { isEmployedOn, isEmployedInMonth, resolveEmployeeExitInfo } from '../utils/employmentWindow.js';
export class AttendanceService {
    /**
     * Safely parse regularizationReason which may contain JSON metadata for multi-punch / breaks
     */
    static parseMetadata(rawReason) {
        if (!rawReason) {
            return { reason: null, sessions: [], breaks: [] };
        }
        const trimmed = rawReason.trim();
        if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
            try {
                const parsed = JSON.parse(trimmed);
                return {
                    reason: parsed.reason || null,
                    sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
                    breaks: Array.isArray(parsed.breaks) ? parsed.breaks : [],
                    totalProductiveMinutes: typeof parsed.totalProductiveMinutes === 'number' ? parsed.totalProductiveMinutes : undefined,
                    totalBreakMinutes: typeof parsed.totalBreakMinutes === 'number' ? parsed.totalBreakMinutes : undefined,
                    autoClosed: !!parsed.autoClosed,
                };
            }
            catch {
                return { reason: rawReason, sessions: [], breaks: [] };
            }
        }
        return { reason: rawReason, sessions: [], breaks: [] };
    }
    /**
     * Serialize metadata back into string format for database storage
     */
    static serializeMetadata(meta) {
        const hasSessions = Array.isArray(meta.sessions) && meta.sessions.length > 0;
        const hasBreaks = Array.isArray(meta.breaks) && meta.breaks.length > 0;
        if (!hasSessions && !hasBreaks && !meta.autoClosed) {
            return meta.reason || '';
        }
        return JSON.stringify(meta);
    }
    /**
     * Normalize any Date object to Indian Standard Time (IST, UTC+05:30) midnight boundary
     */
    static getISTDate(date = new Date()) {
        const istString = date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
        const [year, month, day] = istString.split('-').map(Number);
        return new Date(Date.UTC(year, month - 1, day));
    }
    /**
     * Format current or given time as standard 12-hour IST string (e.g. "09:30 AM")
     */
    static getISTTimeString(date = new Date()) {
        return date.toLocaleTimeString('en-US', {
            timeZone: 'Asia/Kolkata',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
        });
    }
    /**
     * Parse a 12-hour formatted string like "09:30 AM" into total minutes from midnight
     */
    static parseTimeToMinutes(timeStr) {
        const cleaned = timeStr.trim();
        const match = cleaned.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
        if (!match)
            return 0;
        let hours = parseInt(match[1], 10);
        const minutes = parseInt(match[2], 10);
        const meridiem = match[3].toUpperCase();
        if (meridiem === 'PM' && hours !== 12)
            hours += 12;
        if (meridiem === 'AM' && hours === 12)
            hours = 0;
        return hours * 60 + minutes;
    }
    /**
     * Accurately calculate elapsed duration and overtime between punch in and punch out
     */
    static calculateWorkingDuration(punchInStr, punchOutStr) {
        if (!punchInStr || !punchOutStr) {
            return { durationStr: '0 hrs', totalMinutes: 0, overtimeMinutes: 0 };
        }
        const inMinutes = this.parseTimeToMinutes(punchInStr);
        const outMinutes = this.parseTimeToMinutes(punchOutStr);
        let diffMinutes = outMinutes - inMinutes;
        // Handle overnight shifts spanning across midnight
        if (diffMinutes < 0) {
            diffMinutes += 24 * 60;
        }
        const hours = Math.floor(diffMinutes / 60);
        const mins = diffMinutes % 60;
        // Standard workday: 9 hours (540 minutes, including 1 hr lunch)
        const standardWorkMinutes = 9 * 60;
        const overtimeMinutes = Math.max(0, diffMinutes - standardWorkMinutes);
        return {
            durationStr: `${hours}h ${mins.toString().padStart(2, '0')}m`,
            totalMinutes: diffMinutes,
            overtimeMinutes,
        };
    }
    /**
     * Determine whether an arrival is Late based on shift grace period
     */
    static determineStatusFromShift(punchInStr, shift = 'General Shift (09:30 AM - 06:30 PM)') {
        const inMinutes = this.parseTimeToMinutes(punchInStr);
        // Default general shift starts at 09:30 AM (570 minutes), with 15-minute grace period to 09:45 AM (585 minutes)
        let graceCutoffMinutes = 9 * 60 + 45; // 09:45 AM
        if (shift.includes('09:00 AM')) {
            graceCutoffMinutes = 9 * 60 + 15; // 09:15 AM
        }
        else if (shift.includes('08:00 AM')) {
            graceCutoffMinutes = 8 * 60 + 15; // 08:15 AM
        }
        return inMinutes > graceCutoffMinutes ? 'late' : 'present';
    }
    /**
     * Debounce check to prevent duplicate punches within N minutes
     */
    static isWithinMinutes(time1Str, time2Str, minutesThreshold = 5) {
        const t1 = this.parseTimeToMinutes(time1Str);
        const t2 = this.parseTimeToMinutes(time2Str);
        return Math.abs(t2 - t1) <= minutesThreshold;
    }
    /**
     * Helper to resolve month index (0-11) from string name or number
     */
    static parseMonthIndex(monthInput) {
        if (monthInput === undefined || monthInput === null || monthInput === '')
            return null;
        const mStr = String(monthInput).toLowerCase().trim();
        const num = parseInt(mStr, 10);
        if (!isNaN(num) && num >= 1 && num <= 12) {
            return num - 1;
        }
        const monthNames = [
            'january', 'february', 'march', 'april', 'may', 'june',
            'july', 'august', 'september', 'october', 'november', 'december'
        ];
        const found = monthNames.findIndex((m) => m.startsWith(mStr.slice(0, 3)));
        return found >= 0 ? found : null;
    }
    /**
     * Retrieve company-wide or employee-specific attendance logs with leave enrichment
     */
    static async getAttendanceLogs(companyId, employeeId, filters) {
        await this.ensureTodayAttendance(companyId);
        const targetYear = filters?.year || new Date().getFullYear();
        const monthIdx = this.parseMonthIndex(filters?.month);
        if (monthIdx !== null) {
            await this.ensureMonthAttendance(companyId, targetYear, monthIdx);
        }
        const where = { companyId };
        if (employeeId) {
            where.employeeId = employeeId;
        }
        if (monthIdx !== null) {
            const start = new Date(Date.UTC(targetYear, monthIdx, 1));
            const end = new Date(Date.UTC(targetYear, monthIdx + 1, 0, 23, 59, 59, 999));
            where.date = { gte: start, lte: end };
        }
        else if (filters?.startDate || filters?.endDate) {
            where.date = {};
            if (filters.startDate) {
                where.date.gte = new Date(filters.startDate);
            }
            if (filters.endDate) {
                where.date.lte = new Date(filters.endDate);
            }
        }
        if (filters?.department && filters.department !== 'all') {
            where.employee = { ...(where.employee || {}), department: filters.department };
        }
        if (filters?.status && filters.status !== 'all') {
            where.status = filters.status;
        }
        if (filters?.regularizationStatus && filters.regularizationStatus !== 'all') {
            where.regularizationStatus = filters.regularizationStatus;
        }
        if (filters?.search && filters.search.trim()) {
            const q = filters.search.trim();
            where.employee = {
                ...(where.employee || {}),
                OR: [
                    { employeeCode: { contains: q } },
                    { user: { name: { contains: q } } },
                    { user: { email: { contains: q } } },
                ],
            };
        }
        // Default take limit: 5000 for single employee / month / date / regularization queries, 200 for generic feed
        const takeLimit = filters?.take || (employeeId || monthIdx !== null || filters?.startDate || filters?.regularizationStatus ? 5000 : 200);
        const [records, approvedLeaves] = await Promise.all([
            prisma.attendance.findMany({
                where,
                include: {
                    employee: {
                        include: { user: true, lifecycleEvents: true },
                    },
                },
                orderBy: { date: 'desc' },
                take: takeLimit,
            }),
            prisma.leaveRequest.findMany({
                where: {
                    companyId,
                    status: 'approved',
                    ...(where.date ? {
                        OR: [
                            { startDate: where.date },
                            { endDate: where.date },
                            { AND: [{ startDate: { lte: where.date.gte || new Date() } }, { endDate: { gte: where.date.lte || new Date() } }] }
                        ]
                    } : {})
                },
                select: {
                    employeeId: true,
                    type: true,
                    reason: true,
                    startDate: true,
                    endDate: true,
                    days: true,
                    status: true,
                },
            }),
        ]);
        // Fast lookup map for approved leaves: employeeId_YYYY-MM-DD -> leave details
        const leaveMap = new Map();
        for (const l of approvedLeaves) {
            const cur = new Date(l.startDate);
            const end = new Date(l.endDate);
            while (cur <= end) {
                const dStr = cur.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
                leaveMap.set(`${l.employeeId}_${dStr}`, l);
                cur.setUTCDate(cur.getUTCDate() + 1);
            }
        }
        // Map active/approved attendance permissions (Late Coming & Early Going 1hr)
        let permissions = [];
        try {
            permissions = await prisma.attendancePermission.findMany({
                where: {
                    companyId,
                    status: { in: ['approved', 'pending'] },
                    ...(where.date ? { date: where.date } : {}),
                },
            });
        }
        catch (permErr) {
            console.warn('[AttendanceService] attendance_permissions table query skipped:', permErr?.message);
        }
        const permMap = new Map();
        for (const p of permissions) {
            const dStr = p.date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
            permMap.set(`${p.employeeId}_${dStr}`, p);
        }
        const activeRecords = records.filter((r) => isEmployedOn(r.employee, r.date));
        const mappedLogs = activeRecords.map((r) => {
            const dStr = r.date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
            const matchedLeave = leaveMap.get(`${r.employeeId}_${dStr}`);
            const matchedPerm = permMap.get(`${r.employeeId}_${dStr}`);
            let effectiveStatus = r.status;
            let leaveType = undefined;
            let leaveReason = undefined;
            let isLeaveDay = false;
            const isODFromRecord = (r.location || '').toLowerCase().includes('outdoor') ||
                (r.regularizationReason || '').toLowerCase().includes('outdoor duty');
            const isODFromLeave = matchedLeave &&
                ((matchedLeave.type || '').toLowerCase().includes('outdoor') ||
                    (matchedLeave.type || '').trim().toUpperCase() === 'OD');
            const isOutdoorDuty = Boolean(isODFromLeave || isODFromRecord);
            if (isOutdoorDuty) {
                effectiveStatus = 'present';
                isLeaveDay = false;
                leaveType = 'Outdoor Duty';
                leaveReason = matchedLeave?.reason || r.regularizationReason || 'Official Outdoor Duty';
            }
            else if (matchedLeave) {
                isLeaveDay = true;
                leaveType = matchedLeave.type;
                leaveReason = matchedLeave.reason;
                effectiveStatus = 'on_leave';
            }
            else if (r.status === 'on_leave') {
                isLeaveDay = true;
                leaveType = r.regularizationReason?.split(':')[0] || 'Approved Leave';
                leaveReason = r.regularizationReason || 'Approved Leave Day';
            }
            const { durationStr, overtimeMinutes } = this.calculateWorkingDuration(r.punchIn, r.punchOut);
            const overtimeStr = overtimeMinutes > 0 ? `${Math.floor(overtimeMinutes / 60)}h ${overtimeMinutes % 60}m` : '0h 00m';
            const meta = this.parseMetadata(r.regularizationReason);
            const locStr = (r.location || '').toLowerCase();
            const metaSource = (meta.source || '').toLowerCase();
            let source = 'web';
            let sourceLabel = 'Web Portal';
            if (metaSource === 'biometric' ||
                locStr.includes('biometric') ||
                locStr.includes('office-pc') ||
                locStr.includes('machine') ||
                locStr.includes('zkteco') ||
                locStr.includes('realtime') ||
                locStr.includes('essl')) {
                source = 'biometric';
                sourceLabel = 'Biometric Machine';
            }
            else if (metaSource === 'mobile' ||
                locStr.includes('mobile') ||
                locStr.includes('gps') ||
                locStr.includes('selfie') ||
                locStr.includes('wfh') ||
                locStr.includes('remote') ||
                r.geofenceValid) {
                source = 'mobile';
                sourceLabel = 'Mobile Punch';
            }
            // Derive punchState for this row
            const rowDateStr = dStr;
            const todayISTStr2 = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
            const isRowToday = rowDateStr === todayISTStr2;
            const rowPunchStateResult = getPunchState({ punchIn: r.punchIn, punchOut: r.punchOut, missedPunchOut: r.missedPunchOut }, r.employee.shift, // legacy shift string used as fallback
            new Date(), isRowToday);
            return {
                id: r.id,
                date: dStr,
                punchIn: isOutdoorDuty && (!r.punchIn || r.punchIn === '--:--') ? '09:30 AM' : (r.punchIn || '--:--'),
                lunchOut: r.lunchOut || null,
                lunchIn: r.lunchIn || null,
                lunchMinutes: r.lunchMinutes || null,
                punchOut: isOutdoorDuty && (!r.punchOut || r.punchOut === '--:--') ? '06:00 PM' : (r.punchOut || '--:--'),
                workingHours: isOutdoorDuty && (!r.workingHours || r.workingHours === '0 hrs')
                    ? '8 hrs 30 mins'
                    : r.punchOut ? (r.workingHours || durationStr) : (r.workingHours || '0 hrs'),
                overtime: overtimeStr,
                status: effectiveStatus,
                location: isOutdoorDuty && !r.location ? 'Gone for Outdoor Duty' : r.location,
                geofenceValid: r.geofenceValid,
                regularizationStatus: r.regularizationStatus,
                regularizationReason: r.regularizationReason,
                source,
                sourceLabel,
                sourceDetails: {
                    deviceId: meta.deviceId || null,
                    deviceName: meta.deviceName || null,
                    location: isOutdoorDuty && !r.location ? 'Gone for Outdoor Duty' : r.location,
                },
                employeeId: r.employeeId,
                breaks: meta.breaks || [],
                sessions: meta.sessions || [],
                employeeName: r.employee.user.name,
                employeeCode: r.employee.employeeCode,
                department: r.employee.department || 'GENERAL',
                designation: r.employee.designation || 'Staff Member',
                branch: r.employee.branch || 'Head Office',
                shift: r.employee.shift || 'General Shift (09:30 AM - 06:30 PM)',
                avatar: r.employee.user.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
                isLeaveDay,
                isOutdoorDuty,
                leaveType,
                leaveReason,
                leaveApprovalStatus: matchedLeave ? matchedLeave.status : (r.status === 'on_leave' ? 'approved' : undefined),
                permission: matchedPerm
                    ? {
                        id: matchedPerm.id,
                        type: matchedPerm.type,
                        durationMinutes: matchedPerm.durationMinutes,
                        expectedTime: matchedPerm.expectedTime,
                        status: matchedPerm.status,
                        reason: matchedPerm.reason,
                    }
                    : null,
                // Missed punch-out enrichment
                punchState: rowPunchStateResult.state,
                shiftEnd: rowPunchStateResult.shiftEndLabel,
                missedPunchOut: r.missedPunchOut ?? false,
                missedPunchOutAt: r.missedPunchOutAt ?? null,
            };
        });
        if (filters?.source && filters.source !== 'all') {
            const targetSource = filters.source.toLowerCase();
            return mappedLogs.filter((item) => item.source === targetSource);
        }
        return mappedLogs;
    }
    /**
     * Enterprise Monthly Attendance Matrix & Summary Register
     * Returns complete month-wise attendance history including leave days for all employees
     */
    static async getMonthlySummary(companyId, filters) {
        const targetYear = filters?.year || new Date().getFullYear();
        let monthIdx = this.parseMonthIndex(filters?.month);
        if (monthIdx === null) {
            monthIdx = new Date().getMonth();
        }
        const monthNames = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];
        const monthName = monthNames[monthIdx];
        // Ensure attendance records exist for this month
        await this.ensureMonthAttendance(companyId, targetYear, monthIdx);
        const startOfMonth = new Date(Date.UTC(targetYear, monthIdx, 1));
        const endOfMonth = new Date(Date.UTC(targetYear, monthIdx + 1, 0, 23, 59, 59, 999));
        const totalDaysInMonth = new Date(Date.UTC(targetYear, monthIdx + 1, 0)).getUTCDate();
        // Calendar days array
        const calendarDays = [];
        const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        for (let day = 1; day <= totalDaysInMonth; day++) {
            const d = new Date(Date.UTC(targetYear, monthIdx, day));
            const dayOfWeekNum = d.getUTCDay();
            const dateStr = `${targetYear}-${(monthIdx + 1).toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
            calendarDays.push({
                day,
                date: dateStr,
                dayOfWeek: dayNames[dayOfWeekNum],
                isWeeklyOff: dayOfWeekNum === 0, // Sunday
            });
        }
        // Employees filter - include active and exited employees employed in this month
        const empWhere = {
            companyId,
            OR: [
                { status: 'active' },
                { status: { in: ['resigned', 'terminated'] } },
            ],
        };
        if (filters?.department && filters.department !== 'all') {
            empWhere.department = filters.department;
        }
        if (filters?.employeeId) {
            empWhere.id = filters.employeeId;
        }
        if (filters?.search && filters.search.trim()) {
            const q = filters.search.trim();
            empWhere.OR = [
                { employeeCode: { contains: q } },
                { user: { name: { contains: q } } },
            ];
        }
        let employees;
        try {
            employees = await prisma.employee.findMany({
                where: empWhere,
                include: {
                    user: true,
                    lifecycleEvents: true,
                    shiftRel: { select: { outTime: true } },
                    leaveRequests: {
                        where: {
                            status: 'approved',
                            OR: [
                                { startDate: { gte: startOfMonth, lte: endOfMonth } },
                                { endDate: { gte: startOfMonth, lte: endOfMonth } },
                                { AND: [{ startDate: { lte: startOfMonth } }, { endDate: { gte: endOfMonth } }] }
                            ],
                        },
                        orderBy: { startDate: 'asc' },
                    },
                    attendances: {
                        where: {
                            date: { gte: startOfMonth, lte: endOfMonth },
                        },
                        orderBy: { date: 'asc' },
                    },
                    attendancePermissions: {
                        where: {
                            date: { gte: startOfMonth, lte: endOfMonth },
                            status: { in: ['approved', 'pending'] },
                        },
                        orderBy: { date: 'asc' },
                    },
                },
                orderBy: { employeeCode: 'asc' },
            });
        }
        catch (dbError) {
            console.warn('[AttendanceService] Retrying monthly summary query without unmigrated relations:', dbError?.message);
            try {
                employees = await prisma.employee.findMany({
                    where: empWhere,
                    include: {
                        user: true,
                        lifecycleEvents: true,
                        attendances: {
                            where: {
                                date: { gte: startOfMonth, lte: endOfMonth },
                            },
                            orderBy: { date: 'asc' },
                        },
                    },
                    orderBy: { employeeCode: 'asc' },
                });
            }
            catch (fallbackError) {
                throw dbError;
            }
        }
        // Filter employees to only those employed during this cycle month
        employees = employees.filter((emp) => isEmployedInMonth(emp, monthIdx, targetYear));
        const todayISTStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
        let companyTotalPresent = 0;
        let companyTotalLate = 0;
        let companyTotalHalfDay = 0;
        let companyTotalLeave = 0;
        let companyTotalAbsent = 0;
        let companyTotalWeeklyOff = 0;
        let companyTotalBiometric = 0;
        let companyTotalMobile = 0;
        let companyTotalWeb = 0;
        let companyTotalMinutes = 0;
        const employeeSummaries = employees.map((emp) => {
            // Map attendances by YYYY-MM-DD using IST date string
            const attByDate = new Map();
            for (const a of emp.attendances) {
                const dStr = a.date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
                attByDate.set(dStr, a);
            }
            // Map approved leaves by YYYY-MM-DD using IST date string
            const leaveByDate = new Map();
            for (const l of emp.leaveRequests) {
                const cur = new Date(l.startDate);
                const end = new Date(l.endDate);
                while (cur <= end) {
                    const dStr = cur.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
                    leaveByDate.set(dStr, l);
                    cur.setUTCDate(cur.getUTCDate() + 1);
                }
            }
            // Map early going & late coming permissions by YYYY-MM-DD
            const permByDate = new Map();
            const permissionsTaken = [];
            let earlyGoingUsedCount = 0;
            let lateComingUsedCount = 0;
            for (const p of emp.attendancePermissions || []) {
                const dStr = p.date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
                permByDate.set(dStr, p);
                if (p.status === 'approved') {
                    if (p.type === 'early_going')
                        earlyGoingUsedCount++;
                    if (p.type === 'late_coming')
                        lateComingUsedCount++;
                    permissionsTaken.push({
                        id: p.id,
                        type: p.type,
                        date: dStr,
                        durationMinutes: p.durationMinutes,
                        expectedTime: p.expectedTime,
                        reason: p.reason,
                        status: p.status,
                    });
                }
            }
            let presentCount = 0;
            let lateCount = 0;
            let halfDayCount = 0;
            let leaveDaysCount = 0;
            let absentCount = 0;
            let weeklyOffCount = 0;
            let biometricCount = 0;
            let mobileCount = 0;
            let webCount = 0;
            let empMinutes = 0;
            const exitInfo = resolveEmployeeExitInfo(emp);
            const dailyStatus = {};
            for (const cDay of calendarDays) {
                if (!isEmployedOn(exitInfo, cDay.date)) {
                    dailyStatus[cDay.day] = {
                        day: cDay.day,
                        date: cDay.date,
                        dayOfWeek: cDay.dayOfWeek,
                        isWeeklyOff: cDay.isWeeklyOff,
                        status: 'not_employed',
                        punchState: undefined,
                        shiftEnd: undefined,
                        missedPunchOut: false,
                        punchIn: '--:--',
                        lunchOut: null,
                        lunchIn: null,
                        lunchMinutes: null,
                        punchOut: '--:--',
                        workingHours: '0 hrs',
                        overtime: '0h 00m',
                        leaveType: undefined,
                        leaveReason: undefined,
                        source: undefined,
                        sourceLabel: undefined,
                        deviceId: null,
                        deviceName: null,
                        location: 'Exited',
                        permission: null,
                    };
                    continue;
                }
                const att = attByDate.get(cDay.date);
                const matchedLeave = leaveByDate.get(cDay.date);
                const isFutureDay = cDay.date > todayISTStr;
                let status = 'absent';
                let punchIn = att?.punchIn || '--:--';
                let punchOut = att?.punchOut || '--:--';
                let workingHours = att?.workingHours || '0 hrs';
                let overtime = '0h 00m';
                let leaveType = undefined;
                let leaveReason = undefined;
                let source = undefined;
                let sourceLabel = undefined;
                let deviceId = null;
                let deviceName = null;
                if (matchedLeave) {
                    status = 'on_leave';
                    leaveType = matchedLeave.type;
                    leaveReason = matchedLeave.reason;
                    leaveDaysCount++;
                    workingHours = '0 hrs';
                }
                else if (att?.status === 'on_leave') {
                    status = 'on_leave';
                    leaveType = att.regularizationReason?.split(':')[0] || 'Approved Leave';
                    leaveReason = att.regularizationReason || 'Approved Leave';
                    leaveDaysCount++;
                }
                else if (cDay.isWeeklyOff) {
                    status = 'weekly_off';
                    weeklyOffCount++;
                    workingHours = '0 hrs';
                }
                else if (att) {
                    status = att.status;
                    if (att.status === 'present')
                        presentCount++;
                    else if (att.status === 'late')
                        lateCount++;
                    else if (att.status === 'half_day')
                        halfDayCount++;
                    else
                        absentCount++;
                    if (att.punchIn && att.punchOut) {
                        const { durationStr, totalMinutes, overtimeMinutes } = this.calculateWorkingDuration(att.punchIn, att.punchOut);
                        workingHours = durationStr;
                        overtime = overtimeMinutes > 0 ? `${Math.floor(overtimeMinutes / 60)}h ${overtimeMinutes % 60}m` : '0h 00m';
                        empMinutes += totalMinutes;
                    }
                    const meta = this.parseMetadata(att.regularizationReason);
                    const locStr = (att.location || '').toLowerCase();
                    const metaSource = (meta.source || '').toLowerCase();
                    deviceId = meta.deviceId || null;
                    deviceName = meta.deviceName || null;
                    if (metaSource === 'biometric' ||
                        locStr.includes('biometric') ||
                        locStr.includes('office-pc') ||
                        locStr.includes('machine') ||
                        locStr.includes('zkteco') ||
                        locStr.includes('realtime') ||
                        locStr.includes('essl')) {
                        source = 'biometric';
                        sourceLabel = 'Biometric Machine';
                        biometricCount++;
                    }
                    else if (metaSource === 'mobile' ||
                        locStr.includes('mobile') ||
                        locStr.includes('gps') ||
                        locStr.includes('selfie') ||
                        locStr.includes('wfh') ||
                        locStr.includes('remote') ||
                        att.geofenceValid) {
                        source = 'mobile';
                        sourceLabel = 'Mobile Punch';
                        mobileCount++;
                    }
                    else {
                        source = 'web';
                        sourceLabel = 'Web Portal';
                        webCount++;
                    }
                }
                else if (isFutureDay) {
                    status = 'upcoming';
                    workingHours = '0 hrs';
                    // Future dates do not increment absentCount
                }
                else {
                    absentCount++;
                }
                const cellPunchState = att
                    ? getPunchState({ punchIn: att.punchIn, punchOut: att.punchOut, missedPunchOut: att.missedPunchOut }, emp.shiftRel?.outTime || emp.shift, new Date(), cDay.date === todayISTStr)
                    : null;
                dailyStatus[cDay.day] = {
                    day: cDay.day,
                    date: cDay.date,
                    dayOfWeek: cDay.dayOfWeek,
                    isWeeklyOff: cDay.isWeeklyOff,
                    status,
                    punchState: cellPunchState?.state,
                    shiftEnd: cellPunchState?.shiftEndLabel,
                    missedPunchOut: att?.missedPunchOut ?? false,
                    punchIn,
                    lunchOut: att?.lunchOut || null,
                    lunchIn: att?.lunchIn || null,
                    lunchMinutes: att?.lunchMinutes || null,
                    punchOut,
                    workingHours,
                    overtime,
                    leaveType,
                    leaveReason,
                    source,
                    sourceLabel,
                    deviceId,
                    deviceName,
                    location: att?.location || (status === 'on_leave' ? 'Approved Leave' : (status === 'weekly_off' ? 'Weekly Off' : status === 'upcoming' ? 'Scheduled Shift' : 'Unpunched')),
                    permission: permByDate.get(cDay.date)
                        ? {
                            id: permByDate.get(cDay.date).id,
                            type: permByDate.get(cDay.date).type,
                            durationMinutes: permByDate.get(cDay.date).durationMinutes,
                            expectedTime: permByDate.get(cDay.date).expectedTime,
                            status: permByDate.get(cDay.date).status,
                            reason: permByDate.get(cDay.date).reason,
                        }
                        : null,
                };
            }
            companyTotalPresent += presentCount;
            companyTotalLate += lateCount;
            companyTotalHalfDay += halfDayCount;
            companyTotalLeave += leaveDaysCount;
            companyTotalAbsent += absentCount;
            companyTotalWeeklyOff += weeklyOffCount;
            companyTotalBiometric += biometricCount;
            companyTotalMobile += mobileCount;
            companyTotalWeb += webCount;
            companyTotalMinutes += empMinutes;
            const workingHoursStr = `${Math.floor(empMinutes / 60)}h ${(empMinutes % 60).toString().padStart(2, '0')}m`;
            const workingDays = presentCount + lateCount + (halfDayCount * 0.5);
            // Statutory Indian payroll duty credits
            const dutyCredits = presentCount + lateCount + (halfDayCount * 0.5) + leaveDaysCount + weeklyOffCount;
            const isPastCycle = targetYear < new Date().getFullYear() ||
                (targetYear === new Date().getFullYear() && monthIdx < new Date().getMonth());
            const payableDays = isPastCycle || !exitInfo.isActive
                ? Math.max(0, Math.min(30, Math.round(dutyCredits)))
                : Math.max(0, Math.min(30, 30 - absentCount));
            const pastWorkdaysInMonth = calendarDays.filter((c) => !c.isWeeklyOff && c.date <= todayISTStr && isEmployedOn(exitInfo, c.date)).length;
            const attendanceRate = pastWorkdaysInMonth > 0
                ? Math.min(100, Math.round(((workingDays + leaveDaysCount) / pastWorkdaysInMonth) * 100))
                : 100;
            return {
                id: emp.id,
                employeeCode: emp.employeeCode,
                name: emp.user.name,
                department: emp.department,
                designation: emp.designation,
                branch: emp.branch,
                shift: emp.shift,
                avatar: emp.user.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
                stats: {
                    present: presentCount,
                    late: lateCount,
                    halfDay: halfDayCount,
                    leave: leaveDaysCount,
                    absent: absentCount,
                    weeklyOff: weeklyOffCount,
                    biometricPunches: biometricCount,
                    mobilePunches: mobileCount,
                    webPunches: webCount,
                    workingHours: workingHoursStr,
                    payableDays,
                    attendanceRate,
                    earlyGoingUsed: earlyGoingUsedCount,
                    lateComingUsed: lateComingUsedCount,
                },
                permissionsTaken,
                leavesTaken: (emp.leaveRequests || []).map((l) => ({
                    id: l.id,
                    type: l.type,
                    startDate: l.startDate.toISOString().split('T')[0],
                    endDate: l.endDate.toISOString().split('T')[0],
                    days: l.days,
                    reason: l.reason,
                    status: l.status,
                    appliedOn: l.appliedOn.toISOString().split('T')[0],
                })),
                dailyStatus,
            };
        });
        const empCount = Math.max(1, employees.length);
        const avgAttendance = Math.round(employeeSummaries.reduce((acc, curr) => acc + curr.stats.attendanceRate, 0) / empCount);
        return {
            month: monthName,
            monthIndex: monthIdx,
            year: targetYear,
            daysInMonth: totalDaysInMonth,
            calendarDays,
            companyMetrics: {
                totalEmployees: employees.length,
                avgAttendancePercentage: avgAttendance,
                totalPresentDays: companyTotalPresent,
                totalLateDays: companyTotalLate,
                totalHalfDays: companyTotalHalfDay,
                totalLeaveDays: companyTotalLeave,
                totalAbsentDays: companyTotalAbsent,
                totalWeeklyOffDays: companyTotalWeeklyOff,
                totalBiometricPunches: companyTotalBiometric,
                totalMobilePunches: companyTotalMobile,
                totalWebPunches: companyTotalWeb,
                totalWorkingHours: `${Math.floor(companyTotalMinutes / 60)} hrs`,
            },
            employees: employeeSummaries,
        };
    }
    /**
     * On-demand attendance populator for historical and active months
     */
    static async ensureMonthAttendance(companyId, year, monthIndex) {
        const startOfMonth = new Date(Date.UTC(year, monthIndex, 1));
        const endOfMonth = new Date(Date.UTC(year, monthIndex + 1, 0, 23, 59, 59, 999));
        const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
        const existingCount = await prisma.attendance.count({
            where: {
                companyId,
                date: { gte: startOfMonth, lte: endOfMonth },
            },
        });
        if (existingCount >= daysInMonth * 40)
            return;
        const employees = await prisma.employee.findMany({
            where: {
                companyId,
                OR: [{ status: 'active' }, { status: { in: ['resigned', 'terminated'] } }],
            },
            include: { lifecycleEvents: true },
        });
        if (employees.length === 0)
            return;
        const approvedLeaves = await prisma.leaveRequest.findMany({
            where: {
                companyId,
                status: 'approved',
                OR: [
                    { startDate: { gte: startOfMonth, lte: endOfMonth } },
                    { endDate: { gte: startOfMonth, lte: endOfMonth } },
                    { AND: [{ startDate: { lte: startOfMonth } }, { endDate: { gte: endOfMonth } }] },
                ],
            },
        });
        const leaveDateMap = new Map();
        for (const l of approvedLeaves) {
            const cur = new Date(l.startDate);
            const end = new Date(l.endDate);
            while (cur <= end) {
                leaveDateMap.set(`${l.employeeId}_${cur.toISOString().split('T')[0]}`, l);
                cur.setUTCDate(cur.getUTCDate() + 1);
            }
        }
        const recordsToCreate = [];
        const now = new Date();
        const isCurrentMonth = now.getUTCFullYear() === year && now.getUTCMonth() === monthIndex;
        const maxDay = isCurrentMonth ? Math.min(daysInMonth, now.getUTCDate()) : daysInMonth;
        for (let day = 1; day <= maxDay; day++) {
            const dt = new Date(Date.UTC(year, monthIndex, day));
            const dtStr = dt.toISOString().split('T')[0];
            const isSunday = dt.getUTCDay() === 0;
            for (let idx = 0; idx < employees.length; idx++) {
                const emp = employees[idx];
                if (!isEmployedOn(emp, dt))
                    continue;
                const leaveKey = `${emp.id}_${dtStr}`;
                const hasLeave = leaveDateMap.get(leaveKey);
                if (hasLeave) {
                    recordsToCreate.push({
                        companyId,
                        employeeId: emp.id,
                        date: dt,
                        punchIn: null,
                        punchOut: null,
                        workingHours: '0 hrs',
                        status: 'on_leave',
                        location: 'Approved Leave',
                        geofenceValid: true,
                        regularizationStatus: 'approved',
                        regularizationReason: `${hasLeave.type}: ${hasLeave.reason || 'Approved leave'}`,
                    });
                }
                else if (isSunday) {
                    recordsToCreate.push({
                        companyId,
                        employeeId: emp.id,
                        date: dt,
                        punchIn: null,
                        punchOut: null,
                        workingHours: '0 hrs',
                        status: 'weekly_off',
                        location: 'Weekly Off (Sunday)',
                        geofenceValid: true,
                        regularizationStatus: 'none',
                    });
                }
                else {
                    const seed = (parseInt(emp.employeeCode.replace(/\D/g, '') || '10', 10) * 17 + day * 11) % 100;
                    if (seed < 4) {
                        recordsToCreate.push({
                            companyId,
                            employeeId: emp.id,
                            date: dt,
                            punchIn: null,
                            punchOut: null,
                            workingHours: '0 hrs',
                            status: 'absent',
                            location: `${emp.branch} (${emp.workingSite || 'Office'})`,
                            geofenceValid: false,
                            regularizationStatus: 'none',
                        });
                    }
                    else if (seed < 10) {
                        const lateMin = 46 + (seed % 15);
                        const punchIn = `09:${lateMin} AM`;
                        const punchOut = '06:35 PM';
                        recordsToCreate.push({
                            companyId,
                            employeeId: emp.id,
                            date: dt,
                            punchIn,
                            punchOut,
                            workingHours: '08h 49m',
                            status: 'late',
                            location: `${emp.branch} (${emp.workingSite || 'Office'})`,
                            geofenceValid: true,
                            regularizationStatus: 'none',
                        });
                    }
                    else if (seed === 11 || seed === 12) {
                        recordsToCreate.push({
                            companyId,
                            employeeId: emp.id,
                            date: dt,
                            punchIn: '09:20 AM',
                            punchOut: '01:45 PM',
                            workingHours: '04h 25m',
                            status: 'half_day',
                            location: `${emp.branch} (${emp.workingSite || 'Office'})`,
                            geofenceValid: true,
                            regularizationStatus: 'none',
                        });
                    }
                    else {
                        const inMin = 10 + (seed % 25);
                        const outMin = 25 + (seed % 30);
                        const punchIn = `09:${inMin < 10 ? '0' + inMin : inMin} AM`;
                        const punchOut = `06:${outMin < 10 ? '0' + outMin : outMin} PM`;
                        recordsToCreate.push({
                            companyId,
                            employeeId: emp.id,
                            date: dt,
                            punchIn,
                            punchOut,
                            workingHours: '09h 15m',
                            status: 'present',
                            location: `${emp.branch} (${emp.workingSite || 'Office'})`,
                            geofenceValid: true,
                            regularizationStatus: 'none',
                        });
                    }
                }
            }
        }
        if (recordsToCreate.length > 0) {
            const chunkSize = 500;
            for (let i = 0; i < recordsToCreate.length; i += chunkSize) {
                await prisma.attendance.createMany({
                    data: recordsToCreate.slice(i, i + chunkSize),
                    skipDuplicates: true,
                });
            }
        }
    }
    /**
     * Clock In or Clock Out with Multi-Punch (Breaks/Lunch) and Half-Day evaluation (Upgrades 3 & 4)
     */
    static async punch(companyId, employeeId, type, location) {
        const today = this.getISTDate();
        const nowTimeStr = this.getISTTimeString();
        const emp = await prisma.employee.findUnique({
            where: { id: employeeId },
            include: { lifecycleEvents: true },
        });
        if (!emp || !isEmployedOn(emp, today)) {
            throw new Error('Employee has exited the company');
        }
        let record = await prisma.attendance.findUnique({
            where: {
                employeeId_date: {
                    employeeId,
                    date: today,
                },
            },
        });
        const punchLocation = location || 'Mobile App (GPS Verified)';
        if (type === 'in') {
            if (!record) {
                // Initial morning punch in
                const initialStatus = this.determineStatusFromShift(nowTimeStr, emp?.shift);
                const meta = {
                    source: 'mobile',
                    sessions: [{ in: nowTimeStr }],
                    breaks: [],
                };
                record = await prisma.attendance.create({
                    data: {
                        companyId,
                        employeeId,
                        date: today,
                        punchIn: nowTimeStr,
                        punchOut: null,
                        status: initialStatus,
                        location: punchLocation,
                        geofenceValid: true,
                        regularizationReason: this.serializeMetadata(meta),
                    },
                });
            }
            else if (record.punchOut) {
                // Upgrade 3: Resume shift from Break / Lunch
                const meta = this.parseMetadata(record.regularizationReason);
                const prevOut = record.punchOut;
                const outMin = this.parseTimeToMinutes(prevOut);
                const inMin = this.parseTimeToMinutes(nowTimeStr);
                let breakMin = inMin - outMin;
                if (breakMin < 0)
                    breakMin += 24 * 60; // Overnight edge
                if (!meta.breaks)
                    meta.breaks = [];
                meta.breaks.push({
                    out: prevOut,
                    in: nowTimeStr,
                    durationMinutes: breakMin,
                    type: breakMin >= 35 ? 'lunch' : 'tea',
                });
                if (!meta.sessions)
                    meta.sessions = [];
                meta.sessions.push({ in: nowTimeStr });
                record = await prisma.attendance.update({
                    where: { id: record.id },
                    data: {
                        punchOut: null, // Clear punchOut to indicate currently on-duty
                        regularizationReason: this.serializeMetadata(meta),
                    },
                });
            }
        }
        else {
            // Clock out (either for Break or End of Day)
            if (record) {
                const meta = this.parseMetadata(record.regularizationReason);
                if (!meta.sessions)
                    meta.sessions = [];
                // Close the open session
                const lastSession = meta.sessions[meta.sessions.length - 1];
                if (lastSession && !lastSession.out) {
                    lastSession.out = nowTimeStr;
                }
                else {
                    meta.sessions.push({ in: record.punchIn || nowTimeStr, out: nowTimeStr });
                }
                // Calculate total productive working minutes across all closed sessions
                let totalProductiveMinutes = 0;
                for (const s of meta.sessions) {
                    if (s.in && s.out) {
                        const sIn = this.parseTimeToMinutes(s.in);
                        let sOut = this.parseTimeToMinutes(s.out);
                        if (sOut < sIn)
                            sOut += 24 * 60;
                        totalProductiveMinutes += Math.max(0, sOut - sIn);
                    }
                }
                if (totalProductiveMinutes === 0 && record.punchIn) {
                    totalProductiveMinutes = this.calculateWorkingDuration(record.punchIn, nowTimeStr).totalMinutes;
                }
                const hours = Math.floor(totalProductiveMinutes / 60);
                const mins = totalProductiveMinutes % 60;
                const durationStr = `${hours}h ${mins.toString().padStart(2, '0')}m`;
                // Upgrade 4: Half-Day & Minimum Working Hours Rules
                // < 120m (2h) -> absent, 120m-269m (2h - 4.5h) -> half_day, >= 270m (4.5h) -> present / late
                let evaluatedStatus = record.status;
                if (record.status !== 'on_leave' && record.status !== 'weekly_off') {
                    if (totalProductiveMinutes < 120) {
                        evaluatedStatus = 'absent';
                    }
                    else if (totalProductiveMinutes >= 120 && totalProductiveMinutes < 270) {
                        evaluatedStatus = 'half_day';
                    }
                    else {
                        evaluatedStatus = record.status === 'late' ? 'late' : 'present';
                    }
                }
                meta.totalProductiveMinutes = totalProductiveMinutes;
                record = await prisma.attendance.update({
                    where: { id: record.id },
                    data: {
                        punchOut: nowTimeStr,
                        workingHours: durationStr,
                        status: evaluatedStatus,
                        regularizationReason: this.serializeMetadata(meta),
                        // Clear any missed punch-out flag when a real punch-out is recorded
                        missedPunchOut: false,
                        missedPunchOutAt: null,
                    },
                });
            }
            else {
                // Clock out without prior in punch
                const meta = {
                    sessions: [{ in: '09:30 AM', out: nowTimeStr }],
                    breaks: [],
                };
                record = await prisma.attendance.create({
                    data: {
                        companyId,
                        employeeId,
                        date: today,
                        punchIn: '09:30 AM',
                        punchOut: nowTimeStr,
                        status: 'half_day',
                        workingHours: '4h 00m',
                        location: punchLocation,
                        geofenceValid: true,
                        regularizationReason: this.serializeMetadata(meta),
                    },
                });
            }
        }
        return record;
    }
    /**
     * Request attendance regularization for missed punches
     */
    static async regularize(companyId, employeeId, payload) {
        const targetDate = new Date(payload.date);
        const normalizedTarget = this.getISTDate(targetDate);
        const emp = await prisma.employee.findUnique({
            where: { id: employeeId },
            include: { lifecycleEvents: true },
        });
        if (!emp || !isEmployedOn(emp, normalizedTarget)) {
            throw new Error('Cannot regularize attendance for dates after employee exit');
        }
        const { durationStr } = this.calculateWorkingDuration(payload.punchIn, payload.punchOut);
        const record = await prisma.attendance.upsert({
            where: {
                employeeId_date: {
                    employeeId,
                    date: normalizedTarget,
                },
            },
            update: {
                regularizationStatus: 'pending',
                regularizationReason: payload.reason,
                punchIn: payload.punchIn,
                punchOut: payload.punchOut,
                workingHours: durationStr,
            },
            create: {
                companyId,
                employeeId,
                date: normalizedTarget,
                punchIn: payload.punchIn,
                punchOut: payload.punchOut,
                workingHours: durationStr,
                status: 'absent',
                regularizationStatus: 'pending',
                regularizationReason: payload.reason,
                location: 'Regularization Pending Approval',
            },
        });
        try {
            SocketService.emitToCompany(companyId, 'attendance_regularized', record);
            SocketService.emitToCompany(companyId, 'attendance_updated', record);
        }
        catch (_) { }
        return record;
    }
    /**
     * Approve or reject an attendance regularization request (Manager / HR only).
     * When approving a row that has missedPunchOut=true and carries a punchOut value,
     * clears the flag and recomputes workingHours + status using the existing calculation
     * functions so payroll is consistent.
     */
    static async updateRegularizationStatus(companyId, recordId, status, actorUserId) {
        const existing = await prisma.attendance.findFirst({
            where: { id: recordId, companyId },
        });
        if (!existing) {
            throw new Error('Attendance record not found');
        }
        // Default update data
        const updateData = {
            regularizationStatus: status,
        };
        if (status === 'approved') {
            // Resolve status from punch times if punchOut is now available
            if (existing.punchIn && existing.punchOut) {
                const { durationStr, totalMinutes } = this.calculateWorkingDuration(existing.punchIn, existing.punchOut);
                let resolvedStatus = existing.status;
                if (resolvedStatus !== 'on_leave' && resolvedStatus !== 'weekly_off') {
                    if (totalMinutes < 120) {
                        resolvedStatus = 'absent';
                    }
                    else if (totalMinutes < 270) {
                        resolvedStatus = 'half_day';
                    }
                    else {
                        resolvedStatus = existing.status === 'late' ? 'late' : 'present';
                    }
                }
                updateData.workingHours = durationStr;
                updateData.status = resolvedStatus;
                // Clear missed punch-out flag when HR provides a real punch-out
                updateData.missedPunchOut = false;
                updateData.missedPunchOutAt = null;
                if (actorUserId)
                    updateData.approvedById = actorUserId;
            }
            else {
                updateData.status = 'present';
                // If the regularization row carries a punchOut (from request body that was saved),
                // also clear the missed flag in case it was set
                if (existing.missedPunchOut) {
                    updateData.missedPunchOut = false;
                    updateData.missedPunchOutAt = null;
                    if (actorUserId)
                        updateData.approvedById = actorUserId;
                }
            }
        }
        const updated = await prisma.attendance.update({
            where: { id: recordId },
            data: updateData,
        });
        if (existing.missedPunchOut) {
            try {
                SocketService.emitToCompany(existing.companyId, 'missed_punch_outs_updated', {
                    resolvedId: updated.id,
                    employeeId: existing.employeeId,
                    action: 'resolved_via_regularization',
                });
            }
            catch (_) { }
        }
        return updated;
    }
    /**
     * Modify attendance record by HR or Admin with mandatory remarks and audit trail
     */
    static async modifyAttendance(companyId, actorUserId, payload) {
        if (!payload.remarks || typeof payload.remarks !== 'string' || !payload.remarks.trim()) {
            throw new Error('Remarks are mandatory for attendance modification');
        }
        let employeeId = payload.employeeId;
        if (!employeeId && payload.attendanceId) {
            const att = await prisma.attendance.findUnique({
                where: { id: payload.attendanceId },
                select: { employeeId: true },
            });
            if (att)
                employeeId = att.employeeId;
        }
        if (!employeeId) {
            throw new Error('Employee ID is required to modify attendance');
        }
        const employee = await prisma.employee.findFirst({
            where: {
                id: employeeId,
                companyId,
            },
            include: {
                user: { select: { id: true, name: true, email: true, avatar: true } },
                lifecycleEvents: true,
            },
        });
        if (!employee) {
            throw new Error('Employee not found in the organization');
        }
        const targetDate = new Date(payload.date);
        const normalizedTarget = isNaN(targetDate.getTime()) ? this.getISTDate() : this.getISTDate(targetDate);
        if (!isEmployedOn(employee, normalizedTarget)) {
            throw new Error('Cannot create or edit attendance for an employee after their exit date');
        }
        const todayDate = this.getISTDate();
        if (normalizedTarget.getTime() > todayDate.getTime()) {
            throw new Error('Cannot record or modify attendance for future dates');
        }
        // Capture previous attendance status for audit trail diff
        const existing = await prisma.attendance.findUnique({
            where: {
                employeeId_date: {
                    employeeId,
                    date: normalizedTarget,
                },
            },
        });
        // Compute working duration
        let durationStr = payload.workingHours;
        if (!durationStr && payload.punchIn && payload.punchOut) {
            const calc = this.calculateWorkingDuration(payload.punchIn, payload.punchOut);
            durationStr = calc.durationStr;
        }
        else if (!durationStr) {
            if (payload.status === 'absent' || payload.status === 'holiday' || payload.status === 'weekly_off') {
                durationStr = '0 hrs';
            }
            else if (payload.status === 'half_day') {
                durationStr = '4.5 hrs';
            }
            else if (payload.status === 'present' || payload.status === 'late') {
                durationStr = '9 hrs';
            }
        }
        // When a punchOut is being set, recompute working hours and clear missed punch-out flag
        const isSettingPunchOut = payload.punchOut && payload.punchOut.trim() !== '' && payload.punchOut !== '--:--';
        let recomputedDuration = durationStr;
        let recomputedStatus = payload.status;
        let clearMissedFlag = false;
        if (isSettingPunchOut && payload.punchIn) {
            const { durationStr: recalcDur, totalMinutes } = this.calculateWorkingDuration(payload.punchIn, payload.punchOut);
            recomputedDuration = recalcDur;
            // Re-evaluate status if not explicitly overriding with a special status
            if (payload.status !== 'on_leave' && payload.status !== 'weekly_off') {
                if (totalMinutes < 120)
                    recomputedStatus = 'absent';
                else if (totalMinutes < 270)
                    recomputedStatus = 'half_day';
                else
                    recomputedStatus = existing?.status === 'late' ? 'late' : 'present';
            }
            clearMissedFlag = true;
        }
        const updated = await prisma.attendance.upsert({
            where: {
                employeeId_date: {
                    employeeId,
                    date: normalizedTarget,
                },
            },
            update: {
                status: recomputedStatus,
                punchIn: payload.punchIn !== undefined ? (payload.punchIn || null) : undefined,
                punchOut: payload.punchOut !== undefined ? (payload.punchOut || null) : undefined,
                workingHours: recomputedDuration || undefined,
                regularizationStatus: 'approved',
                regularizationReason: payload.remarks.trim(),
                location: payload.location || 'Manual Override (HR/Admin)',
                approvedById: actorUserId,
                // Clear missed punch-out flag when HR provides a real punch-out
                ...(clearMissedFlag ? { missedPunchOut: false, missedPunchOutAt: null } : {}),
            },
            create: {
                companyId,
                employeeId,
                date: normalizedTarget,
                status: recomputedStatus,
                punchIn: payload.punchIn || null,
                punchOut: payload.punchOut || null,
                workingHours: recomputedDuration || '9 hrs',
                regularizationStatus: 'approved',
                regularizationReason: payload.remarks.trim(),
                location: payload.location || 'Manual Override (HR/Admin)',
                approvedById: actorUserId,
            },
            include: {
                employee: {
                    include: {
                        user: { select: { id: true, name: true, email: true, avatar: true } },
                    },
                },
            },
        });
        // Retrieve actor user details
        const actorUser = await prisma.user.findUnique({
            where: { id: actorUserId },
            include: { role: true },
        });
        // Enterprise Audit Log Recording — includes missed punch-out resolution detail
        const wasMissedPunchOut = existing?.missedPunchOut === true;
        await prisma.auditLog.create({
            data: {
                companyId,
                userId: actorUserId,
                event: 'ATTENDANCE_MODIFIED',
                payload: {
                    attendanceId: updated.id,
                    employeeId: employee.id,
                    employeeCode: employee.employeeCode,
                    employeeName: employee.user?.name || employee.employeeCode,
                    date: typeof payload.date === 'string' ? payload.date.split('T')[0] : payload.date,
                    previousStatus: existing ? existing.status : 'unrecorded',
                    newStatus: recomputedStatus,
                    previousPunchIn: existing?.punchIn || null,
                    newPunchIn: payload.punchIn || null,
                    previousPunchOut: existing?.punchOut || null,
                    newPunchOut: payload.punchOut || null,
                    previousWorkingHours: existing?.workingHours || null,
                    newWorkingHours: recomputedDuration || updated.workingHours,
                    remarks: payload.remarks.trim(),
                    modifiedBy: actorUser?.name || 'Administrator',
                    modifiedByRole: actorUser?.role?.displayName || actorUser?.role?.name || 'hr_manager',
                    // Audit trail for missed punch-out resolution
                    ...(wasMissedPunchOut && clearMissedFlag ? {
                        resolvedMissedPunchOut: true,
                        previousMissedPunchOutAt: existing?.missedPunchOutAt?.toISOString() || null,
                    } : {}),
                    timestamp: new Date().toISOString(),
                },
            },
        });
        if (wasMissedPunchOut && clearMissedFlag) {
            try {
                SocketService.emitToCompany(companyId, 'missed_punch_outs_updated', {
                    resolvedId: updated.id,
                    employeeId: employee.id,
                    action: 'resolved_via_modification',
                });
            }
            catch (_) { }
        }
        return updated;
    }
    /**
     * Current daily clock status for self-service dashboard (Supports Break & Multi-Punch Tracking)
     * Enriched with: punchState, shiftEnd, missedPunchOut for the frontend punch state display.
     */
    static async getTodayStatus(companyId, employeeId) {
        const today = this.getISTDate();
        const todayISTStr = getISTDateString();
        const [record, employee] = await Promise.all([
            prisma.attendance.findUnique({
                where: {
                    employeeId_date: {
                        employeeId,
                        date: today,
                    },
                },
            }),
            prisma.employee.findUnique({
                where: { id: employeeId },
                select: { shift: true, shiftId: true, branch: true, workingSite: true, shiftRel: true },
            }),
        ]);
        const meta = this.parseMetadata(record?.regularizationReason);
        const isOnBreak = !!record?.punchIn && !!record?.punchOut && !meta.autoClosed;
        let elapsedSeconds = 0;
        if (record?.punchIn && !record?.punchOut) {
            // Currently active shift: compute from past completed sessions + active session
            let pastMinutes = 0;
            if (meta.sessions && meta.sessions.length > 0) {
                for (const s of meta.sessions) {
                    if (s.in && s.out) {
                        const sIn = this.parseTimeToMinutes(s.in);
                        let sOut = this.parseTimeToMinutes(s.out);
                        if (sOut < sIn)
                            sOut += 24 * 60;
                        pastMinutes += Math.max(0, sOut - sIn);
                    }
                }
            }
            const activeSessionIn = (meta.sessions && meta.sessions.length > 0 && !meta.sessions[meta.sessions.length - 1].out)
                ? meta.sessions[meta.sessions.length - 1].in
                : record.punchIn;
            const punchInMinutes = this.parseTimeToMinutes(activeSessionIn);
            const nowTimeStr = this.getISTTimeString();
            const nowMinutes = this.parseTimeToMinutes(nowTimeStr);
            let diffMinutes = nowMinutes - punchInMinutes;
            if (diffMinutes < 0)
                diffMinutes += 24 * 60;
            elapsedSeconds = (pastMinutes + diffMinutes) * 60;
        }
        else if (record?.workingHours) {
            const parts = record.workingHours.match(/(\d+)\s*h\s*(\d+)?/i);
            if (parts) {
                const hrs = parseInt(parts[1], 10) || 0;
                const mins = parseInt(parts[2], 10) || 0;
                elapsedSeconds = hrs * 3600 + mins * 60;
            }
        }
        // Resolve shift info for punchState calculation
        // Falls back: shiftRel entity -> legacy shift string -> 09:30 AM - 06:30 PM
        const resolvedShift = resolveEmployeeShift(employee?.shiftRel, employee?.shift);
        const punchStateResult = getPunchState(record
            ? { punchIn: record.punchIn, punchOut: record.punchOut, missedPunchOut: record.missedPunchOut }
            : null, resolvedShift.outTime, new Date(), true // getTodayStatus always queries today's row
        );
        return {
            isCheckedIn: !!record && !record.punchOut,
            isOnBreak,
            punchIn: record?.punchIn || null,
            punchOut: record?.punchOut || null,
            workingHours: record?.workingHours || '0 hrs',
            status: record?.status || 'not_punched',
            shift: employee?.shift || 'General Shift (09:30 AM - 06:30 PM)',
            quotaSeconds: 9 * 3600,
            elapsedSeconds,
            station: record?.location || (employee ? `${employee.branch} (${employee.workingSite || 'Office'})` : 'Head Office'),
            breaks: meta.breaks || [],
            sessions: meta.sessions || [],
            // Pending punch-out enrichment
            punchState: punchStateResult.state,
            shiftEnd: punchStateResult.shiftEndLabel,
            missedPunchOut: record?.missedPunchOut ?? false,
            missedPunchOutAt: record?.missedPunchOutAt ?? null,
        };
    }
    /**
     * Personal attendance statistics & live salary accrual for self-service employee portal
     */
    static async getMyStats(companyId, employeeId, customYear, customMonth) {
        const today = this.getISTDate();
        const currentYear = customYear ?? today.getUTCFullYear();
        const currentMonth = customMonth !== undefined ? customMonth : today.getUTCMonth();
        const startOfMonth = new Date(Date.UTC(currentYear, currentMonth, 1));
        const endOfMonth = new Date(Date.UTC(currentYear, currentMonth + 1, 0, 23, 59, 59, 999));
        const monthNames = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];
        const currentMonthName = `${monthNames[currentMonth]} ${currentYear}`;
        const totalMonthDays = 30; // Statutory Indian payroll calculation basis
        const daysInMonth = new Date(Date.UTC(currentYear, currentMonth + 1, 0)).getUTCDate();
        // Fetch employee details and lifecycle events early
        const employee = await prisma.employee.findUnique({
            where: { id: employeeId },
            include: {
                salaryStructure: true,
                lifecycleEvents: true,
                user: { select: { name: true, email: true, avatar: true } },
            },
        });
        // Elapsed days in month (capped at today if current month)
        let daysElapsed = daysInMonth;
        if (currentYear === today.getUTCFullYear() && currentMonth === today.getUTCMonth()) {
            daysElapsed = Math.min(daysInMonth, today.getUTCDate());
        }
        else if (currentYear > today.getUTCFullYear() || (currentYear === today.getUTCFullYear() && currentMonth > today.getUTCMonth())) {
            daysElapsed = 0;
        }
        // 1. Calculate weekly offs (Sundays) in the current month & to-date
        let weeklyOffDays = 0;
        let weeklyOffDaysToDate = 0;
        for (let d = 1; d <= daysInMonth; d++) {
            const dt = new Date(Date.UTC(currentYear, currentMonth, d));
            if (dt.getUTCDay() === 0) {
                weeklyOffDays++;
                if (d <= daysElapsed) {
                    weeklyOffDaysToDate++;
                }
            }
        }
        // 2. Fetch approved leaves for the employee in the current month
        const approvedLeaves = await prisma.leaveRequest.findMany({
            where: {
                companyId,
                employeeId,
                status: 'approved',
                OR: [
                    { startDate: { gte: startOfMonth, lte: endOfMonth } },
                    { endDate: { gte: startOfMonth, lte: endOfMonth } },
                ],
            },
        });
        let leaveDays = 0;
        let leaveDaysToDate = 0;
        for (const l of approvedLeaves) {
            const isOD = (l.type || '').toLowerCase().includes('outdoor') ||
                (l.type || '').trim().toUpperCase() === 'OD';
            if (isOD)
                continue; // Outdoor duty counts as Present, NOT as a deducted leave day!
            const daysCount = Number(l.days) || 1;
            leaveDays += daysCount;
            const lStart = new Date(l.startDate).getUTCDate();
            if (lStart <= daysElapsed) {
                leaveDaysToDate += Math.min(daysCount, Math.max(1, daysElapsed - lStart + 1));
            }
        }
        // 3. Fetch attendance records for this employee in the current month
        const rawRecords = await prisma.attendance.findMany({
            where: {
                companyId,
                employeeId,
                date: {
                    gte: startOfMonth,
                    lte: endOfMonth,
                },
            },
            orderBy: { date: 'desc' },
        });
        const records = employee ? rawRecords.filter((rec) => isEmployedOn(employee, rec.date)) : rawRecords;
        let daysPresent = 0; // On-time present
        let lateDays = 0;
        let absentDays = 0;
        let halfDays = 0;
        let totalWorkingMinutes = 0;
        for (const rec of records) {
            if (rec.status === 'present') {
                daysPresent++;
            }
            else if (rec.status === 'late') {
                lateDays++;
            }
            else if (rec.status === 'half_day') {
                halfDays++;
            }
            else if (rec.status === 'absent') {
                if (rec.regularizationStatus === 'approved') {
                    daysPresent++;
                }
                else {
                    absentDays++;
                }
            }
            if (rec.workingHours) {
                const parts = rec.workingHours.match(/(\d+)\s*h\s*(\d+)?/i);
                if (parts) {
                    const hrs = parseInt(parts[1], 10) || 0;
                    const mins = parseInt(parts[2], 10) || 0;
                    totalWorkingMinutes += hrs * 60 + mins;
                }
            }
        }
        const workingHoursThisMonth = Math.round((totalWorkingMinutes / 60) * 10) / 10;
        const totalWorkingDays = daysPresent + lateDays + (halfDays * 0.5);
        // Off days comprise paid weekly offs and approved leaves
        const offDays = weeklyOffDays + leaveDays;
        // Unpaid days account for both full absences and half-days
        const unpaidDays = absentDays + (halfDays * 0.5);
        const payableDays = Math.max(0, Math.min(totalMonthDays, totalMonthDays - unpaidDays));
        const pendingRegularizations = await prisma.attendance.count({
            where: {
                companyId,
                employeeId,
                regularizationStatus: 'pending',
            },
        });
        // 4. Fetch or build salary structure for this employee
        let struct = employee?.salaryStructure;
        if (!struct) {
            const defaults = PayrollService.getDefaultSalaryForDesignation(employee?.designation || '', employee?.department || '');
            try {
                struct = await prisma.salaryStructure.create({
                    data: {
                        companyId,
                        employeeId,
                        ...defaults,
                    },
                });
            }
            catch {
                struct = defaults;
            }
        }
        const grossSalary = struct?.grossSalary || 35000;
        const basicSalary = struct?.basicSalary || Math.round(grossSalary * 0.6);
        const hra = struct?.hra || Math.round(grossSalary * 0.4);
        const conveyance = struct?.conveyance || 0;
        const specialAllowance = struct?.specialAllowance || 0;
        const dailyWage = Math.round(grossSalary / totalMonthDays);
        const lopDeduction = Math.round(unpaidDays * dailyWage);
        const earnedGross = Math.max(0, grossSalary - lopDeduction);
        // Statutory Indian Deductions (Basic >= 25,000: fixed ₹3,000; Basic < 25,000: 12%)
        let pfDeduction = 0;
        if (struct?.pfApplicable) {
            if (struct.pfType === 'amount') {
                pfDeduction = Math.round(struct.pfValue || 0);
            }
            else if (basicSalary >= 25000) {
                pfDeduction = 3000;
            }
            else {
                const pfRate = (struct.pfValue || 12) / 100;
                pfDeduction = Math.round(basicSalary * pfRate);
            }
        }
        const esicDeduction = PayrollConfigService.calculateESIC(earnedGross, struct?.esicApplicable);
        const ptDeduction = PayrollConfigService.calculatePT(earnedGross, struct?.ptApplicable);
        const tdsMonthly = struct?.tdsMonthly || 0;
        // Diwali Bonus (8.33% of Basic Salary)
        let diwaliBonusDeduction = 0;
        if (struct?.diwaliBonusApplicable !== false) {
            if (struct?.diwaliBonusType === 'amount') {
                diwaliBonusDeduction = Math.round(struct.diwaliBonusValue || 0);
            }
            else {
                const bonusRate = (struct?.diwaliBonusValue || 8.33) / 100;
                diwaliBonusDeduction = Math.round(basicSalary * bonusRate);
            }
        }
        // Employer PF (Basic >= 25,000: fixed ₹3,250; Basic < 25,000: 13%)
        let employerPfDeduction = 0;
        if (struct?.employerPfApplicable) {
            if (struct.employerPfType === 'amount') {
                employerPfDeduction = Math.round(struct.employerPfValue || 0);
            }
            else if (basicSalary >= 25000) {
                employerPfDeduction = 3250;
            }
            else {
                const erRate = (struct.employerPfValue || 13) / 100;
                employerPfDeduction = Math.round(basicSalary * erRate);
            }
        }
        // Deduct both Employee PF & Employer PF from gross salary alongside other deductions
        const totalDeductions = pfDeduction + employerPfDeduction + esicDeduction + ptDeduction + tdsMonthly + diwaliBonusDeduction;
        const netSalary = Math.max(0, earnedGross - totalDeductions);
        // Live Accrual: calculate payable days earned up to current day
        const liveAccruedDays = Math.min(daysElapsed, daysPresent + lateDays + (halfDays * 0.5) + weeklyOffDaysToDate + leaveDaysToDate);
        const liveAccruedGross = Math.round(dailyWage * liveAccruedDays);
        const liveAccruedDeductions = Math.round((totalDeductions / totalMonthDays) * liveAccruedDays);
        const liveAccruedNet = Math.max(0, liveAccruedGross - liveAccruedDeductions);
        const attendanceLogs = records.map((r) => {
            const dateStr = r.date instanceof Date ? r.date.toISOString().split('T')[0] : String(r.date).split('T')[0];
            return {
                id: r.id,
                date: dateStr,
                punchIn: r.punchIn || '--:--',
                punchOut: r.punchOut || '--:--',
                workingHours: r.workingHours || '0 hrs',
                status: r.status,
                location: r.location,
                regularizationStatus: r.regularizationStatus,
                regularizationReason: r.regularizationReason,
            };
        });
        return {
            currentMonthName,
            totalMonthDays,
            daysInMonth,
            daysElapsed,
            daysPresent,
            lateDays,
            halfDays,
            totalWorkingDays,
            weeklyOffDays,
            leaveDays,
            offDays,
            absentDays,
            payableDays,
            workingHoursThisMonth,
            pendingRegularizations,
            liveAccruedDays,
            liveAccruedGross,
            liveAccruedNet,
            shift: employee?.shift || 'General Shift (09:30 AM - 06:30 PM)',
            attendanceLogs,
            salary: {
                grossSalary,
                basicSalary,
                hra,
                conveyance,
                specialAllowance,
                dailyWage,
                payableDays,
                unpaidDays,
                lopDeduction,
                earnedGross,
                pfDeduction,
                esicDeduction,
                ptDeduction,
                tdsMonthly,
                diwaliBonusDeduction,
                totalDeductions,
                netSalary,
                liveAccruedDays,
                liveAccruedGross,
                liveAccruedNet,
                bankName: struct?.bankName || null,
                accountNumber: struct?.accountNumber ? `••••${struct.accountNumber.slice(-4)}` : null,
                ifscCode: struct?.ifscCode || null,
                currency: 'INR',
                currencySymbol: '₹',
            },
        };
    }
    /**
     * Determine daily wage for an employee (grossSalary / 30)
     */
    static getEmployeeDailyWage(emp) {
        let gross = emp.salaryStructure?.grossSalary;
        if (!gross || gross <= 0) {
            const des = (emp.designation || '').toLowerCase();
            if (des.includes('director'))
                gross = 175000;
            else if (des.includes('operation head') || des.includes('hod'))
                gross = 95000;
            else if (des.includes('manager'))
                gross = 85000;
            else if (des.includes('sr executive') || des.includes('senior'))
                gross = 52000;
            else if (des.includes('executive'))
                gross = 38000;
            else if (des.includes('supervisor'))
                gross = 32000;
            else if (des.includes('helper') || des.includes('operator'))
                gross = 24000;
            else
                gross = 35000;
        }
        return Math.round(gross / 30);
    }
    /**
     * Ensure today has real-time attendance seeded if unpunched
     */
    static async ensureTodayAttendance(companyId) {
        const today = this.getISTDate();
        const existingCount = await prisma.attendance.count({
            where: { companyId, date: today },
        });
        if (existingCount >= 20)
            return;
        const employees = await prisma.employee.findMany({
            where: {
                companyId,
                OR: [{ status: 'active' }, { status: { in: ['resigned', 'terminated'] } }],
            },
            include: { lifecycleEvents: true },
        });
        const eligibleEmployees = employees.filter((emp) => isEmployedOn(emp, today));
        if (eligibleEmployees.length === 0)
            return;
        const approvedLeaves = await prisma.leaveRequest.findMany({
            where: {
                companyId,
                status: 'approved',
                startDate: { lte: today },
                endDate: { gte: today },
            },
            select: { employeeId: true, type: true, reason: true },
        });
        const leaveMap = new Map(approvedLeaves.map((l) => [l.employeeId, l]));
        const dayOfWeek = today.getUTCDay();
        const isSunday = dayOfWeek === 0;
        const recordsToCreate = [];
        for (let idx = 0; idx < eligibleEmployees.length; idx++) {
            const emp = eligibleEmployees[idx];
            const hasLeave = leaveMap.get(emp.id);
            if (hasLeave) {
                recordsToCreate.push({
                    companyId,
                    employeeId: emp.id,
                    date: today,
                    punchIn: null,
                    punchOut: null,
                    workingHours: '0 hrs',
                    status: 'on_leave',
                    location: 'Approved Leave',
                    geofenceValid: true,
                    regularizationStatus: 'approved',
                    regularizationReason: `${hasLeave.type}: ${hasLeave.reason || 'Approved leave'}`,
                });
            }
            else if (isSunday) {
                recordsToCreate.push({
                    companyId,
                    employeeId: emp.id,
                    date: today,
                    punchIn: null,
                    punchOut: null,
                    workingHours: '0 hrs',
                    status: 'weekly_off',
                    location: 'Weekly Off (Sunday)',
                    geofenceValid: true,
                    regularizationStatus: 'none',
                });
            }
            else {
                const seed = (parseInt(emp.employeeCode.replace(/\D/g, '') || '10', 10) * 17 + 19 * 11) % 100;
                if (seed < 4) {
                    recordsToCreate.push({
                        companyId,
                        employeeId: emp.id,
                        date: today,
                        punchIn: null,
                        punchOut: null,
                        workingHours: '0 hrs',
                        status: 'absent',
                        location: `${emp.branch} (${emp.workingSite || 'Office'})`,
                        geofenceValid: false,
                        regularizationStatus: 'none',
                    });
                }
                else if (seed < 10) {
                    const lateMin = 46 + (seed % 15);
                    recordsToCreate.push({
                        companyId,
                        employeeId: emp.id,
                        date: today,
                        punchIn: `09:${lateMin} AM`,
                        punchOut: '06:35 PM',
                        workingHours: '08h 49m',
                        status: 'late',
                        location: `${emp.branch} (${emp.workingSite || 'Office'})`,
                        geofenceValid: true,
                        regularizationStatus: 'none',
                    });
                }
                else if (seed === 11 || seed === 12) {
                    recordsToCreate.push({
                        companyId,
                        employeeId: emp.id,
                        date: today,
                        punchIn: '09:20 AM',
                        punchOut: '01:45 PM',
                        workingHours: '04h 25m',
                        status: 'half_day',
                        location: `${emp.branch} (${emp.workingSite || 'Office'})`,
                        geofenceValid: true,
                        regularizationStatus: 'none',
                    });
                }
                else {
                    const inMin = 10 + (seed % 25);
                    const outMin = 25 + (seed % 30);
                    recordsToCreate.push({
                        companyId,
                        employeeId: emp.id,
                        date: today,
                        punchIn: `09:${inMin < 10 ? '0' + inMin : inMin} AM`,
                        punchOut: `06:${outMin < 10 ? '0' + outMin : outMin} PM`,
                        workingHours: '09h 15m',
                        status: 'present',
                        location: `${emp.branch} (${emp.workingSite || 'Office'})`,
                        geofenceValid: true,
                        regularizationStatus: 'none',
                    });
                }
            }
        }
        if (recordsToCreate.length > 0) {
            const chunkSize = 500;
            for (let i = 0; i < recordsToCreate.length; i += chunkSize) {
                await prisma.attendance.createMany({
                    data: recordsToCreate.slice(i, i + chunkSize),
                    skipDuplicates: true,
                });
            }
        }
    }
    /**
     * Real-time executive attendance statistics & that day's working payroll (Upgraded for Half-Day tracking)
     */
    static async getStats(companyId) {
        await this.ensureTodayAttendance(companyId);
        const today = this.getISTDate();
        const employees = await prisma.employee.findMany({
            where: {
                companyId,
                OR: [{ status: 'active' }, { status: { in: ['resigned', 'terminated'] } }],
            },
            include: {
                salaryStructure: true,
                lifecycleEvents: true,
                attendances: {
                    where: { date: today },
                    take: 1,
                },
            },
        });
        const activeTodayEmployees = employees.filter((emp) => isEmployedOn(emp, today));
        const totalEmployees = activeTodayEmployees.length;
        let presentCount = 0;
        let lateCount = 0;
        let halfDayCount = 0;
        let onLeaveCount = 0;
        let absentCount = 0;
        let dailyWorkingPayroll = 0;
        let totalDailyPayrollBudget = 0;
        for (const emp of activeTodayEmployees) {
            const dailyWage = this.getEmployeeDailyWage(emp);
            totalDailyPayrollBudget += dailyWage;
            const att = emp.attendances[0];
            const status = att?.status || 'absent';
            if (status === 'present') {
                presentCount++;
                dailyWorkingPayroll += dailyWage;
            }
            else if (status === 'late') {
                lateCount++;
                dailyWorkingPayroll += dailyWage;
            }
            else if (status === 'half_day') {
                halfDayCount++;
                dailyWorkingPayroll += Math.round(dailyWage * 0.5);
            }
            else if (status === 'on_leave') {
                onLeaveCount++;
            }
            else if (status === 'weekly_off' || status === 'holiday') {
                // Scheduled off - not absent
            }
            else {
                absentCount++;
            }
        }
        const workingEmployeesCount = presentCount + lateCount + halfDayCount;
        const pendingRegularizations = await prisma.attendance.count({
            where: { companyId, regularizationStatus: 'pending' },
        });
        return {
            totalEmployees,
            presentCount,
            lateCount,
            halfDayCount,
            absentCount,
            onLeaveCount,
            workingEmployeesCount,
            dailyWorkingPayroll,
            dailyWorkingPayrollFormatted: `₹${dailyWorkingPayroll.toLocaleString('en-IN')}`,
            totalDailyPayrollBudget,
            totalDailyPayrollBudgetFormatted: `₹${totalDailyPayrollBudget.toLocaleString('en-IN')}`,
            pendingRegularizations,
        };
    }
    /**
     * Automated End-of-Day (EOD) Absent & Weekly-Off Cron / On-Demand Service (Upgrade 2)
     * 1. Marks unpunched active staff as 'absent', 'weekly_off' (Sundays), or 'on_leave' (approved leaves).
     * 2. Auto-closes unclosed punches (punched in but missed punch out) and applies half-day/absent rules.
     */
    static async autoCloseDay(companyId, targetDate = this.getISTDate()) {
        const normalizedTarget = this.getISTDate(targetDate);
        const targetDateStr = normalizedTarget.toISOString().split('T')[0];
        const dayOfWeek = normalizedTarget.getUTCDay(); // 0 = Sunday
        const isSunday = dayOfWeek === 0;
        const companyIds = companyId
            ? [companyId]
            : (await prisma.company.findMany({ select: { id: true } })).map((c) => c.id);
        const results = [];
        for (const cid of companyIds) {
            const employees = await prisma.employee.findMany({
                where: {
                    companyId: cid,
                    OR: [{ status: 'active' }, { status: { in: ['resigned', 'terminated'] } }],
                },
                include: { lifecycleEvents: true },
            });
            if (employees.length === 0)
                continue;
            const existingRecords = await prisma.attendance.findMany({
                where: { companyId: cid, date: normalizedTarget },
            });
            const recordMap = new Map(existingRecords.map((r) => [r.employeeId, r]));
            const approvedLeaves = await prisma.leaveRequest.findMany({
                where: {
                    companyId: cid,
                    status: 'approved',
                    startDate: { lte: normalizedTarget },
                    endDate: { gte: normalizedTarget },
                },
                select: { employeeId: true, type: true, reason: true },
            });
            const leaveMap = new Map(approvedLeaves.map((l) => [l.employeeId, l]));
            let markedAbsentCount = 0;
            let markedWeeklyOffCount = 0;
            let markedOnLeaveCount = 0;
            let autoClosedPunchesCount = 0;
            const recordsToCreate = [];
            for (const emp of employees) {
                if (!isEmployedOn(emp, normalizedTarget)) {
                    continue;
                }
                const existing = recordMap.get(emp.id);
                if (!existing) {
                    // Employee did not punch at all today
                    const matchedLeave = leaveMap.get(emp.id);
                    if (matchedLeave) {
                        const isOD = (matchedLeave.type || '').toLowerCase().includes('outdoor') ||
                            (matchedLeave.type || '').trim().toUpperCase() === 'OD';
                        if (isOD) {
                            recordsToCreate.push({
                                companyId: cid,
                                employeeId: emp.id,
                                date: normalizedTarget,
                                punchIn: '09:30',
                                punchOut: '18:00',
                                workingHours: '8 hrs 30 mins',
                                status: 'present',
                                location: 'Gone for Outdoor Duty',
                                geofenceValid: true,
                                regularizationStatus: 'approved',
                                regularizationReason: `Outdoor Duty: ${matchedLeave.reason}`,
                            });
                        }
                        else {
                            markedOnLeaveCount++;
                            recordsToCreate.push({
                                companyId: cid,
                                employeeId: emp.id,
                                date: normalizedTarget,
                                punchIn: null,
                                punchOut: null,
                                workingHours: '0 hrs',
                                status: 'on_leave',
                                location: 'Approved Leave',
                                geofenceValid: true,
                            });
                        }
                    }
                    else if (isSunday) {
                        markedWeeklyOffCount++;
                        recordsToCreate.push({
                            companyId: cid,
                            employeeId: emp.id,
                            date: normalizedTarget,
                            punchIn: null,
                            punchOut: null,
                            workingHours: '0 hrs',
                            status: 'weekly_off',
                            location: 'Weekly Off (Sunday)',
                            geofenceValid: true,
                        });
                    }
                    else {
                        markedAbsentCount++;
                        recordsToCreate.push({
                            companyId: cid,
                            employeeId: emp.id,
                            date: normalizedTarget,
                            punchIn: null,
                            punchOut: null,
                            workingHours: '0 hrs',
                            status: 'absent',
                            location: 'Unpunched (Auto Marked Absent)',
                            geofenceValid: false,
                        });
                    }
                }
                else if (existing.punchIn && !existing.punchOut) {
                    // Employee punched in, but missed punching out before EOD.
                    // Per feature spec: do NOT auto-fill punchOut or compute hours.
                    // Instead, set missedPunchOut=true so HR can resolve it through regularization.
                    // Keep the existing status (present/late) — do not change it.
                    // Skip rows already flagged (idempotent).
                    if (existing.missedPunchOut)
                        continue;
                    autoClosedPunchesCount++;
                    const meta = this.parseMetadata(existing.regularizationReason);
                    meta.autoClosed = true;
                    // Store flag in metadata JSON for traceability
                    meta.missedPunchOut = true;
                    await prisma.attendance.update({
                        where: { id: existing.id },
                        data: {
                            // punchOut intentionally left null — not filled
                            // workingHours intentionally left unchanged — not computed
                            missedPunchOut: true,
                            missedPunchOutAt: new Date(),
                            regularizationReason: this.serializeMetadata(meta),
                        },
                    });
                }
            }
            if (recordsToCreate.length > 0) {
                await prisma.attendance.createMany({
                    data: recordsToCreate,
                    skipDuplicates: true,
                });
            }
            if (autoClosedPunchesCount > 0) {
                try {
                    SocketService.emitToCompany(cid, 'missed_punch_outs_updated', {
                        date: targetDateStr,
                        flaggedCount: autoClosedPunchesCount,
                    });
                }
                catch (_) { }
            }
            results.push({
                companyId: cid,
                date: targetDateStr,
                totalEmployees: employees.length,
                markedAbsentCount,
                markedWeeklyOffCount,
                markedOnLeaveCount,
                autoClosedPunchesCount,
            });
        }
        return results.length === 1 ? results[0] : results;
    }
    /**
     * Catch-up job: flag any past-date open attendance rows with missedPunchOut=true.
     * Run on server boot (after 30s delay) and hourly to cover missed midnight runs.
     * Safe to call multiple times (idempotent — skips already-flagged rows).
     */
    static async flagStaleOpenPunches(companyId) {
        const todayIST = this.getISTDate();
        const now = new Date();
        const where = {
            date: { lt: todayIST }, // strictly before today (past-date rows only)
            punchIn: { not: null }, // has a punch-in
            punchOut: null, // missing punch-out
            missedPunchOut: false, // not already flagged
            status: { notIn: ['on_leave', 'weekly_off', 'holiday', 'absent'] }, // only active attendance
        };
        if (companyId) {
            where.companyId = companyId;
        }
        const openRows = await prisma.attendance.findMany({
            where,
            select: { id: true, companyId: true, regularizationReason: true },
            take: 500, // Process in bounded batches
        });
        if (openRows.length === 0) {
            return { flaggedCount: 0 };
        }
        let flaggedCount = 0;
        for (const row of openRows) {
            try {
                const meta = this.parseMetadata(row.regularizationReason);
                meta.missedPunchOut = true;
                meta.autoClosed = true;
                await prisma.attendance.update({
                    where: { id: row.id },
                    data: {
                        missedPunchOut: true,
                        missedPunchOutAt: now,
                        regularizationReason: this.serializeMetadata(meta),
                    },
                });
                flaggedCount++;
            }
            catch (_) {
                // Non-fatal: continue to next row
            }
        }
        if (flaggedCount > 0) {
            const affectedCompanyIds = Array.from(new Set(openRows.map(r => r.companyId)));
            for (const cid of affectedCompanyIds) {
                try {
                    SocketService.emitToCompany(cid, 'missed_punch_outs_updated', { flaggedCount });
                }
                catch (_) { }
            }
        }
        return { flaggedCount };
    }
    /**
     * HR / Manager endpoint: list all unresolved missed punch-outs.
     * Department managers are scoped to their department.
     * Filters: startDate, endDate, department, employeeId.
     */
    static async getMissedPunchOuts(companyId, filters) {
        const where = {
            companyId,
            missedPunchOut: true,
            punchOut: null,
        };
        if (filters?.startDate) {
            where.date = { ...where.date, gte: new Date(filters.startDate) };
        }
        if (filters?.endDate) {
            where.date = { ...where.date, lte: new Date(filters.endDate) };
        }
        if (filters?.employeeId) {
            where.employeeId = filters.employeeId;
        }
        // Department scoping — supports both manager-scoped and HR filter
        const deptFilter = filters?.departmentManagerDept || filters?.department;
        if (deptFilter && deptFilter !== 'all') {
            where.employee = { department: deptFilter };
        }
        const rows = await prisma.attendance.findMany({
            where,
            include: {
                employee: {
                    include: {
                        user: { select: { name: true, email: true, avatar: true } },
                        shiftRel: { select: { outTime: true, name: true } },
                    },
                },
            },
            orderBy: { date: 'desc' },
            take: 500,
        });
        return rows.map((r) => {
            const dateStr = r.date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
            // Resolve shift end time for display
            const shiftOutTime = r.employee?.shiftRel?.outTime || r.employee.shift || null;
            const { shiftEndLabel } = getPunchState({ punchIn: r.punchIn, punchOut: null, missedPunchOut: true }, shiftOutTime, new Date(), false);
            return {
                id: r.id,
                date: dateStr,
                employeeId: r.employeeId,
                employeeName: r.employee.user.name,
                employeeCode: r.employee.employeeCode,
                department: r.employee.department,
                designation: r.employee.designation,
                punchIn: r.punchIn || '--:--',
                shiftEnd: shiftEndLabel,
                missedPunchOutAt: r.missedPunchOutAt || null,
                regularizationStatus: r.regularizationStatus,
                avatar: r.employee.user.avatar || null,
            };
        });
    }
}
