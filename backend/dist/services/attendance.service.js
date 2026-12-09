import { prisma } from '../config/prisma.js';
import { AuditService } from './audit.service.js';
import { PayrollConfigService } from './payrollConfig.service.js';
import { PayrollService } from './payroll.service.js';
import { getPunchState, getISTDateString } from '../utils/pendingPunchOut.js';
import { resolveEmployeeShift } from '../utils/facePunchRules.js';
import { isEmployedOn, isEmployedInMonth, getEmploymentWindowForMonth, resolveEmployeeExitInfo, normalizeToISTMidnight } from '../utils/employmentWindow.js';
import { SocketService } from './socket.service.js';
import { NotificationService } from './notification.service.js';
import { isWeeklyOffForEmployee, getEmployeeWeeklyOffDay } from '../utils/weeklyOff.js';
import { resolveEmployeeId } from '../utils/resolveEmployee.js';
import { resolveDayStatus, computeAttendanceSnapshot, evaluatePunchStatus, extractTotalProductiveMinutesFromRow, isOutdoorDutyRow, isHolidayForEmployee, isDirectorOrCeo, isAlwaysPresentEmployee, ALWAYS_PRESENT_CODES_ARRAY, getISTDateString as getISTDateStrResolver, } from '../utils/attendanceResolver.js';
import { canUseMobilePunch } from '../utils/punchPermission.js';
import { sanitizeAvatarUrl } from '../utils/avatar.js';
import { CompanyPolicyService } from './companyPolicy.service.js';
import { assertBalanceInvariant } from '../utils/balanceInvariant.js';
import { isLeaveWithoutPay } from '../utils/leaveValidator.js';
import { calculateDailyWagePay, getCurrentISTPeriodKey, resolveEffectivePayTypeForMonth, } from '../utils/workerPolicy.js';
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
     * Parse a 12-hour or 24-hour formatted string (e.g. "09:30 AM", "09:00", "18:04") into total minutes from midnight
     */
    static parseTimeToMinutes(timeStr) {
        if (!timeStr || typeof timeStr !== 'string')
            return 0;
        const cleaned = timeStr.trim();
        if (!cleaned || cleaned === '--:--')
            return 0;
        // 1. Try 12-hour AM/PM: e.g. "09:30 AM", "9:30 am", "06:30 PM", "6:30 PM", "12:00 PM", "12:00 AM"
        const match12 = cleaned.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i);
        if (match12) {
            let hours = parseInt(match12[1], 10);
            const minutes = parseInt(match12[2], 10);
            const meridiem = match12[3].toUpperCase();
            if (hours < 0 || hours > 12 || minutes < 0 || minutes > 59)
                return 0;
            if (meridiem === 'PM' && hours !== 12)
                hours += 12;
            if (meridiem === 'AM' && hours === 12)
                hours = 0;
            return hours * 60 + minutes;
        }
        // 2. Try 24-hour: e.g. "09:00", "18:04", "9:00", "18:04:00"
        const match24 = cleaned.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
        if (match24) {
            const hours = parseInt(match24[1], 10);
            const minutes = parseInt(match24[2], 10);
            if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59)
                return 0;
            return hours * 60 + minutes;
        }
        return 0;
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
     * Determine arrival status based on shift 5-minute grace period (+ optional approved 1-hr permission).
     * Late arrivals automatically count as 'half_day'.
     */
    static determineStatusFromShift(punchInStr, shift = 'General Shift (09:30 AM - 06:30 PM)', graceMinutes = Number(process.env.LATE_GRACE_MINUTES) || 5, approvedPermissions) {
        const shiftEntity = typeof shift === 'object' && shift !== null ? shift : null;
        const legacyShiftString = typeof shift === 'string' ? shift : null;
        const shiftInfo = resolveEmployeeShift(shiftEntity, legacyShiftString);
        return evaluatePunchStatus({
            punchIn: punchInStr,
            punchOut: null,
            shift: shiftInfo,
            approvedPermissions,
            lateGraceMinutes: graceMinutes,
        }).status;
    }
    /**
     * Unified status evaluation helper for a specific employee & date,
     * automatically looking up approved 1-hr permissions (late_coming & early_going).
     */
    static async evaluateEmployeeDayStatus(employee, date, punchIn, punchOut, totalProductiveMinutes) {
        if (isAlwaysPresentEmployee(employee)) {
            return 'present';
        }
        const approvedPermissions = await prisma.attendancePermission.findMany({
            where: {
                employeeId: employee.id,
                date,
                status: 'approved',
            },
            select: { type: true, durationMinutes: true, status: true },
        });
        const shiftInfo = resolveEmployeeShift(employee.shiftRel, employee.shift);
        return evaluatePunchStatus({
            punchIn,
            punchOut,
            shift: shiftInfo,
            approvedPermissions,
            totalProductiveMinutes,
        }).status;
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
    static async getAttendanceLogs(companyId, employeeId, filters, scope) {
        const targetYear = filters?.year || new Date().getFullYear();
        const monthIdx = this.parseMonthIndex(filters?.month);
        let where = { companyId };
        if (employeeId) {
            const resolved = await resolveEmployeeId(companyId, employeeId);
            where.employeeId = resolved || employeeId;
        }
        else if (scope && !scope.isCompanyWide) {
            where = scope.scopedWhere(where, { field: 'employeeId' });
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
            if (filters.status === 'absent') {
                where.employee = {
                    ...(where.employee || {}),
                    employeeCode: { notIn: ALWAYS_PRESENT_CODES_ARRAY },
                    alwaysPresent: false,
                };
            }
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
        const isPaginated = filters?.paginated === true || filters?.paginated === 'true' || filters?.page !== undefined;
        const pageNum = isPaginated ? Math.max(Number(filters?.page) || 1, 1) : 1;
        const takeLimit = isPaginated
            ? Math.min(Math.max(Number(filters?.limit) || 20, 1), 200)
            : (filters?.take || (employeeId || monthIdx !== null || filters?.startDate || filters?.regularizationStatus ? 5000 : 200));
        const skip = isPaginated ? (pageNum - 1) * takeLimit : undefined;
        const [records, total, approvedLeaves] = await Promise.all([
            prisma.attendance.findMany({
                where,
                include: {
                    employee: {
                        select: {
                            id: true,
                            employeeCode: true,
                            status: true,
                            department: true,
                            designation: true,
                            branch: true,
                            shift: true,
                            alwaysPresent: true,
                            shiftRel: {
                                select: {
                                    name: true,
                                    inTime: true,
                                    outTime: true,
                                    workingHours: true,
                                },
                            },
                            user: {
                                select: {
                                    id: true,
                                    name: true,
                                    email: true,
                                    avatar: true,
                                },
                            },
                        },
                    },
                },
                orderBy: { date: 'desc' },
                take: takeLimit,
                ...(isPaginated ? { skip } : {}),
            }),
            isPaginated ? prisma.attendance.count({ where }) : Promise.resolve(0),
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
                    status: { in: ['approved', 'pending', 'pending_manager', 'pending_hr'] },
                    ...(where.date ? { date: where.date } : {}),
                },
            });
        }
        catch (permErr) {
            console.warn('[AttendanceService] attendance_permissions table query skipped:', permErr?.message);
        }
        const permMap = new Map();
        const permsListMap = new Map();
        for (const p of permissions) {
            const dStr = p.date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
            const key = `${p.employeeId}_${dStr}`;
            const list = permsListMap.get(key) || [];
            list.push(p);
            permsListMap.set(key, list);
            // Prefer approved permission for display if multiple exist on the same day
            const existingPerm = permMap.get(key);
            if (!existingPerm || p.status === 'approved') {
                permMap.set(key, p);
            }
        }
        const activeRecords = records.filter((r) => isEmployedOn(r.employee, r.date));
        const mappedLogs = activeRecords.map((r) => {
            const dStr = r.date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
            const key = `${r.employeeId}_${dStr}`;
            const matchedLeave = leaveMap.get(key);
            const matchedPerm = permMap.get(key);
            const dayPerms = permsListMap.get(key) || [];
            const approvedDayPerms = dayPerms.filter((p) => p.status === 'approved');
            let effectiveStatus = r.status;
            let leaveType = undefined;
            let leaveReason = undefined;
            let isLeaveDay = false;
            const isAlwaysPresent = isAlwaysPresentEmployee(r.employee);
            const hasPunch = Boolean(r.punchIn && r.punchIn.trim() !== '' && r.punchIn !== '—' && r.punchIn !== '--:--');
            const isODFromRecord = (r.location || '').toLowerCase().includes('outdoor') ||
                (r.regularizationReason || '').toLowerCase().includes('outdoor duty');
            const isODFromLeave = matchedLeave &&
                ((matchedLeave.type || '').toLowerCase().includes('outdoor') ||
                    (matchedLeave.type || '').trim().toUpperCase() === 'OD');
            const isOutdoorDuty = Boolean(isODFromLeave || isODFromRecord);
            if (isAlwaysPresent) {
                effectiveStatus = 'present';
            }
            else if (isOutdoorDuty) {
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
            else if (hasPunch &&
                r.status !== 'weekly_off' &&
                r.status !== 'holiday' &&
                !r.isManualOverride) {
                // Unified rule: late punch-in or early punch-out counts as half_day unless covered by approved 1-hr permission
                const shiftObj = resolveEmployeeShift(r.employee?.shiftRel, r.employee?.shift);
                effectiveStatus = evaluatePunchStatus({
                    punchIn: r.punchIn,
                    punchOut: r.punchOut,
                    shift: shiftObj,
                    approvedPermissions: approvedDayPerms,
                    totalProductiveMinutes: extractTotalProductiveMinutesFromRow(r),
                }).status;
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
                punchIn: isOutdoorDuty && (!r.punchIn || r.punchIn === '--:--' || r.punchIn === '—')
                    ? '09:30 AM'
                    : isAlwaysPresent && (!r.punchIn || r.punchIn === '--:--' || r.punchIn === '—')
                        ? '09:30 AM'
                        : (r.punchIn || '--:--'),
                lunchOut: r.lunchOut || null,
                lunchIn: r.lunchIn || null,
                lunchMinutes: r.lunchMinutes || null,
                punchOut: isOutdoorDuty && (!r.punchOut || r.punchOut === '--:--' || r.punchOut === '—')
                    ? '06:00 PM'
                    : isAlwaysPresent && (!r.punchOut || r.punchOut === '--:--' || r.punchOut === '—')
                        ? '06:30 PM'
                        : (r.punchOut || '--:--'),
                workingHours: isOutdoorDuty && (!r.workingHours || r.workingHours === '0 hrs')
                    ? '8 hrs 30 mins'
                    : isAlwaysPresent && (!r.workingHours || r.workingHours === '0 hrs')
                        ? '9.0 hrs'
                        : r.punchOut ? (r.workingHours || durationStr) : (r.workingHours || '0 hrs'),
                overtime: overtimeStr,
                status: isAlwaysPresent ? 'present' : effectiveStatus,
                location: isOutdoorDuty && !r.location
                    ? 'Gone for Outdoor Duty'
                    : isAlwaysPresent && (!r.location || r.location.includes('Auto Marked Absent') || r.location.includes('Unpunched'))
                        ? 'Corporate HQ'
                        : r.location,
                geofenceValid: r.geofenceValid,
                regularizationStatus: r.regularizationStatus,
                regularizationReason: r.regularizationReason,
                source,
                sourceLabel,
                sourceDetails: {
                    deviceId: meta.deviceId || null,
                    deviceName: meta.deviceName || null,
                    location: isOutdoorDuty && !r.location ? 'Gone for Outdoor Duty' : (isAlwaysPresent && !r.location ? 'Corporate HQ' : r.location),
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
                avatar: sanitizeAvatarUrl(r.employee.user.avatar, r.employeeId, 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'),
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
                missedPunchOut: isAlwaysPresent ? false : (r.missedPunchOut ?? false),
                missedPunchOutAt: isAlwaysPresent ? null : (r.missedPunchOutAt ?? null),
            };
        });
        let finalLogs = mappedLogs;
        if (filters?.status && filters.status !== 'all') {
            finalLogs = finalLogs.filter((item) => {
                if (filters.status === 'absent' && isAlwaysPresentEmployee(item)) {
                    return false;
                }
                return item.status === filters.status;
            });
        }
        if (filters?.source && filters.source !== 'all') {
            const targetSource = filters.source.toLowerCase();
            finalLogs = mappedLogs.filter((item) => item.source === targetSource);
        }
        if (isPaginated) {
            return {
                data: finalLogs,
                logs: finalLogs,
                total,
                page: pageNum,
                limit: takeLimit,
                totalPages: Math.ceil(total / takeLimit) || 1,
            };
        }
        return finalLogs;
    }
    /**
     * Enterprise Monthly Attendance Matrix & Summary Register
     * Returns complete month-wise attendance history including leave days for all employees
     */
    static async getMonthlySummary(companyId, filters, scope) {
        const targetYear = filters?.year || this.getISTDate().getUTCFullYear();
        let monthIdx = this.parseMonthIndex(filters?.month);
        if (monthIdx === null) {
            monthIdx = this.getISTDate().getUTCMonth();
        }
        const monthNames = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];
        const monthName = monthNames[monthIdx];
        const startOfMonth = new Date(Date.UTC(targetYear, monthIdx, 1));
        const endOfMonth = new Date(Date.UTC(targetYear, monthIdx + 1, 0, 23, 59, 59, 999));
        const totalDaysInMonth = new Date(Date.UTC(targetYear, monthIdx + 1, 0)).getUTCDate();
        // Holidays in this month for branch-specific and global holiday resolution
        const holidaysInMonth = await prisma.holiday.findMany({
            where: {
                companyId,
                status: 'active',
                date: { gte: startOfMonth, lte: endOfMonth },
            },
        });
        // Calendar days array
        const calendarDays = [];
        const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        for (let day = 1; day <= totalDaysInMonth; day++) {
            const d = new Date(Date.UTC(targetYear, monthIdx, day));
            const dayOfWeekNum = d.getUTCDay();
            const dateStr = `${targetYear}-${(monthIdx + 1).toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
            const matchedH = holidaysInMonth.find((h) => {
                const hStr = h.date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
                return hStr === dateStr;
            });
            calendarDays.push({
                day,
                date: dateStr,
                dayOfWeek: dayNames[dayOfWeekNum],
                isWeeklyOff: dayOfWeekNum === 0, // Sunday
                isHoliday: Boolean(matchedH),
                holidayName: matchedH?.name,
            });
        }
        // Employees filter - exclude terminated/resigned
        const empWhere = {
            companyId,
            status: { notIn: ['terminated', 'resigned'] },
        };
        if (filters?.employeeId) {
            const resolved = await resolveEmployeeId(companyId, filters.employeeId);
            empWhere.id = resolved || filters.employeeId;
        }
        else if (scope && !scope.isCompanyWide) {
            if (scope.isManager) {
                empWhere.reportingManagerId = scope.employeeId || 'unmatched-manager-never';
            }
            else if (scope.isEmployee) {
                empWhere.id = scope.employeeId || 'unmatched-employee-never';
            }
        }
        if (filters?.department && filters.department !== 'all') {
            empWhere.department = filters.department;
        }
        if (filters?.search && filters.search.trim()) {
            const q = filters.search.trim();
            empWhere.AND = [
                ...(empWhere.AND || []),
                {
                    OR: [
                        { employeeCode: { contains: q } },
                        { user: { name: { contains: q } } },
                    ],
                },
            ];
        }
        let employees;
        try {
            employees = await prisma.employee.findMany({
                where: empWhere,
                include: {
                    user: true,
                    lifecycleEvents: true,
                    shiftRel: { select: { name: true, inTime: true, outTime: true, workingHours: true } },
                    branchRel: true,
                    payTypeHistories: {
                        orderBy: [{ effectiveFromMonth: 'desc' }, { createdAt: 'desc' }],
                        take: 3,
                    },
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
                            status: { in: ['approved', 'pending', 'pending_manager', 'pending_hr'] },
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
        const targetPeriodKey = `${targetYear}-${String(monthIdx + 1).padStart(2, '0')}`;
        const dwPolicy = await CompanyPolicyService.getWorkerPolicy(companyId);
        const dwEmpIds = employees
            .filter((emp) => resolveEffectivePayTypeForMonth(emp, targetPeriodKey) === 'daily_wage')
            .map((emp) => emp.id);
        const [dwRatesList, dwOptsList] = dwEmpIds.length > 0
            ? await Promise.all([
                prisma.dailyWageRate
                    .findMany({ where: { companyId, periodKey: targetPeriodKey, employeeId: { in: dwEmpIds } } })
                    .catch(() => []),
                prisma.workerPayrollOptions
                    .findMany({ where: { companyId, periodKey: targetPeriodKey, employeeId: { in: dwEmpIds } } })
                    .catch(() => []),
            ])
            : [[], []];
        const dwRateMap = new Map(dwRatesList.map((r) => [r.employeeId, r.ratePerDay]));
        const dwOptMap = new Map(dwOptsList.map((o) => [o.employeeId, o]));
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
            // Map holidays for this employee by YYYY-MM-DD using IST date string
            const holidayByDate = new Map();
            for (const h of holidaysInMonth) {
                if (isHolidayForEmployee(h, emp)) {
                    const dStr = h.date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
                    holidayByDate.set(dStr, h);
                }
            }
            // Map early going & late coming permissions by YYYY-MM-DD
            const permByDate = new Map();
            const approvedPermsByDate = new Map();
            const permissionsTaken = [];
            let earlyGoingUsedCount = 0;
            let lateComingUsedCount = 0;
            for (const p of emp.attendancePermissions || []) {
                const dStr = p.date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
                const existingPerm = permByDate.get(dStr);
                if (!existingPerm || p.status === 'approved') {
                    permByDate.set(dStr, p);
                }
                if (p.status === 'approved') {
                    const arr = approvedPermsByDate.get(dStr) || [];
                    arr.push(p);
                    approvedPermsByDate.set(dStr, arr);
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
            let holidayCount = 0;
            let biometricCount = 0;
            let mobileCount = 0;
            let webCount = 0;
            let empMinutes = 0;
            const exitInfo = resolveEmployeeExitInfo(emp);
            const empWindow = getEmploymentWindowForMonth(emp, monthIdx, targetYear);
            const joinDateStr = empWindow.joinDate ? empWindow.joinDate.toISOString().slice(0, 10) : null;
            const dailyStatus = {};
            for (const cDay of calendarDays) {
                const isPreJoining = Boolean(joinDateStr && cDay.date < joinDateStr);
                if (isPreJoining || !isEmployedOn(exitInfo, cDay.date)) {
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
                        location: isPreJoining ? 'Pre-Joining' : 'Exited',
                        permission: null,
                    };
                    continue;
                }
                const att = attByDate.get(cDay.date);
                const matchedLeave = leaveByDate.get(cDay.date);
                const matchedHoliday = holidayByDate.get(cDay.date);
                const isEmpWeeklyOff = isWeeklyOffForEmployee(cDay.date, emp);
                const resolved = resolveDayStatus({
                    employee: emp,
                    date: cDay.date,
                    realRow: att,
                    approvedLeave: matchedLeave,
                    holiday: matchedHoliday,
                    approvedPermissions: approvedPermsByDate.get(cDay.date) || [],
                    isWeeklyOff: isEmpWeeklyOff,
                    now: new Date(),
                });
                const status = resolved.status;
                let punchIn = resolved.punchIn || '--:--';
                let punchOut = resolved.punchOut || '--:--';
                let workingHours = resolved.workingHours || '0 hrs';
                let overtime = '0h 00m';
                let leaveType = resolved.leaveType;
                let leaveReason = resolved.leaveReason;
                let source = undefined;
                let sourceLabel = undefined;
                let deviceId = null;
                let deviceName = null;
                if (status === 'present') {
                    presentCount++;
                }
                else if (status === 'late') {
                    lateCount++;
                }
                else if (status === 'half_day') {
                    halfDayCount++;
                }
                else if (status === 'on_leave') {
                    leaveDaysCount++;
                }
                else if (status === 'outdoor_duty') {
                    presentCount++; // Outdoor duty counts as present workday
                }
                else if (status === 'weekly_off') {
                    weeklyOffCount++;
                }
                else if (status === 'holiday') {
                    holidayCount++;
                }
                else if (status === 'absent') {
                    absentCount++;
                }
                if (att && att.punchIn && att.punchOut) {
                    const { durationStr, totalMinutes, overtimeMinutes } = this.calculateWorkingDuration(att.punchIn, att.punchOut);
                    workingHours = durationStr;
                    overtime = overtimeMinutes > 0 ? `${Math.floor(overtimeMinutes / 60)}h ${overtimeMinutes % 60}m` : '0h 00m';
                    empMinutes += totalMinutes;
                }
                if (att) {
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
                const cellPunchState = att
                    ? getPunchState({ punchIn: att.punchIn, punchOut: att.punchOut, missedPunchOut: att.missedPunchOut }, emp.shiftRel?.outTime || emp.shift, new Date(), cDay.date === todayISTStr)
                    : null;
                dailyStatus[cDay.day] = {
                    id: att?.id || null,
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
                    holidayName: matchedHoliday?.name || (status === 'holiday' ? 'Public Holiday' : null),
                    location: att?.location || (status === 'holiday' ? `Holiday: ${matchedHoliday?.name || 'Public Holiday'}` : status === 'on_leave' ? 'Approved Leave' : (status === 'weekly_off' ? 'Weekly Off' : status === 'upcoming' ? 'Scheduled Shift' : 'Unpunched')),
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
            const isExec = isDirectorOrCeo(emp);
            if (isExec) {
                presentCount = totalDaysInMonth;
                absentCount = 0;
                lateCount = 0;
                halfDayCount = 0;
                if (empMinutes === 0) {
                    empMinutes = totalDaysInMonth * 9 * 60;
                }
            }
            const workingHoursStr = `${Math.floor(empMinutes / 60)}h ${(empMinutes % 60).toString().padStart(2, '0')}m`;
            const workingDays = isExec ? totalDaysInMonth : presentCount + lateCount + (halfDayCount * 0.5);
            // Statutory Indian payroll duty credits (includes official holidays only within employment window)
            const dutyCredits = presentCount + lateCount + (halfDayCount * 0.5) + leaveDaysCount + weeklyOffCount + holidayCount;
            const isPastCycle = targetYear < new Date().getFullYear() ||
                (targetYear === new Date().getFullYear() && monthIdx < new Date().getMonth());
            const nonEmployedDays = isExec ? 0 : Math.max(0, totalDaysInMonth - empWindow.employedDays);
            const unpaidDays = isExec ? 0 : Math.round((absentCount + halfDayCount * 0.5 + nonEmployedDays) * 10) / 10;
            const payableDays = isExec
                ? totalDaysInMonth
                : isPastCycle || !exitInfo.isActive
                    ? Math.max(0, Math.min(empWindow.employedDays, Math.round(dutyCredits * 10) / 10))
                    : Math.max(0, Math.min(empWindow.employedDays, Math.round((totalDaysInMonth - unpaidDays) * 10) / 10));
            const pastWorkdaysInMonth = calendarDays.filter((c) => !c.isWeeklyOff &&
                !holidayByDate.has(c.date) &&
                c.date <= todayISTStr &&
                (!joinDateStr || c.date >= joinDateStr) &&
                isEmployedOn(exitInfo, c.date)).length;
            const attendanceRate = isExec
                ? 100
                : pastWorkdaysInMonth > 0
                    ? Math.min(100, Math.round(((workingDays + leaveDaysCount) / pastWorkdaysInMonth) * 100))
                    : 100;
            const isDailyWage = resolveEffectivePayTypeForMonth(emp, targetPeriodKey) === 'daily_wage';
            const dwCalc = isDailyWage
                ? calculateDailyWagePay({
                    employee: emp,
                    periodKey: targetPeriodKey,
                    attendanceRows: emp.attendances || [],
                    holidays: holidaysInMonth,
                    approvedLeaves: emp.leaveRequests || [],
                    approvedPermissions: (emp.attendancePermissions || []).filter((p) => p.status === 'approved'),
                    exitWindow: empWindow,
                    ratePerDay: dwRateMap.get(emp.id) ?? null,
                    policy: dwPolicy,
                    options: dwOptMap.get(emp.id) || null,
                })
                : null;
            return {
                id: emp.id,
                employeeCode: emp.employeeCode,
                name: emp.user.name,
                department: emp.department,
                designation: emp.designation,
                payType: isDailyWage ? 'daily_wage' : 'monthly',
                branch: emp.branch,
                shift: emp.shift,
                avatar: sanitizeAvatarUrl(emp.user.avatar, emp.id, 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'),
                stats: {
                    present: presentCount,
                    late: lateCount,
                    halfDay: halfDayCount,
                    leave: leaveDaysCount,
                    absent: absentCount,
                    weeklyOff: weeklyOffCount,
                    holiday: holidayCount,
                    workedOnHoliday: dwCalc?.breakdown.workedOnHoliday ?? 0,
                    workedOnWeeklyOff: dwCalc?.breakdown.workedOnWeeklyOff ?? 0,
                    missedPunchOut: dwCalc?.breakdown.missedPunchOut ?? 0,
                    biometricPunches: biometricCount,
                    mobilePunches: mobileCount,
                    webPunches: webCount,
                    workingHours: workingHoursStr,
                    payableDays: dwCalc ? dwCalc.paidDays : payableDays,
                    paidDays: dwCalc ? dwCalc.paidDays : payableDays,
                    unpaidDays: dwCalc ? Math.round((dwCalc.breakdown.absent + dwCalc.breakdown.latePenaltyDays) * 10) / 10 : unpaidDays,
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
        const nowUtc = new Date();
        const isCurrentMonth = nowUtc.getUTCFullYear() === targetYear && nowUtc.getUTCMonth() === monthIdx;
        const activeEmployedInMonth = employees.filter((emp) => {
            const exitInfo = resolveEmployeeExitInfo(emp);
            if (exitInfo.isActive)
                return true;
            if (!exitInfo.lastShownDate)
                return true;
            return exitInfo.lastShownDate.getTime() >= startOfMonth.getTime();
        });
        const currentlyActiveCount = employees.filter((emp) => {
            const exitInfo = resolveEmployeeExitInfo(emp);
            if (exitInfo.isActive)
                return true;
            if (!exitInfo.lastShownDate)
                return true;
            const today = normalizeToISTMidnight(nowUtc);
            return today ? today.getTime() <= exitInfo.lastShownDate.getTime() : false;
        }).length;
        const resolvedTotalEmployees = isCurrentMonth
            ? currentlyActiveCount
            : activeEmployedInMonth.length;
        const empCount = Math.max(1, resolvedTotalEmployees);
        const avgAttendance = Math.round(employeeSummaries.reduce((acc, curr) => acc + curr.stats.attendanceRate, 0) / empCount);
        return {
            month: monthName,
            monthIndex: monthIdx,
            year: targetYear,
            daysInMonth: totalDaysInMonth,
            calendarDays,
            companyMetrics: {
                totalEmployees: resolvedTotalEmployees,
                activeEmployees: currentlyActiveCount,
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
     * Deprecated: READ endpoints must never write or fabricate synthetic attendance data.
     */
    static async ensureMonthAttendance(_companyId, _year, _monthIndex) {
        return;
    }
    /**
     * Clock In or Clock Out with Multi-Punch (Breaks/Lunch) and Half-Day evaluation (Upgrades 3 & 4)
     */
    static async punch(companyId, employeeId, type, location) {
        const today = this.getISTDate();
        const nowTimeStr = this.getISTTimeString();
        const emp = await prisma.employee.findUnique({
            where: { id: employeeId },
            include: { lifecycleEvents: true, shiftRel: true },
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
            if (!record || !record.punchIn) {
                // Initial morning punch in (or first punch if unpunched/absent row was pre-created)
                const punchStatus = await this.evaluateEmployeeDayStatus(emp, today, nowTimeStr, null);
                const meta = {
                    source: 'mobile',
                    sessions: [{ in: nowTimeStr }],
                    breaks: [],
                };
                if (!record) {
                    record = await prisma.attendance.create({
                        data: {
                            companyId,
                            employeeId,
                            date: today,
                            punchIn: nowTimeStr,
                            punchOut: null,
                            status: punchStatus,
                            location: punchLocation,
                            geofenceValid: true,
                            regularizationReason: this.serializeMetadata(meta),
                        },
                    });
                }
                else {
                    record = await prisma.attendance.update({
                        where: { id: record.id },
                        data: {
                            punchIn: nowTimeStr,
                            punchOut: null,
                            status: punchStatus,
                            location: punchLocation,
                            geofenceValid: true,
                            regularizationReason: this.serializeMetadata(meta),
                        },
                    });
                }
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
                // Re-evaluate status from original punchIn with punchOut cleared (e.g. resuming from lunch break)
                const resumedStatus = record.status !== 'on_leave' && record.status !== 'weekly_off' && record.status !== 'holiday'
                    ? await this.evaluateEmployeeDayStatus(emp, today, record.punchIn, null)
                    : record.status;
                record = await prisma.attendance.update({
                    where: { id: record.id },
                    data: {
                        punchOut: null, // Clear punchOut to indicate currently on-duty
                        status: resumedStatus,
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
                // Upgrade 4: Late Punch-In / Early Punch-Out & Minimum Working Hours Rules
                // Evaluates punchIn, punchOut, and totalProductiveMinutes against shift + approved 1-hr permissions.
                let evaluatedStatus = record.status;
                if (record.status !== 'on_leave' && record.status !== 'weekly_off' && record.status !== 'holiday') {
                    evaluatedStatus = await this.evaluateEmployeeDayStatus(emp, today, record.punchIn || nowTimeStr, nowTimeStr, totalProductiveMinutes);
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
            include: { lifecycleEvents: true, shiftRel: true },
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
            // Approved regularization grants Present credit (unless it's a leave/off/holiday row)
            if (existing.punchIn && existing.punchOut) {
                const { durationStr } = this.calculateWorkingDuration(existing.punchIn, existing.punchOut);
                updateData.workingHours = durationStr;
                if (existing.status !== 'on_leave' && existing.status !== 'weekly_off' && existing.status !== 'holiday') {
                    updateData.status = 'present';
                }
                // Clear missed punch-out flag when HR provides a real punch-out
                updateData.missedPunchOut = false;
                updateData.missedPunchOutAt = null;
                if (actorUserId)
                    updateData.approvedById = actorUserId;
            }
            else {
                if (existing.status !== 'on_leave' && existing.status !== 'weekly_off' && existing.status !== 'holiday') {
                    updateData.status = 'present';
                }
                if (existing.missedPunchOut) {
                    updateData.missedPunchOut = false;
                    updateData.missedPunchOutAt = null;
                }
                if (actorUserId)
                    updateData.approvedById = actorUserId;
            }
        }
        const updated = await prisma.attendance.update({
            where: { id: recordId },
            data: updateData,
        });
        await PayrollService.syncUnpaidPayslipIfExists(companyId, existing.employeeId, existing.date);
        NotificationService.markEntityResolved(companyId, 'attendance', recordId).catch(() => { });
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
        if (employeeId) {
            const resolved = await resolveEmployeeId(companyId, employeeId);
            if (resolved)
                employeeId = resolved;
        }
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
        let normalizedTarget;
        if (typeof payload.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(payload.date)) {
            const [y, m, d] = payload.date.slice(0, 10).split('-').map(Number);
            normalizedTarget = new Date(Date.UTC(y, m - 1, d));
        }
        else {
            const targetDate = new Date(payload.date);
            normalizedTarget = isNaN(targetDate.getTime()) ? this.getISTDate() : this.getISTDate(targetDate);
        }
        const exitInfo = resolveEmployeeExitInfo(employee);
        if (payload.status !== 'not_employed') {
            if (!exitInfo.isActive && exitInfo.lastShownDate && normalizedTarget.getTime() > exitInfo.lastShownDate.getTime()) {
                throw new Error('Cannot create or edit attendance for an employee after their exit date');
            }
            if (exitInfo.joinDate && normalizedTarget.getTime() < exitInfo.joinDate.getTime()) {
                throw new Error(`Cannot record attendance before employee joining date (${exitInfo.joinDate.toISOString().slice(0, 10)}). Select "Not Employed / Clear Pre-Joining Record" to remove stale records.`);
            }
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
        if (payload.status === 'not_employed') {
            if (existing) {
                await prisma.attendance.delete({ where: { id: existing.id } });
            }
            const actorUser = await prisma.user.findUnique({
                where: { id: actorUserId },
                include: { role: true },
            });
            const dateFormatted = typeof payload.date === 'string' ? payload.date.split('T')[0] : String(payload.date);
            await AuditService.record({
                companyId,
                actor: actorUser || { id: actorUserId },
                actorRole: actorUser?.role?.name || actorUser?.role?.displayName,
                event: 'ATTENDANCE_MODIFIED',
                category: 'attendance',
                action: 'clear_pre_joining',
                targetType: 'attendance',
                targetId: existing?.id || `${employee.id}:${dateFormatted}`,
                targetName: `${employee.user?.name || employee.employeeCode} (${dateFormatted})`,
                summary: `Cleared attendance record for ${employee.user?.name || employee.employeeCode} on ${dateFormatted} (${existing?.status || 'none'} -> not_employed)`,
                previousState: existing ? { status: existing.status } : { status: 'unrecorded' },
                newState: { status: 'not_employed', remarks: payload.remarks.trim() },
                result: 'success',
                source: 'ui',
            });
            if (!payload.skipPayslipSync) {
                await PayrollService.syncUnpaidPayslipIfExists(companyId, employeeId, normalizedTarget);
            }
            return {
                id: existing?.id || `cleared-${employee.id}-${dateFormatted}`,
                companyId,
                employeeId: employee.id,
                date: normalizedTarget,
                status: 'not_employed',
            };
        }
        // Compute working duration
        let durationStr = payload.workingHours;
        if (payload.punchIn && payload.punchOut && payload.punchIn !== '--:--' && payload.punchOut !== '--:--') {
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
        // When punchOut is provided, clear missed punch-out flag
        const isSettingPunchOut = Boolean(payload.punchOut && payload.punchOut.trim() !== '' && payload.punchOut !== '--:--');
        const clearMissedFlag = isSettingPunchOut && Boolean(payload.punchIn && payload.punchIn !== '--:--');
        // Administrative modification explicitly sets status (respecting admin dropdown selection)
        const rawStatus = payload.status || 'present';
        const isLwpOverride = rawStatus === 'lwp';
        const recomputedStatus = isLwpOverride ? 'absent' : rawStatus;
        const recomputedDuration = isLwpOverride ? '0 hrs' : (durationStr || '0 hrs');
        const cleanRemarks = payload.remarks.trim();
        const effectiveReason = isLwpOverride
            ? (cleanRemarks.toUpperCase().startsWith('[LWP]') ? cleanRemarks : `[LWP] ${cleanRemarks}`)
            : cleanRemarks;
        const effectiveLocation = isLwpOverride
            ? (payload.location && payload.location !== 'Manual Override (HR/Admin)' ? payload.location : 'Leave Without Pay (LWP)')
            : (payload.location || 'Manual Override (HR/Admin)');
        const targetYear = normalizedTarget.getUTCFullYear();
        // Sync LeaveBalance & LeaveRequest when marking Paid Leave ('on_leave') or reverting away from 'on_leave'
        const updated = await prisma.$transaction(async (tx) => {
            if (recomputedStatus === 'on_leave') {
                const existingApprovedLeave = await tx.leaveRequest.findFirst({
                    where: {
                        companyId,
                        employeeId,
                        status: 'approved',
                        startDate: { lte: normalizedTarget },
                        endDate: { gte: normalizedTarget },
                    },
                });
                const hasPaidLeaveAlready = existingApprovedLeave && !isLeaveWithoutPay(existingApprovedLeave.type);
                if (!hasPaidLeaveAlready) {
                    const balance = await tx.leaveBalance.findFirst({
                        where: { companyId, employeeId, year: targetYear },
                        orderBy: { createdAt: 'desc' },
                    });
                    if (!balance || balance.remaining < 1) {
                        throw new Error(`Insufficient leave balance (${balance?.remaining ?? 0} day(s) remaining for ${targetYear}). Please select "Leave Without Pay (LWP)" instead.`);
                    }
                    const updatedBal = await tx.leaveBalance.update({
                        where: { id: balance.id },
                        data: {
                            used: { increment: 1 },
                            remaining: { decrement: 1 },
                        },
                    });
                    assertBalanceInvariant(updatedBal, `Modify Attendance On Leave ${employeeId}`);
                    await tx.leaveRequest.create({
                        data: {
                            companyId,
                            employeeId,
                            type: payload.leaveType?.trim() || 'Paid Leave',
                            startDate: normalizedTarget,
                            endDate: normalizedTarget,
                            days: 1,
                            reason: cleanRemarks,
                            status: 'approved',
                            approvedById: actorUserId,
                            hrApprovedAt: new Date(),
                        },
                    });
                }
            }
            else if (existing?.status === 'on_leave') {
                // Reverting away from Paid Leave: restore leave balance for single-day approved leave on this date
                const singleDayPaidLeave = await tx.leaveRequest.findFirst({
                    where: {
                        companyId,
                        employeeId,
                        status: 'approved',
                        startDate: normalizedTarget,
                        endDate: normalizedTarget,
                    },
                });
                if (singleDayPaidLeave && !isLeaveWithoutPay(singleDayPaidLeave.type)) {
                    await tx.leaveRequest.update({
                        where: { id: singleDayPaidLeave.id },
                        data: { status: 'cancelled' },
                    });
                    const balance = await tx.leaveBalance.findFirst({
                        where: { companyId, employeeId, year: targetYear },
                        orderBy: { createdAt: 'desc' },
                    });
                    if (balance) {
                        const restoreDays = Math.min(balance.used, singleDayPaidLeave.days || 1);
                        const updatedBal = await tx.leaveBalance.update({
                            where: { id: balance.id },
                            data: {
                                used: { decrement: restoreDays },
                                remaining: { increment: restoreDays },
                            },
                        });
                        assertBalanceInvariant(updatedBal, `Modify Attendance Revert Leave ${employeeId}`);
                    }
                }
            }
            return await tx.attendance.upsert({
                where: {
                    employeeId_date: {
                        employeeId,
                        date: normalizedTarget,
                    },
                },
                update: {
                    status: recomputedStatus,
                    punchIn: isLwpOverride ? null : (payload.punchIn !== undefined ? (payload.punchIn || null) : undefined),
                    punchOut: isLwpOverride ? null : (payload.punchOut !== undefined ? (payload.punchOut || null) : undefined),
                    workingHours: recomputedDuration || undefined,
                    regularizationStatus: 'approved',
                    regularizationReason: effectiveReason,
                    location: effectiveLocation,
                    approvedById: actorUserId,
                    isManualOverride: true,
                    manualModifiedAt: new Date(),
                    manualModifiedById: actorUserId,
                    manualRemarks: cleanRemarks,
                    source: 'manual',
                    // Clear missed punch-out flag when HR provides a real punch-out
                    ...(clearMissedFlag ? { missedPunchOut: false, missedPunchOutAt: null } : {}),
                },
                create: {
                    companyId,
                    employeeId,
                    date: normalizedTarget,
                    status: recomputedStatus,
                    punchIn: isLwpOverride ? null : (payload.punchIn || null),
                    punchOut: isLwpOverride ? null : (payload.punchOut || null),
                    workingHours: recomputedDuration || '9 hrs',
                    regularizationStatus: 'approved',
                    regularizationReason: effectiveReason,
                    location: effectiveLocation,
                    approvedById: actorUserId,
                    isManualOverride: true,
                    manualModifiedAt: new Date(),
                    manualModifiedById: actorUserId,
                    manualRemarks: cleanRemarks,
                    source: 'manual',
                },
                include: {
                    employee: {
                        include: {
                            user: { select: { id: true, name: true, email: true, avatar: true } },
                        },
                    },
                },
            });
        });
        // Retrieve actor user details
        const actorUser = await prisma.user.findUnique({
            where: { id: actorUserId },
            include: { role: true },
        });
        // Enterprise Audit Log Recording — includes missed punch-out resolution detail
        const wasMissedPunchOut = existing?.missedPunchOut === true;
        const dateFormatted = typeof payload.date === 'string' ? payload.date.split('T')[0] : payload.date;
        await AuditService.record({
            companyId,
            actor: actorUser || { id: actorUserId },
            actorRole: actorUser?.role?.name || actorUser?.role?.displayName,
            event: 'ATTENDANCE_MODIFIED',
            category: 'attendance',
            action: 'override',
            targetType: 'attendance',
            targetId: updated.id,
            targetName: `${employee.user?.name || employee.employeeCode} (${dateFormatted})`,
            summary: `Manual attendance override for ${employee.user?.name || employee.employeeCode} on ${dateFormatted}: ${existing ? existing.status : 'unrecorded'} -> ${recomputedStatus}`,
            previousState: {
                status: existing ? existing.status : 'unrecorded',
                punchIn: existing?.punchIn || null,
                punchOut: existing?.punchOut || null,
                workingHours: existing?.workingHours || null,
            },
            newState: {
                status: recomputedStatus,
                punchIn: payload.punchIn || null,
                punchOut: payload.punchOut || null,
                workingHours: recomputedDuration || updated.workingHours,
                remarks: payload.remarks.trim(),
            },
            result: 'success',
            source: 'ui',
            payload: {
                attendanceId: updated.id,
                employeeId: employee.id,
                employeeCode: employee.employeeCode,
                employeeName: employee.user?.name || employee.employeeCode,
                date: dateFormatted,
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
                ...(wasMissedPunchOut && clearMissedFlag ? {
                    resolvedMissedPunchOut: true,
                    previousMissedPunchOutAt: existing?.missedPunchOutAt?.toISOString() || null,
                } : {}),
                timestamp: new Date().toISOString(),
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
        if (!payload.skipPayslipSync) {
            await PayrollService.syncUnpaidPayslipIfExists(companyId, employeeId, normalizedTarget);
        }
        return updated;
    }
    /**
     * Batch-modify multiple attendance dates for an employee in one operation.
     */
    static async modifyAttendanceBatch(companyId, actorUserId, payload) {
        if (!payload.dates || !Array.isArray(payload.dates) || payload.dates.length === 0) {
            throw new Error('At least one date is required for batch attendance modification');
        }
        const uniqueDates = Array.from(new Set(payload.dates.map((d) => d.slice(0, 10)))).sort();
        const results = [];
        const touchedMonths = new Map();
        for (const dateStr of uniqueDates) {
            const updated = await this.modifyAttendance(companyId, actorUserId, {
                employeeId: payload.employeeId,
                date: dateStr,
                status: payload.status,
                punchIn: payload.punchIn,
                punchOut: payload.punchOut,
                workingHours: payload.workingHours,
                remarks: payload.remarks,
                location: payload.location,
                leaveType: payload.leaveType,
                skipPayslipSync: true,
            });
            results.push(updated);
            const [y, m, d] = dateStr.split('-').map(Number);
            if (y && m && d) {
                const key = `${y}-${String(m).padStart(2, '0')}`;
                if (!touchedMonths.has(key)) {
                    touchedMonths.set(key, new Date(Date.UTC(y, m - 1, d)));
                }
            }
        }
        const resolvedEmpId = results[0]?.employeeId || payload.employeeId;
        for (const dt of touchedMonths.values()) {
            await PayrollService.syncUnpaidPayslipIfExists(companyId, resolvedEmpId, dt);
        }
        return results;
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
                select: {
                    id: true,
                    employeeCode: true,
                    alwaysPresent: true,
                    shift: true,
                    shiftId: true,
                    branch: true,
                    workingSite: true,
                    shiftRel: true,
                    status: true,
                    allowMobilePunch: true,
                    lifecycleEvents: true,
                    user: {
                        select: {
                            id: true,
                            role: {
                                select: {
                                    name: true,
                                },
                            },
                        },
                    },
                },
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
        const shiftTimingStr = resolvedShift.inTime && resolvedShift.outTime
            ? `${resolvedShift.inTime} - ${resolvedShift.outTime}`
            : '09:30 AM - 06:30 PM';
        const isAlwaysPresent = isAlwaysPresentEmployee(employee);
        return {
            isCheckedIn: isAlwaysPresent ? true : (!!record && !record.punchOut),
            isOnBreak,
            punchIn: record?.punchIn || (isAlwaysPresent ? '09:30 AM' : null),
            punchOut: record?.punchOut || (isAlwaysPresent ? '06:30 PM' : null),
            workingHours: (record?.workingHours && record.workingHours !== '0 hrs') ? record.workingHours : (isAlwaysPresent ? '9.0 hrs' : '0 hrs'),
            status: isAlwaysPresent ? 'present' : (record?.status || 'not_punched'),
            shift: employee?.shift || `General Shift (${shiftTimingStr})`,
            shiftName: resolvedShift.name,
            shiftTiming: shiftTimingStr,
            shiftIn: resolvedShift.inTime || '09:30 AM',
            shiftOut: resolvedShift.outTime || '06:30 PM',
            shiftStart: resolvedShift.inTime || '09:30 AM',
            shiftEnd: punchStateResult.shiftEndLabel || resolvedShift.outTime || '06:30 PM',
            shiftDetails: {
                name: resolvedShift.name,
                inTime: resolvedShift.inTime || '09:30 AM',
                outTime: resolvedShift.outTime || '06:30 PM',
            },
            quotaSeconds: 9 * 3600,
            elapsedSeconds,
            station: record?.location || (employee ? `${employee.branch} (${employee.workingSite || 'Office'})` : 'Head Office'),
            breaks: meta.breaks || [],
            sessions: meta.sessions || [],
            // Pending punch-out enrichment
            punchState: punchStateResult.state,
            missedPunchOut: record?.missedPunchOut ?? false,
            missedPunchOutAt: record?.missedPunchOutAt ?? null,
            allowMobilePunch: Boolean(employee?.allowMobilePunch),
            canMobilePunch: canUseMobilePunch(employee?.user ? { id: employee.user.id, role: employee.user.role?.name } : null, employee),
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
        let employee = null;
        try {
            employee = await prisma.employee.findUnique({
                where: { id: employeeId },
                include: {
                    salaryStructure: true,
                    lifecycleEvents: true,
                    shiftRel: true,
                    payTypeHistories: {
                        orderBy: [{ effectiveFromMonth: 'desc' }, { createdAt: 'desc' }],
                    },
                    user: { select: { name: true, email: true, avatar: true } },
                },
            });
        }
        catch {
            employee = await prisma.employee.findUnique({
                where: { id: employeeId },
                include: {
                    salaryStructure: true,
                    lifecycleEvents: true,
                    shiftRel: true,
                    user: { select: { name: true, email: true, avatar: true } },
                },
            });
        }
        // Elapsed days in month (capped at today if current month)
        let daysElapsed = daysInMonth;
        if (currentYear === today.getUTCFullYear() && currentMonth === today.getUTCMonth()) {
            daysElapsed = Math.min(daysInMonth, today.getUTCDate());
        }
        else if (currentYear > today.getUTCFullYear() || (currentYear === today.getUTCFullYear() && currentMonth > today.getUTCMonth())) {
            daysElapsed = 0;
        }
        // 1. Calculate weekly offs in the current month & to-date
        let weeklyOffDays = 0;
        let weeklyOffDaysToDate = 0;
        for (let d = 1; d <= daysInMonth; d++) {
            const dt = new Date(Date.UTC(currentYear, currentMonth, d));
            if (isWeeklyOffForEmployee(dt, employee)) {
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
        // 3. Fetch attendance records and approved 1-hr permissions for this employee in the current month
        const [rawRecords, approvedPerms] = await Promise.all([
            prisma.attendance.findMany({
                where: {
                    companyId,
                    employeeId,
                    date: {
                        gte: startOfMonth,
                        lte: endOfMonth,
                    },
                },
                orderBy: { date: 'desc' },
            }),
            prisma.attendancePermission.findMany({
                where: {
                    companyId,
                    employeeId,
                    status: 'approved',
                    date: {
                        gte: startOfMonth,
                        lte: endOfMonth,
                    },
                },
                select: { date: true, type: true, durationMinutes: true, status: true },
            }).catch(() => []),
        ]);
        const records = employee ? rawRecords.filter((rec) => isEmployedOn(employee, rec.date)) : rawRecords;
        const empShift = resolveEmployeeShift(employee?.shiftRel, employee?.shift);
        const isAlwaysPresent = isAlwaysPresentEmployee(employee);
        const approvedPermsByDate = new Map();
        for (const p of approvedPerms) {
            const dStr = p.date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
            const arr = approvedPermsByDate.get(dStr) || [];
            arr.push(p);
            approvedPermsByDate.set(dStr, arr);
        }
        const resolveEffectiveRecStatus = (rec) => {
            if (isAlwaysPresent)
                return 'present';
            if (isOutdoorDutyRow(rec))
                return 'present';
            if (rec.status === 'on_leave' || rec.status === 'weekly_off' || rec.status === 'holiday') {
                return rec.status;
            }
            if (rec.isManualOverride)
                return rec.status;
            const hasPunch = Boolean(rec.punchIn && rec.punchIn.trim() !== '' && rec.punchIn !== '—' && rec.punchIn !== '--:--');
            if (hasPunch) {
                const dStr = rec.date instanceof Date ? rec.date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : String(rec.date).split('T')[0];
                return evaluatePunchStatus({
                    punchIn: rec.punchIn,
                    punchOut: rec.punchOut,
                    shift: empShift,
                    approvedPermissions: approvedPermsByDate.get(dStr) || [],
                    totalProductiveMinutes: extractTotalProductiveMinutesFromRow(rec),
                }).status;
            }
            return rec.status;
        };
        let daysPresent = 0; // On-time present
        let lateDays = 0;
        let absentDays = 0;
        let halfDays = 0;
        let totalWorkingMinutes = 0;
        for (const rec of records) {
            const effStatus = resolveEffectiveRecStatus(rec);
            if (effStatus === 'present') {
                daysPresent++;
            }
            else if (effStatus === 'late') {
                lateDays++;
            }
            else if (effStatus === 'half_day') {
                halfDays++;
            }
            else if (effStatus === 'absent') {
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
        if (isAlwaysPresent) {
            absentDays = 0;
            halfDays = 0;
            daysPresent = daysElapsed;
        }
        const workingHoursThisMonth = isAlwaysPresent && totalWorkingMinutes === 0
            ? daysElapsed * 9
            : Math.round((totalWorkingMinutes / 60) * 10) / 10;
        const totalWorkingDays = isAlwaysPresent ? daysElapsed : daysPresent + lateDays + (halfDays * 0.5);
        // Off days comprise paid weekly offs and approved leaves
        const offDays = weeklyOffDays + leaveDays;
        // Unpaid days account for both full absences and half-days
        const unpaidDays = isAlwaysPresent ? 0 : (absentDays + (halfDays * 0.5));
        const payableDays = isAlwaysPresent ? totalMonthDays : Math.max(0, Math.min(totalMonthDays, totalMonthDays - unpaidDays));
        const pendingRegularizations = await prisma.attendance.count({
            where: {
                companyId,
                employeeId,
                regularizationStatus: 'pending',
            },
        });
        const targetPeriodKey = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;
        const isDailyWageWorker = employee && resolveEffectivePayTypeForMonth(employee, targetPeriodKey) === 'daily_wage';
        if (isDailyWageWorker) {
            // Never auto-create SalaryStructure on read for daily-wage workers!
            const [dwPolicy, rateRow, optsRow, monthHolidays, empLoans] = await Promise.all([
                CompanyPolicyService.getWorkerPolicy(companyId),
                prisma.dailyWageRate
                    .findUnique({ where: { employeeId_periodKey: { employeeId, periodKey: targetPeriodKey } } })
                    .catch(() => null),
                prisma.workerPayrollOptions
                    .findUnique({ where: { employeeId_periodKey: { employeeId, periodKey: targetPeriodKey } } })
                    .catch(() => null),
                prisma.holiday.findMany({
                    where: { companyId, status: 'active', date: { gte: startOfMonth, lte: endOfMonth } },
                }),
                prisma.loan.findMany({
                    where: { companyId, employeeId, status: 'active', balanceAmount: { gt: 0 } },
                }),
            ]);
            const dwCalc = calculateDailyWagePay({
                employee,
                periodKey: targetPeriodKey,
                attendanceRows: records,
                holidays: monthHolidays,
                approvedLeaves,
                approvedPermissions: approvedPerms,
                ratePerDay: rateRow?.ratePerDay ?? null,
                policy: dwPolicy,
                options: optsRow
                    ? {
                        applyPf: optsRow.applyPf,
                        applyEsic: optsRow.applyEsic,
                        applyPt: optsRow.applyPt,
                        recoverLoanEmi: optsRow.recoverLoanEmi,
                        lateHandling: optsRow.lateHandling || 'company_default',
                    }
                    : null,
                loans: empLoans,
                clock: today,
            });
            const attendanceLogs = records.map((r) => {
                const dateStr = r.date instanceof Date ? r.date.toISOString().split('T')[0] : String(r.date).split('T')[0];
                return {
                    id: r.id,
                    date: dateStr,
                    punchIn: r.punchIn || '--:--',
                    punchOut: r.punchOut || '--:--',
                    workingHours: r.workingHours || '0 hrs',
                    status: resolveEffectiveRecStatus(r),
                    location: r.location,
                    regularizationStatus: r.regularizationStatus,
                    regularizationReason: r.regularizationReason,
                };
            });
            return {
                currentMonthName,
                payType: 'daily_wage',
                dailyWageRate: rateRow?.ratePerDay ?? null,
                wageMissing: dwCalc.wageMissing,
                dailyWageBreakdown: dwCalc.breakdown,
                totalMonthDays: daysInMonth,
                daysInMonth,
                daysElapsed,
                daysPresent,
                lateDays,
                halfDays,
                totalWorkingDays: dwCalc.paidDays,
                weeklyOffDays: dwCalc.breakdown.weeklyOffs,
                leaveDays: dwCalc.breakdown.leave,
                offDays: dwCalc.breakdown.weeklyOffs + dwCalc.breakdown.holidays,
                absentDays: dwCalc.breakdown.absent,
                payableDays: dwCalc.paidDays,
                paidDays: dwCalc.paidDays,
                workingHoursThisMonth,
                pendingRegularizations,
                liveAccruedDays: dwCalc.paidDays,
                liveAccruedGross: dwCalc.earned,
                liveAccruedNet: dwCalc.net,
                shift: employee?.shift || 'General Shift (09:30 AM - 06:30 PM)',
                attendanceLogs,
                salary: {
                    payType: 'daily_wage',
                    dailyWageRate: rateRow?.ratePerDay ?? null,
                    wageMissing: dwCalc.wageMissing,
                    grossSalary: dwCalc.earned,
                    basicSalary: dwCalc.earned,
                    hra: 0,
                    conveyance: 0,
                    specialAllowance: 0,
                    dailyWage: rateRow?.ratePerDay ?? 0,
                    payableDays: dwCalc.paidDays,
                    paidDays: dwCalc.paidDays,
                    unpaidDays: dwCalc.breakdown.absent + dwCalc.breakdown.latePenaltyDays,
                    lopDeduction: 0,
                    earnedGross: dwCalc.earned,
                    pfDeduction: dwCalc.pf,
                    employerPfDeduction: 0,
                    esicDeduction: dwCalc.esic,
                    employerEsicDeduction: 0,
                    ptDeduction: dwCalc.pt,
                    tdsMonthly: 0,
                    diwaliBonusDeduction: dwCalc.diwaliBonusDeduction,
                    otherDeductions: 0,
                    totalDeductions: dwCalc.totalDeductions,
                    netSalary: dwCalc.net,
                    liveAccruedDays: dwCalc.paidDays,
                    liveAccruedGross: dwCalc.earned,
                    liveAccruedNet: dwCalc.net,
                    bankName: employee?.salaryStructure?.bankName || null,
                    accountNumber: employee?.salaryStructure?.accountNumber ? `••••${employee.salaryStructure.accountNumber.slice(-4)}` : null,
                    ifscCode: employee?.salaryStructure?.ifscCode || null,
                    currency: 'INR',
                    currencySymbol: '₹',
                },
            };
        }
        // 4. Fetch or build salary structure for this employee (monthly staff)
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
        const esicDeduction = PayrollConfigService.calculateESIC(earnedGross, basicSalary, struct?.esicApplicable);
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
        // Employer ESIC (3.25% of Basic Salary when ESIC & Employer ESIC are applicable)
        let employerEsicDeduction = 0;
        const isEsicEligible = Boolean(struct?.esicApplicable);
        if (isEsicEligible && struct?.employerEsicApplicable) {
            if (struct.employerEsicType === 'amount') {
                employerEsicDeduction = Math.round(struct.employerEsicValue || 0);
            }
            else {
                const erEsicRate = (struct.employerEsicValue ?? 3.25) / 100;
                employerEsicDeduction = Math.round(basicSalary * erEsicRate);
            }
        }
        // Deduct Employee & Employer PF/ESIC from gross salary alongside other deductions
        const otherDeductions = struct?.otherDeductions || 0;
        const totalDeductions = pfDeduction +
            employerPfDeduction +
            esicDeduction +
            employerEsicDeduction +
            ptDeduction +
            tdsMonthly +
            diwaliBonusDeduction +
            otherDeductions;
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
                status: resolveEffectiveRecStatus(r),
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
                employerPfDeduction,
                esicDeduction,
                employerEsicDeduction,
                ptDeduction,
                tdsMonthly,
                diwaliBonusDeduction,
                otherDeductions,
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
     * Deprecated: READ endpoints must never write or fabricate synthetic attendance data.
     */
    static async ensureTodayAttendance(_companyId) {
        return;
    }
    /**
     * Real-time executive attendance statistics & working payroll computed from real punches and shifts.
     */
    static async getStats(companyId, nowClock, scope) {
        const clock = nowClock ? (nowClock instanceof Date ? nowClock : new Date(nowClock)) : new Date();
        const today = this.getISTDate(clock);
        const empWhere = {
            companyId,
            status: { notIn: ['terminated', 'resigned'] },
        };
        let attWhere = { companyId, date: today };
        let leaveWhere = {
            companyId,
            status: 'approved',
            startDate: { lte: today },
            endDate: { gte: today },
        };
        let regWhere = { companyId, regularizationStatus: 'pending' };
        if (scope && !scope.isCompanyWide) {
            if (scope.isManager) {
                empWhere.reportingManagerId = scope.employeeId || 'unmatched-manager-never';
                const teamIds = scope.teamEmployeeIds;
                attWhere.employeeId = { in: teamIds };
                leaveWhere.employeeId = { in: teamIds };
                regWhere.employeeId = { in: teamIds };
            }
            else if (scope.isEmployee) {
                empWhere.id = scope.employeeId || 'unmatched-employee-never';
                attWhere.employeeId = scope.employeeId || 'unmatched-employee-never';
                leaveWhere.employeeId = scope.employeeId || 'unmatched-employee-never';
                regWhere.employeeId = scope.employeeId || 'unmatched-employee-never';
            }
        }
        const [employees, rowsForDate, approvedLeaves, holidays, pendingRegularizations, approvedPermissions, recentRates] = await Promise.all([
            prisma.employee.findMany({
                where: empWhere,
                include: {
                    salaryStructure: true,
                    lifecycleEvents: true,
                    shiftRel: true,
                    branchRel: true,
                    payTypeHistories: {
                        orderBy: [{ effectiveFromMonth: 'desc' }, { createdAt: 'desc' }],
                        take: 3,
                    },
                },
            }).catch(() => prisma.employee.findMany({
                where: empWhere,
                include: {
                    salaryStructure: true,
                    lifecycleEvents: true,
                    shiftRel: true,
                    branchRel: true,
                },
            })),
            prisma.attendance.findMany({
                where: attWhere,
            }),
            prisma.leaveRequest.findMany({
                where: leaveWhere,
                select: { id: true, employeeId: true, type: true, reason: true, status: true },
            }),
            prisma.holiday.findMany({
                where: {
                    companyId,
                    status: 'active',
                    date: today,
                },
            }),
            prisma.attendance.count({
                where: regWhere,
            }),
            prisma.attendancePermission.findMany({
                where: {
                    companyId,
                    date: today,
                    status: 'approved',
                },
                select: { employeeId: true, type: true, durationMinutes: true, status: true },
            }).catch(() => []),
            prisma.dailyWageRate.findMany({
                where: {
                    companyId,
                    periodKey: { lte: getCurrentISTPeriodKey(clock) },
                },
                orderBy: [{ periodKey: 'desc' }, { updatedAt: 'desc' }],
            }).catch(() => []),
        ]);
        const currentISTPeriod = getCurrentISTPeriodKey(clock);
        const dailyWageMap = new Map();
        for (const r of recentRates) {
            if (!dailyWageMap.has(r.employeeId)) {
                dailyWageMap.set(r.employeeId, r.ratePerDay);
            }
        }
        const normalizedEmps = employees.map((e) => ({
            ...e,
            payType: resolveEffectivePayTypeForMonth(e, currentISTPeriod),
        }));
        return computeAttendanceSnapshot({
            companyId,
            employees: normalizedEmps,
            rowsForDate,
            leaves: approvedLeaves,
            holidays,
            permissions: approvedPermissions,
            nowIst: clock,
            pendingRegularizations,
            dailyWageMap,
        });
    }
    /**
     * Broadcast real-time attendance stats update across websocket connections
     */
    static async broadcastStatsUpdate(companyId) {
        try {
            const stats = await this.getStats(companyId);
            SocketService.emitStatsUpdate(companyId, stats);
        }
        catch (err) {
            console.warn(`[AttendanceService] Failed to broadcast stats update for company ${companyId}:`, err?.message);
        }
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
                    status: { notIn: ['terminated', 'resigned'] },
                },
                include: { lifecycleEvents: true, branchRel: true },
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
            const holidaysToday = await prisma.holiday.findMany({
                where: { companyId: cid, status: 'active', date: normalizedTarget },
            });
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
                    const matchedHoliday = holidaysToday.find((h) => isHolidayForEmployee(h, emp)) || null;
                    const isEmpWeeklyOff = isWeeklyOffForEmployee(normalizedTarget, emp);
                    const offDayName = getEmployeeWeeklyOffDay(emp);
                    const resolved = resolveDayStatus({
                        employee: emp,
                        date: targetDateStr,
                        realRow: null,
                        approvedLeave: leaveMap.get(emp.id) || null,
                        holiday: matchedHoliday,
                        isWeeklyOff: isEmpWeeklyOff,
                        now: normalizedTarget,
                    });
                    if (isAlwaysPresentEmployee(emp) || resolved.status === 'present') {
                        recordsToCreate.push({
                            companyId: cid,
                            employeeId: emp.id,
                            date: normalizedTarget,
                            punchIn: resolved.punchIn || '09:30 AM',
                            punchOut: resolved.punchOut || '06:30 PM',
                            workingHours: resolved.workingHours || '9.0 hrs',
                            status: 'present',
                            location: resolved.location || 'Corporate HQ',
                            geofenceValid: true,
                            regularizationStatus: 'none',
                        });
                    }
                    else if (resolved.status === 'outdoor_duty') {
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
                            regularizationReason: resolved.leaveReason ? `Outdoor Duty: ${resolved.leaveReason}` : 'Outdoor Duty',
                        });
                    }
                    else if (resolved.status === 'on_leave') {
                        markedOnLeaveCount++;
                        recordsToCreate.push({
                            companyId: cid,
                            employeeId: emp.id,
                            date: normalizedTarget,
                            punchIn: null,
                            punchOut: null,
                            workingHours: '0 hrs',
                            status: 'on_leave',
                            location: resolved.location || 'Approved Leave',
                            geofenceValid: true,
                            regularizationStatus: 'approved',
                            regularizationReason: resolved.leaveReason ? `${resolved.leaveType}: ${resolved.leaveReason}` : 'Approved leave',
                        });
                    }
                    else if (resolved.status === 'holiday') {
                        recordsToCreate.push({
                            companyId: cid,
                            employeeId: emp.id,
                            date: normalizedTarget,
                            punchIn: null,
                            punchOut: null,
                            workingHours: '0 hrs',
                            status: 'holiday',
                            location: `Holiday: ${resolved.holidayName || 'Company Holiday'}`,
                            geofenceValid: true,
                            regularizationStatus: 'none',
                        });
                    }
                    else if (resolved.status === 'weekly_off') {
                        markedWeeklyOffCount++;
                        recordsToCreate.push({
                            companyId: cid,
                            employeeId: emp.id,
                            date: normalizedTarget,
                            punchIn: null,
                            punchOut: null,
                            workingHours: '0 hrs',
                            status: 'weekly_off',
                            location: `Weekly Off (${offDayName})`,
                            geofenceValid: true,
                            regularizationStatus: 'none',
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
                            regularizationStatus: 'none',
                        });
                    }
                }
                else if (isAlwaysPresentEmployee(emp)) {
                    // Leadership/Executive personnel: guarantee always marked present, never missed punch out or absent
                    if (existing.status === 'absent' || existing.missedPunchOut || !existing.punchOut) {
                        await prisma.attendance.update({
                            where: { id: existing.id },
                            data: {
                                status: 'present',
                                punchIn: existing.punchIn && existing.punchIn !== '--:--' && existing.punchIn !== '—' ? existing.punchIn : '09:30 AM',
                                punchOut: existing.punchOut && existing.punchOut !== '--:--' && existing.punchOut !== '—' ? existing.punchOut : '06:30 PM',
                                workingHours: existing.workingHours && existing.workingHours !== '0 hrs' ? existing.workingHours : '9.0 hrs',
                                location: existing.location && !existing.location.includes('Auto Marked Absent') && !existing.location.includes('Unpunched') ? existing.location : 'Corporate HQ',
                                missedPunchOut: false,
                                missedPunchOutAt: null,
                            },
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
                avatar: sanitizeAvatarUrl(r.employee.user.avatar, r.employeeId),
            };
        });
    }
    /**
     * Idempotent batch recalculation of attendance statuses across past and current records.
     * Applies the strict rule:
     * - Late punch-in (past shift start + 5m grace) -> 'half_day'
     * - Early punch-out (before shift end) -> 'half_day'
     * - Approved 1-hr permission ('late_coming' or 'early_going') grants +1 hr extra grace ONLY when approved,
     *   and still enforces the 1-hr boundary (punching beyond 1 hr still counts as 'half_day').
     * Preserves manual HR overrides, always-present employees, outdoor duty, leaves, holidays, and weekly offs.
     */
    static async recalculateAttendanceStatuses(companyId) {
        const empWhere = companyId ? { companyId } : {};
        const attWhere = {
            ...(companyId ? { companyId } : {}),
            punchIn: { not: null },
            isManualOverride: false,
            status: { notIn: ['on_leave', 'weekly_off', 'holiday'] },
        };
        const permWhere = {
            ...(companyId ? { companyId } : {}),
            status: 'approved',
        };
        const [employees, attendances, approvedPermissions] = await Promise.all([
            prisma.employee.findMany({
                where: empWhere,
                select: {
                    id: true,
                    employeeCode: true,
                    alwaysPresent: true,
                    shift: true,
                    shiftRel: { select: { name: true, inTime: true, outTime: true, workingHours: true } },
                },
            }),
            prisma.attendance.findMany({
                where: attWhere,
                select: {
                    id: true,
                    employeeId: true,
                    date: true,
                    punchIn: true,
                    punchOut: true,
                    workingHours: true,
                    status: true,
                    location: true,
                    regularizationReason: true,
                },
            }),
            prisma.attendancePermission
                .findMany({
                where: permWhere,
                select: { employeeId: true, date: true, type: true, durationMinutes: true, status: true },
            })
                .catch(() => []),
        ]);
        const empMap = new Map(employees.map((e) => [e.id, e]));
        const permMap = new Map();
        for (const p of approvedPermissions) {
            const dStr = getISTDateStrResolver(p.date);
            const key = `${p.employeeId}_${dStr}`;
            const arr = permMap.get(key) || [];
            arr.push(p);
            permMap.set(key, arr);
        }
        const updates = [];
        let toHalfDay = 0;
        let toPresent = 0;
        let skipped = 0;
        for (const row of attendances) {
            const emp = empMap.get(row.employeeId);
            if (!emp) {
                skipped++;
                continue;
            }
            const punchInClean = (row.punchIn || '').trim();
            if (!punchInClean || punchInClean === '--:--' || punchInClean === '—') {
                skipped++;
                continue;
            }
            let targetStatus;
            if (isAlwaysPresentEmployee(emp) || isOutdoorDutyRow(row)) {
                targetStatus = 'present';
            }
            else {
                const dStr = getISTDateStrResolver(row.date);
                const shiftInfo = resolveEmployeeShift(emp.shiftRel, emp.shift);
                const perms = permMap.get(`${row.employeeId}_${dStr}`) || [];
                targetStatus = evaluatePunchStatus({
                    punchIn: row.punchIn,
                    punchOut: row.punchOut,
                    shift: shiftInfo,
                    approvedPermissions: perms,
                    totalProductiveMinutes: extractTotalProductiveMinutesFromRow(row),
                }).status;
            }
            if (row.status !== targetStatus) {
                updates.push({ id: row.id, status: targetStatus });
                if (targetStatus === 'half_day')
                    toHalfDay++;
                else if (targetStatus === 'present')
                    toPresent++;
            }
        }
        // Apply updates in batches of 200
        const BATCH_SIZE = 200;
        for (let i = 0; i < updates.length; i += BATCH_SIZE) {
            const chunk = updates.slice(i, i + BATCH_SIZE);
            await prisma.$transaction(chunk.map((u) => prisma.attendance.update({
                where: { id: u.id },
                data: { status: u.status },
            })));
        }
        return {
            scanned: attendances.length,
            updated: updates.length,
            toHalfDay,
            toPresent,
            skipped,
        };
    }
}
