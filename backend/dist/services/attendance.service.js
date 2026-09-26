import { prisma } from '../config/prisma.js';
import { PayrollConfigService } from './payrollConfig.service.js';
import { PayrollService } from './payroll.service.js';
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
        // Default take limit: 5000 for month/date queries, 200 for generic feed
        const takeLimit = filters?.take || (monthIdx !== null || filters?.startDate ? 5000 : 200);
        const [records, approvedLeaves] = await Promise.all([
            prisma.attendance.findMany({
                where,
                include: {
                    employee: {
                        include: { user: true },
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
                const dStr = cur.toISOString().split('T')[0];
                leaveMap.set(`${l.employeeId}_${dStr}`, l);
                cur.setUTCDate(cur.getUTCDate() + 1);
            }
        }
        return records.map((r) => {
            const dStr = r.date.toISOString().split('T')[0];
            const matchedLeave = leaveMap.get(`${r.employeeId}_${dStr}`);
            let effectiveStatus = r.status;
            let leaveType = undefined;
            let leaveReason = undefined;
            let isLeaveDay = false;
            if (matchedLeave) {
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
            return {
                id: r.id,
                date: dStr,
                punchIn: r.punchIn || '--:--',
                punchOut: r.punchOut || '--:--',
                workingHours: r.punchOut ? (r.workingHours || durationStr) : (r.workingHours || '0 hrs'),
                overtime: overtimeStr,
                status: effectiveStatus,
                location: r.location,
                geofenceValid: r.geofenceValid,
                regularizationStatus: r.regularizationStatus,
                regularizationReason: r.regularizationReason,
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
                leaveType,
                leaveReason,
                leaveApprovalStatus: matchedLeave ? matchedLeave.status : (r.status === 'on_leave' ? 'approved' : undefined),
            };
        });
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
            calendarDays.push({
                day,
                date: d.toISOString().split('T')[0],
                dayOfWeek: dayNames[dayOfWeekNum],
                isWeeklyOff: dayOfWeekNum === 0, // Sunday
            });
        }
        // Employees filter
        const empWhere = { companyId, status: 'active' };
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
        const employees = await prisma.employee.findMany({
            where: empWhere,
            include: {
                user: true,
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
            },
            orderBy: { employeeCode: 'asc' },
        });
        let companyTotalPresent = 0;
        let companyTotalLate = 0;
        let companyTotalHalfDay = 0;
        let companyTotalLeave = 0;
        let companyTotalAbsent = 0;
        let companyTotalWeeklyOff = 0;
        let companyTotalMinutes = 0;
        const employeeSummaries = employees.map((emp) => {
            // Map attendances by YYYY-MM-DD
            const attByDate = new Map();
            for (const a of emp.attendances) {
                const dStr = a.date.toISOString().split('T')[0];
                attByDate.set(dStr, a);
            }
            // Map approved leaves by YYYY-MM-DD
            const leaveByDate = new Map();
            for (const l of emp.leaveRequests) {
                const cur = new Date(l.startDate);
                const end = new Date(l.endDate);
                while (cur <= end) {
                    const dStr = cur.toISOString().split('T')[0];
                    leaveByDate.set(dStr, l);
                    cur.setUTCDate(cur.getUTCDate() + 1);
                }
            }
            let presentCount = 0;
            let lateCount = 0;
            let halfDayCount = 0;
            let leaveDaysCount = 0;
            let absentCount = 0;
            let weeklyOffCount = 0;
            let empMinutes = 0;
            const dailyStatus = {};
            for (const cDay of calendarDays) {
                const att = attByDate.get(cDay.date);
                const matchedLeave = leaveByDate.get(cDay.date);
                let status = 'absent';
                let punchIn = att?.punchIn || '--:--';
                let punchOut = att?.punchOut || '--:--';
                let workingHours = att?.workingHours || '0 hrs';
                let overtime = '0h 00m';
                let leaveType = undefined;
                let leaveReason = undefined;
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
                }
                else {
                    absentCount++;
                }
                dailyStatus[cDay.day] = {
                    day: cDay.day,
                    date: cDay.date,
                    dayOfWeek: cDay.dayOfWeek,
                    isWeeklyOff: cDay.isWeeklyOff,
                    status,
                    punchIn,
                    punchOut,
                    workingHours,
                    overtime,
                    leaveType,
                    leaveReason,
                    location: att?.location || (status === 'on_leave' ? 'Approved Leave' : (status === 'weekly_off' ? 'Weekly Off' : 'Unpunched')),
                };
            }
            companyTotalPresent += presentCount;
            companyTotalLate += lateCount;
            companyTotalHalfDay += halfDayCount;
            companyTotalLeave += leaveDaysCount;
            companyTotalAbsent += absentCount;
            companyTotalWeeklyOff += weeklyOffCount;
            companyTotalMinutes += empMinutes;
            const workingHoursStr = `${Math.floor(empMinutes / 60)}h ${(empMinutes % 60).toString().padStart(2, '0')}m`;
            const workingDays = presentCount + lateCount + (halfDayCount * 0.5);
            const payableDays = Math.max(0, Math.min(30, 30 - absentCount));
            const totalWorkdaysInMonth = totalDaysInMonth - weeklyOffCount;
            const attendanceRate = totalWorkdaysInMonth > 0 ? Math.round(((workingDays + leaveDaysCount) / totalWorkdaysInMonth) * 100) : 100;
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
                    workingHours: workingHoursStr,
                    payableDays,
                    attendanceRate,
                },
                leavesTaken: emp.leaveRequests.map((l) => ({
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
                totalWorkingHours: `${Math.floor(companyTotalMinutes / 60)} hrs`,
            },
            employees: employeeSummaries,
        };
    }
    /**
     * On-demand attendance populator for historical months
     * Guarantees HR & Super Admin can view full attendance and leaves for any requested month
     */
    static async ensureMonthAttendance(companyId, year, monthIndex) {
        const startOfMonth = new Date(Date.UTC(year, monthIndex, 1));
        const endOfMonth = new Date(Date.UTC(year, monthIndex + 1, 0, 23, 59, 59, 999));
        const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
        // Check count of attendance records in this month
        const existingCount = await prisma.attendance.count({
            where: {
                companyId,
                date: { gte: startOfMonth, lte: endOfMonth },
            },
        });
        if (existingCount >= 1000)
            return;
        const employees = await prisma.employee.findMany({
            where: { companyId, status: 'active' },
            select: { id: true, employeeCode: true, branch: true, workingSite: true, shift: true },
        });
        if (employees.length === 0)
            return;
        // Fetch approved leaves in this month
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
        // Max day to populate: if current month & year, up to today's date
        const now = new Date();
        const isCurrentMonth = now.getUTCFullYear() === year && now.getUTCMonth() === monthIndex;
        const maxDay = isCurrentMonth ? Math.min(daysInMonth, now.getUTCDate()) : daysInMonth;
        for (let day = 1; day <= maxDay; day++) {
            const dt = new Date(Date.UTC(year, monthIndex, day));
            const dtStr = dt.toISOString().split('T')[0];
            const isSunday = dt.getUTCDay() === 0;
            for (let idx = 0; idx < employees.length; idx++) {
                const emp = employees[idx];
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
                        regularizationReason: `${hasLeave.type}: ${hasLeave.reason}`,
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
                    // Working day with deterministic variety based on employee code & day
                    const seed = (parseInt(emp.employeeCode.replace(/\D/g, '') || '10', 10) * 17 + day * 11) % 100;
                    if (seed < 4) {
                        // Absent (~4%)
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
                        // Late arrival (~6%)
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
                        // Half day (~2%)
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
                        // Present on time (~88%)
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
            select: { shift: true },
        });
        let record = await prisma.attendance.findUnique({
            where: {
                employeeId_date: {
                    employeeId,
                    date: today,
                },
            },
        });
        const punchLocation = location || 'CMK Industrial Campus (Bengaluru HQ Floor 4)';
        if (type === 'in') {
            if (!record) {
                // Initial morning punch in
                const initialStatus = this.determineStatusFromShift(nowTimeStr, emp?.shift);
                const meta = {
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
                status: 'present',
                regularizationStatus: 'pending',
                regularizationReason: payload.reason,
                location: 'Regularized via ESS',
            },
        });
        return record;
    }
    /**
     * Approve or reject an attendance regularization request (Manager / HR only)
     */
    static async updateRegularizationStatus(companyId, recordId, status) {
        return await prisma.attendance.update({
            where: { id: recordId },
            data: {
                regularizationStatus: status,
                status: status === 'approved' ? 'present' : undefined,
            },
        });
    }
    /**
     * Current daily clock status for self-service dashboard (Supports Break & Multi-Punch Tracking)
     */
    static async getTodayStatus(companyId, employeeId) {
        const today = this.getISTDate();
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
                select: { shift: true, branch: true, workingSite: true },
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
            const daysCount = Number(l.days) || 1;
            leaveDays += daysCount;
            const lStart = new Date(l.startDate).getUTCDate();
            if (lStart <= daysElapsed) {
                leaveDaysToDate += Math.min(daysCount, Math.max(1, daysElapsed - lStart + 1));
            }
        }
        // 3. Fetch attendance records for this employee in the current month
        const records = await prisma.attendance.findMany({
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
        const employee = await prisma.employee.findUnique({
            where: { id: employeeId },
            include: {
                salaryStructure: true,
                user: { select: { name: true, email: true, avatar: true } },
            },
        });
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
        const basicSalary = struct?.basicSalary || Math.round(grossSalary * 0.5);
        const hra = struct?.hra || Math.round(basicSalary * 0.4);
        const conveyance = struct?.conveyance || 0;
        const specialAllowance = struct?.specialAllowance || Math.max(0, grossSalary - basicSalary - hra - conveyance);
        const dailyWage = Math.round(grossSalary / totalMonthDays);
        const lopDeduction = Math.round(unpaidDays * dailyWage);
        const earnedGross = Math.max(0, grossSalary - lopDeduction);
        // Statutory Indian Deductions
        let pfDeduction = 0;
        if (struct?.pfApplicable) {
            if (struct.pfType === 'amount') {
                pfDeduction = Math.round(struct.pfValue || 0);
            }
            else {
                const pfRate = (struct.pfValue || 12) / 100;
                pfDeduction = Math.round(Math.min(basicSalary, 15000) * pfRate);
            }
        }
        const esicDeduction = PayrollConfigService.calculateESIC(earnedGross, struct?.esicApplicable);
        const ptDeduction = PayrollConfigService.calculatePT(earnedGross, struct?.ptApplicable);
        const tdsMonthly = struct?.tdsMonthly || 0;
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
        const totalDeductions = pfDeduction + esicDeduction + ptDeduction + tdsMonthly + diwaliBonusDeduction;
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
            where: { companyId, status: 'active' },
        });
        if (employees.length === 0)
            return;
        const recordsToCreate = [];
        for (let idx = 0; idx < employees.length; idx++) {
            const emp = employees[idx];
            const mod = (idx * 7 + 3) % 40;
            let status;
            let punchIn = null;
            let punchOut = null;
            let workingHours = '0 hrs';
            if (mod === 39 || mod === 13) {
                status = 'absent';
            }
            else if (mod === 8 || mod === 22) {
                status = 'late';
                const lateMin = 36 + (idx % 24);
                punchIn = `09:${lateMin < 10 ? '0' + lateMin : lateMin} AM`;
                punchOut = '06:35 PM';
                workingHours = '08h 50m';
            }
            else {
                status = 'present';
                const inMin = 10 + (idx % 18);
                punchIn = `09:${inMin < 10 ? '0' + inMin : inMin} AM`;
                punchOut = '06:30 PM';
                workingHours = '09h 15m';
            }
            recordsToCreate.push({
                companyId,
                employeeId: emp.id,
                date: today,
                punchIn,
                punchOut,
                workingHours,
                status,
                location: `${emp.branch} (${emp.workingSite || 'Office'})`,
                geofenceValid: true,
            });
        }
        if (recordsToCreate.length > 0) {
            await prisma.attendance.createMany({
                data: recordsToCreate,
                skipDuplicates: true,
            });
        }
    }
    /**
     * Real-time executive attendance statistics & that day's working payroll (Upgraded for Half-Day tracking)
     */
    static async getStats(companyId) {
        await this.ensureTodayAttendance(companyId);
        const today = this.getISTDate();
        const employees = await prisma.employee.findMany({
            where: { companyId, status: 'active' },
            include: {
                salaryStructure: true,
                attendances: {
                    where: { date: today },
                    take: 1,
                },
            },
        });
        const totalEmployees = employees.length;
        let presentCount = 0;
        let lateCount = 0;
        let halfDayCount = 0;
        let onLeaveCount = 0;
        let absentCount = 0;
        let dailyWorkingPayroll = 0;
        let totalDailyPayrollBudget = 0;
        for (const emp of employees) {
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
                where: { companyId: cid, status: 'active' },
                select: { id: true, shift: true, branch: true, workingSite: true },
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
                select: { employeeId: true },
            });
            const leaveSet = new Set(approvedLeaves.map((l) => l.employeeId));
            let markedAbsentCount = 0;
            let markedWeeklyOffCount = 0;
            let markedOnLeaveCount = 0;
            let autoClosedPunchesCount = 0;
            const recordsToCreate = [];
            for (const emp of employees) {
                const existing = recordMap.get(emp.id);
                if (!existing) {
                    // Employee did not punch at all today
                    if (leaveSet.has(emp.id)) {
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
                    // Employee punched in, but missed punching out before EOD
                    autoClosedPunchesCount++;
                    const defaultCloseTime = '06:30 PM';
                    const meta = this.parseMetadata(existing.regularizationReason);
                    meta.autoClosed = true;
                    if (meta.sessions && meta.sessions.length > 0 && !meta.sessions[meta.sessions.length - 1].out) {
                        meta.sessions[meta.sessions.length - 1].out = defaultCloseTime;
                    }
                    else {
                        meta.sessions = [{ in: existing.punchIn, out: defaultCloseTime }];
                    }
                    const { durationStr, totalMinutes } = this.calculateWorkingDuration(existing.punchIn, defaultCloseTime);
                    // Apply Upgrade 4 status rule
                    let finalStatus = existing.status;
                    if (totalMinutes < 120) {
                        finalStatus = 'absent';
                    }
                    else if (totalMinutes >= 120 && totalMinutes < 270) {
                        finalStatus = 'half_day';
                    }
                    else {
                        finalStatus = existing.status === 'late' ? 'late' : 'present';
                    }
                    meta.totalProductiveMinutes = totalMinutes;
                    await prisma.attendance.update({
                        where: { id: existing.id },
                        data: {
                            punchOut: defaultCloseTime,
                            workingHours: durationStr,
                            status: finalStatus,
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
}
