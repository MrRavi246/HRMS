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
     * Retrieve company-wide or employee-specific attendance logs
     */
    static async getAttendanceLogs(companyId, employeeId, filters) {
        await this.ensureTodayAttendance(companyId);
        const where = { companyId };
        if (employeeId) {
            where.employeeId = employeeId;
        }
        if (filters?.startDate || filters?.endDate) {
            where.date = {};
            if (filters.startDate) {
                where.date.gte = new Date(filters.startDate);
            }
            if (filters.endDate) {
                where.date.lte = new Date(filters.endDate);
            }
        }
        else if (filters?.year && filters?.month) {
            const monthNames = [
                'january', 'february', 'march', 'april', 'may', 'june',
                'july', 'august', 'september', 'october', 'november', 'december'
            ];
            const mIdx = monthNames.indexOf(filters.month.toLowerCase().trim());
            if (mIdx >= 0) {
                const start = new Date(Date.UTC(filters.year, mIdx, 1));
                const end = new Date(Date.UTC(filters.year, mIdx + 1, 0, 23, 59, 59));
                where.date = { gte: start, lte: end };
            }
        }
        const takeLimit = filters?.take || 150;
        const records = await prisma.attendance.findMany({
            where,
            include: {
                employee: {
                    include: { user: true },
                },
            },
            orderBy: { date: 'desc' },
            take: takeLimit,
        });
        return records.map((r) => {
            const { durationStr, overtimeMinutes } = this.calculateWorkingDuration(r.punchIn, r.punchOut);
            const overtimeStr = overtimeMinutes > 0 ? `${Math.floor(overtimeMinutes / 60)}h ${overtimeMinutes % 60}m` : '0h 00m';
            const meta = this.parseMetadata(r.regularizationReason);
            return {
                id: r.id,
                date: r.date.toISOString().split('T')[0],
                punchIn: r.punchIn || '--:--',
                punchOut: r.punchOut || '--:--',
                workingHours: r.punchOut ? (r.workingHours || durationStr) : (r.workingHours || '0 hrs'),
                overtime: overtimeStr,
                status: r.status,
                location: r.location,
                geofenceValid: r.geofenceValid,
                regularizationStatus: r.regularizationStatus,
                regularizationReason: r.regularizationReason,
                breaks: meta.breaks || [],
                sessions: meta.sessions || [],
                employeeName: r.employee.user.name,
                employeeCode: r.employee.employeeCode,
                department: r.employee.department || 'GENERAL',
                avatar: r.employee.user.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
            };
        });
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
