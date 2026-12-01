import xlsx from 'xlsx';
import { prisma } from '../config/prisma.js';
import { getISTDateString, getISTTimeString, getISTMinutes, parseTimeToMinutes, resolveEmployeeShift, isHolidayForEmployee, isAlwaysPresentEmployee, evaluatePunchStatus, extractTotalProductiveMinutesFromRow, isOutdoorDutyRow, LATE_GRACE_MINUTES, } from './attendanceResolver.js';
import { isWeeklyOffForEmployee, getEmployeeWeeklyOffDay } from './weeklyOff.js';
import { isEmployedOn } from './employmentWindow.js';
import { env } from '../config/env.js';
/**
 * Pure calculation function that produces the unified attendance snapshot data
 * from raw in-memory arrays. Injectable clock allows deterministic unit tests.
 */
export function buildAttendanceSnapshotData(input) {
    const { companyId, companyName, clock, employees, todayPunches, yesterdayPunches, todayLeaves, yesterdayLeaves, holidays, todayPermissions = [], yesterdayPermissions = [], } = input;
    const dateStr = getISTDateString(clock);
    const asOfTime = getISTTimeString(clock);
    const currentMinutes = getISTMinutes(clock);
    // Compute yesterday IST date string
    const [y, m, d] = dateStr.split('-').map(Number);
    const yesterdayDateObj = new Date(Date.UTC(y, m - 1, d - 1));
    const yesterdayDateStr = yesterdayDateObj.toISOString().split('T')[0];
    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const todayDateObj = new Date(Date.UTC(y, m - 1, d));
    const dayOfWeek = daysOfWeek[todayDateObj.getUTCDay()];
    const yesterdayDayOfWeek = daysOfWeek[yesterdayDateObj.getUTCDay()];
    // Maps for fast lookups
    const todayPunchMap = new Map();
    for (const p of todayPunches) {
        if (p.employeeId)
            todayPunchMap.set(p.employeeId, p);
    }
    const yesterdayPunchMap = new Map();
    for (const p of yesterdayPunches) {
        if (p.employeeId)
            yesterdayPunchMap.set(p.employeeId, p);
    }
    const todayLeaveMap = new Map();
    for (const l of todayLeaves) {
        if (l.employeeId)
            todayLeaveMap.set(l.employeeId, l);
    }
    const yesterdayLeaveMap = new Map();
    for (const l of yesterdayLeaves) {
        if (l.employeeId)
            yesterdayLeaveMap.set(l.employeeId, l);
    }
    const todayPermMap = new Map();
    for (const p of todayPermissions) {
        if (!p.employeeId)
            continue;
        const list = todayPermMap.get(p.employeeId) || [];
        list.push(p);
        todayPermMap.set(p.employeeId, list);
    }
    const yesterdayPermMap = new Map();
    for (const p of yesterdayPermissions) {
        if (!p.employeeId)
            continue;
        const list = yesterdayPermMap.get(p.employeeId) || [];
        list.push(p);
        yesterdayPermMap.set(p.employeeId, list);
    }
    let expected = 0;
    let present = 0;
    let late = 0;
    let halfDay = 0;
    let onLeave = 0;
    let outdoorDuty = 0;
    let holiday = 0;
    let weeklyOff = 0;
    let notPunchedYetToStart = 0;
    let notPunchedPastGrace = 0;
    let noShiftAssigned = 0;
    const deptMap = new Map();
    const branchMap = new Map();
    const lateList = [];
    const notPunchedList = [];
    const leaveList = [];
    const todayAllEmployees = [];
    const dataQualityWarnings = [];
    // Helper for department/branch bucket retrieval
    const getDeptBucket = (dName) => {
        const key = dName || 'Unassigned';
        if (!deptMap.has(key)) {
            deptMap.set(key, {
                department: key,
                expected: 0,
                present: 0,
                late: 0,
                notPunched: 0,
                onLeave: 0,
                weeklyOff: 0,
                holiday: 0,
            });
        }
        return deptMap.get(key);
    };
    const getBranchBucket = (bName) => {
        const key = bName || 'Head Office';
        if (!branchMap.has(key)) {
            branchMap.set(key, {
                branch: key,
                expected: 0,
                present: 0,
                late: 0,
                notPunched: 0,
                onLeave: 0,
                weeklyOff: 0,
                holiday: 0,
            });
        }
        return branchMap.get(key);
    };
    let plantStaffWeeklyOffCount = 0;
    let totalPlantStaffCount = 0;
    let totalCompanyHolidayToday = false;
    for (const emp of employees) {
        // Exclude terminated / resigned employees who are no longer employed today
        if (emp.status === 'terminated' || emp.status === 'resigned') {
            if (!isEmployedOn(emp, dateStr)) {
                continue;
            }
        }
        // Always-present leadership personnel: record as Present in todayAllEmployees, exclude from floor muster counts
        if (isAlwaysPresentEmployee(emp)) {
            const realPunch = todayPunchMap.get(emp.id) || null;
            todayAllEmployees.push({
                code: emp.employeeCode,
                name: emp.user?.name || emp.name || emp.employeeCode,
                department: emp.department || 'General',
                branch: emp.branchRel?.name || emp.branch || 'Head Office',
                shift: 'General Shift (09:30 AM - 06:30 PM)',
                shiftStart: '09:30 AM',
                shiftEnd: '06:30 PM',
                status: 'present',
                punchIn: realPunch?.punchIn && realPunch.punchIn !== '--:--' && realPunch.punchIn !== '—' ? realPunch.punchIn : '09:30 AM',
                punchOut: realPunch?.punchOut && realPunch.punchOut !== '--:--' && realPunch.punchOut !== '—' ? realPunch.punchOut : '06:30 PM',
                lateMinutes: 0,
                sourceLocation: realPunch?.location || 'Corporate HQ',
            });
            continue;
        }
        expected++;
        const deptBucket = getDeptBucket(emp.department);
        const branchBucket = getBranchBucket(emp.branchRel?.name || emp.branch);
        deptBucket.expected++;
        branchBucket.expected++;
        const isPlant = (emp.workingSite || '').toLowerCase() === 'plant' || (emp.department || '').toLowerCase() === 'production';
        if (isPlant)
            totalPlantStaffCount++;
        const shift = resolveEmployeeShift(emp.shiftRel, emp.shift);
        if (!shift.isResolved) {
            noShiftAssigned++;
        }
        const realPunch = todayPunchMap.get(emp.id) || null;
        const approvedLeave = todayLeaveMap.get(emp.id) || null;
        const matchedHoliday = holidays.find((h) => isHolidayForEmployee(h, emp)) || null;
        if (matchedHoliday && (!matchedHoliday.branchId || matchedHoliday.branchName === 'All Branches' || matchedHoliday.branchName === 'All')) {
            totalCompanyHolidayToday = true;
        }
        const isEmpWeeklyOff = isWeeklyOffForEmployee(dateStr, emp);
        if (isPlant && isEmpWeeklyOff) {
            plantStaffWeeklyOffCount++;
        }
        const hasRealPunchIn = Boolean(realPunch &&
            realPunch.punchIn &&
            typeof realPunch.punchIn === 'string' &&
            realPunch.punchIn.trim() !== '' &&
            realPunch.punchIn.trim() !== '--:--');
        const empName = emp.user?.name || emp.name || emp.employeeCode;
        const empDept = emp.department || 'General';
        const empBranch = emp.branchRel?.name || emp.branch || 'Head Office';
        const empShiftName = shift.name;
        // Check status in order of standard HR precedence:
        // 1. Real punch present
        if (hasRealPunchIn) {
            const punchInMinutes = parseTimeToMinutes(realPunch.punchIn);
            const shiftStartGrace = shift.inMinutes + LATE_GRACE_MINUTES;
            const isLateRaw = punchInMinutes !== null && punchInMinutes > shiftStartGrace;
            const lateMins = punchInMinutes !== null && isLateRaw ? Math.max(0, punchInMinutes - shift.inMinutes) : 0;
            const hasRealPunchOut = Boolean(realPunch.punchOut &&
                typeof realPunch.punchOut === 'string' &&
                realPunch.punchOut.trim() !== '' &&
                realPunch.punchOut.trim() !== '--:--');
            let status = 'present';
            if (realPunch.isManualOverride || isOutdoorDutyRow(realPunch)) {
                if (realPunch.status === 'half_day') {
                    status = 'half_day';
                    halfDay++;
                }
                else if (realPunch.status === 'late') {
                    status = 'late';
                    late++;
                    deptBucket.late++;
                    branchBucket.late++;
                    lateList.push({
                        code: emp.employeeCode,
                        name: empName,
                        department: empDept,
                        branch: empBranch,
                        shift: empShiftName,
                        shiftStart: shift.inTime,
                        shiftEnd: shift.outTime,
                        status: 'late',
                        punchIn: realPunch.punchIn,
                        punchOut: hasRealPunchOut ? realPunch.punchOut : '--:--',
                        lateMinutes: lateMins,
                        sourceLocation: realPunch.location || 'Punch Log',
                    });
                }
                else {
                    present++;
                }
            }
            else {
                const evalRes = evaluatePunchStatus({
                    punchIn: realPunch.punchIn,
                    punchOut: hasRealPunchOut ? realPunch.punchOut : null,
                    shift,
                    approvedPermissions: todayPermMap.get(emp.id) || [],
                    totalProductiveMinutes: extractTotalProductiveMinutesFromRow(realPunch),
                });
                status = evalRes.status;
                if (status === 'half_day') {
                    halfDay++;
                    if (evalRes.isLateIn) {
                        deptBucket.late++;
                        branchBucket.late++;
                        lateList.push({
                            code: emp.employeeCode,
                            name: empName,
                            department: empDept,
                            branch: empBranch,
                            shift: empShiftName,
                            shiftStart: shift.inTime,
                            shiftEnd: shift.outTime,
                            status: 'half_day',
                            punchIn: realPunch.punchIn,
                            punchOut: hasRealPunchOut ? realPunch.punchOut : '--:--',
                            lateMinutes: lateMins,
                            sourceLocation: realPunch.location || 'Punch Log',
                        });
                    }
                }
                else {
                    present++;
                }
            }
            deptBucket.present++;
            branchBucket.present++;
            todayAllEmployees.push({
                code: emp.employeeCode,
                name: empName,
                department: empDept,
                branch: empBranch,
                shift: empShiftName,
                shiftStart: shift.inTime,
                shiftEnd: shift.outTime,
                status,
                punchIn: realPunch.punchIn,
                punchOut: hasRealPunchOut ? realPunch.punchOut : '--:--',
                lateMinutes: lateMins,
                sourceLocation: realPunch.location || 'Punch Log',
            });
            continue;
        }
        // 2. Approved Leave / Outdoor Duty
        if (approvedLeave) {
            const isOD = (approvedLeave.type || '').toLowerCase().includes('outdoor') ||
                (approvedLeave.type || '').toUpperCase() === 'OD' ||
                (approvedLeave.reason || '').toLowerCase().includes('outdoor duty');
            const status = isOD ? 'outdoor_duty' : 'on_leave';
            if (isOD) {
                outdoorDuty++;
            }
            else {
                onLeave++;
                deptBucket.onLeave++;
                branchBucket.onLeave++;
            }
            const detail = {
                code: emp.employeeCode,
                name: empName,
                department: empDept,
                branch: empBranch,
                shift: empShiftName,
                shiftStart: shift.inTime,
                shiftEnd: shift.outTime,
                status,
                punchIn: '--:--',
                punchOut: '--:--',
                lateMinutes: 0,
                sourceLocation: isOD ? 'Outdoor Duty' : 'Approved Leave',
                leaveType: approvedLeave.type || (isOD ? 'Outdoor Duty' : 'Leave'),
                leaveReason: approvedLeave.reason || 'Approved',
            };
            leaveList.push(detail);
            todayAllEmployees.push(detail);
            continue;
        }
        // 3. Holiday
        if (matchedHoliday) {
            holiday++;
            deptBucket.holiday++;
            branchBucket.holiday++;
            todayAllEmployees.push({
                code: emp.employeeCode,
                name: empName,
                department: empDept,
                branch: empBranch,
                shift: empShiftName,
                shiftStart: shift.inTime,
                shiftEnd: shift.outTime,
                status: 'holiday',
                punchIn: '--:--',
                punchOut: '--:--',
                lateMinutes: 0,
                sourceLocation: `Holiday: ${matchedHoliday.name || 'Company Holiday'}`,
            });
            continue;
        }
        // 4. Weekly Off
        if (isEmpWeeklyOff) {
            weeklyOff++;
            deptBucket.weeklyOff++;
            branchBucket.weeklyOff++;
            const offDayName = getEmployeeWeeklyOffDay(emp);
            todayAllEmployees.push({
                code: emp.employeeCode,
                name: empName,
                department: empDept,
                branch: empBranch,
                shift: empShiftName,
                shiftStart: shift.inTime,
                shiftEnd: shift.outTime,
                status: 'weekly_off',
                punchIn: '--:--',
                punchOut: '--:--',
                lateMinutes: 0,
                sourceLocation: `Weekly Off (${offDayName})`,
            });
            continue;
        }
        // 5. Not Punched Yet (Unpunched Working Day)
        const shiftStartGrace = shift.inMinutes + LATE_GRACE_MINUTES;
        const isPastGrace = currentMinutes > shiftStartGrace;
        if (isPastGrace) {
            notPunchedPastGrace++;
        }
        else {
            notPunchedYetToStart++;
        }
        deptBucket.notPunched++;
        branchBucket.notPunched++;
        const notPunchedDetail = {
            code: emp.employeeCode,
            name: empName,
            department: empDept,
            branch: empBranch,
            shift: empShiftName,
            shiftStart: shift.inTime,
            shiftEnd: shift.outTime,
            status: 'not_punched',
            punchIn: '--:--',
            punchOut: '--:--',
            lateMinutes: 0,
            sourceLocation: isPastGrace ? 'Unpunched (Past Shift Start)' : 'Unpunched (Shift Not Started)',
            notPunchedReason: isPastGrace ? 'past_grace' : 'yet_to_start',
        };
        notPunchedList.push(notPunchedDetail);
        todayAllEmployees.push(notPunchedDetail);
    }
    // --- Previous Day (Yesterday) Calculation ---
    let yesterdayExpected = 0;
    let yesterdayPresent = 0;
    let yesterdayLate = 0;
    let yesterdayHalfDay = 0;
    let yesterdayOnLeave = 0;
    let yesterdayOutdoorDuty = 0;
    let yesterdayHoliday = 0;
    let yesterdayWeeklyOff = 0;
    let yesterdayAbsent = 0;
    let yesterdayMissedPunchOut = 0;
    let yesterdayWorkedOnOffDay = 0;
    const yesterdayAbsentList = [];
    const yesterdayMissedPunchOutList = [];
    const yesterdayHalfDayList = [];
    for (const emp of employees) {
        if (emp.status === 'terminated' || emp.status === 'resigned') {
            if (!isEmployedOn(emp, yesterdayDateStr)) {
                continue;
            }
        }
        if (isAlwaysPresentEmployee(emp)) {
            continue;
        }
        yesterdayExpected++;
        const shift = resolveEmployeeShift(emp.shiftRel, emp.shift);
        const yPunch = yesterdayPunchMap.get(emp.id) || null;
        const yLeave = yesterdayLeaveMap.get(emp.id) || null;
        const yHoliday = holidays.find((h) => isHolidayForEmployee(h, emp)) || null;
        const yWeeklyOff = isWeeklyOffForEmployee(yesterdayDateStr, emp);
        const empName = emp.user?.name || emp.name || emp.employeeCode;
        const empDept = emp.department || 'General';
        const empBranch = emp.branchRel?.name || emp.branch || 'Head Office';
        const hasPunchIn = Boolean(yPunch &&
            yPunch.punchIn &&
            typeof yPunch.punchIn === 'string' &&
            yPunch.punchIn.trim() !== '' &&
            yPunch.punchIn.trim() !== '--:--');
        const hasPunchOut = Boolean(yPunch &&
            yPunch.punchOut &&
            typeof yPunch.punchOut === 'string' &&
            yPunch.punchOut.trim() !== '' &&
            yPunch.punchOut.trim() !== '--:--');
        if (hasPunchIn) {
            if (yWeeklyOff || yHoliday) {
                yesterdayWorkedOnOffDay++;
            }
            let evalStatus;
            if (yPunch.isManualOverride || isOutdoorDutyRow(yPunch)) {
                evalStatus = yPunch.status || 'present';
            }
            else {
                evalStatus = evaluatePunchStatus({
                    punchIn: yPunch.punchIn,
                    punchOut: hasPunchOut ? yPunch.punchOut : null,
                    shift,
                    approvedPermissions: yesterdayPermMap.get(emp.id) || [],
                    totalProductiveMinutes: extractTotalProductiveMinutesFromRow(yPunch),
                }).status;
            }
            if (evalStatus === 'half_day') {
                yesterdayHalfDay++;
                yesterdayHalfDayList.push({
                    code: emp.employeeCode,
                    name: empName,
                    department: empDept,
                    branch: empBranch,
                    shift: shift.name,
                    shiftStart: shift.inTime,
                    shiftEnd: shift.outTime,
                    status: 'half_day',
                    punchIn: yPunch.punchIn,
                    punchOut: hasPunchOut ? yPunch.punchOut : '--:--',
                    lateMinutes: 0,
                    sourceLocation: yPunch.location || 'Office',
                });
            }
            else if (evalStatus === 'late') {
                yesterdayLate++;
            }
            else {
                yesterdayPresent++;
            }
            // Check missed punch-out
            if (!hasPunchOut || yPunch.missedPunchOut) {
                yesterdayMissedPunchOut++;
                yesterdayMissedPunchOutList.push({
                    code: emp.employeeCode,
                    name: empName,
                    department: empDept,
                    branch: empBranch,
                    shift: shift.name,
                    shiftStart: shift.inTime,
                    shiftEnd: shift.outTime,
                    status: 'missed_punch_out',
                    punchIn: yPunch.punchIn,
                    punchOut: '--:--',
                    lateMinutes: 0,
                    sourceLocation: yPunch.location || 'Office',
                });
            }
            continue;
        }
        if (yLeave) {
            const isOD = (yLeave.type || '').toLowerCase().includes('outdoor') ||
                (yLeave.type || '').toUpperCase() === 'OD' ||
                (yLeave.reason || '').toLowerCase().includes('outdoor duty');
            if (isOD) {
                yesterdayOutdoorDuty++;
            }
            else {
                yesterdayOnLeave++;
            }
            continue;
        }
        if (yHoliday) {
            yesterdayHoliday++;
            continue;
        }
        if (yWeeklyOff) {
            yesterdayWeeklyOff++;
            continue;
        }
        // Unpunched yesterday = Absent
        yesterdayAbsent++;
        yesterdayAbsentList.push({
            code: emp.employeeCode,
            name: empName,
            department: empDept,
            branch: empBranch,
            shift: shift.name,
            shiftStart: shift.inTime,
            shiftEnd: shift.outTime,
            status: 'absent',
            punchIn: '--:--',
            punchOut: '--:--',
            lateMinutes: 0,
            sourceLocation: 'Absent (No Punch)',
        });
    }
    // Banners & Data Quality Warnings
    let todayBanner = null;
    if (totalCompanyHolidayToday) {
        todayBanner = `Public / Company Holiday Today (${dayOfWeek})`;
    }
    else if (totalPlantStaffCount > 0 && plantStaffWeeklyOffCount >= totalPlantStaffCount * 0.8) {
        todayBanner = `Weekly Off Today: Plant Staff (${dayOfWeek})`;
    }
    else if (weeklyOff >= expected * 0.7) {
        todayBanner = `Weekly Off Today (${dayOfWeek})`;
    }
    if (noShiftAssigned > 0) {
        dataQualityWarnings.push(`Shift configuration unassigned or non-standard for ${noShiftAssigned} employee(s). Default general shift (09:30 AM - 06:30 PM) applied.`);
    }
    const isWorkingDayToday = !totalCompanyHolidayToday && weeklyOff < expected * 0.5;
    const totalPunchesRecordedToday = present + late + halfDay;
    // Protect against silent machine/network outages:
    // If current IST time is past 10:30 AM on a working day and 0 punches exist:
    if (isWorkingDayToday && currentMinutes >= 10 * 60 + 30 && totalPunchesRecordedToday === 0 && expected > 0) {
        dataQualityWarnings.push('⚠️ Alert: No punches recorded today as of 10:30 AM. Please verify biometric terminal, face kiosk, or mobile network connectivity.');
    }
    // Sort lists for presentation
    lateList.sort((a, b) => b.lateMinutes - a.lateMinutes);
    notPunchedList.sort((a, b) => (a.notPunchedReason === 'past_grace' ? -1 : 1));
    todayAllEmployees.sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
    const byDepartment = Array.from(deptMap.values()).sort((a, b) => b.expected - a.expected);
    const byBranch = Array.from(branchMap.values()).sort((a, b) => b.expected - a.expected);
    const isHolidayToday = Boolean(holiday > 0 && holiday === expected);
    const matchedAllHoliday = holidays.find((h) => {
        if (!h)
            return false;
        const b = h.branchId || h.branch;
        const isAll = !b || b === 'All Branches' || b === 'All';
        const hDateStr = h.date instanceof Date ? h.date.toISOString().split('T')[0] : String(h.date || '').split('T')[0];
        return isAll && hDateStr === dateStr;
    });
    const holidayName = matchedAllHoliday?.name || (holiday > 0 ? 'Holiday' : null);
    const todaySummary = {
        expected,
        present,
        late,
        halfDay,
        onLeave,
        outdoorDuty,
        holiday,
        weeklyOff,
        notPunched: notPunchedYetToStart + notPunchedPastGrace,
        notPunchedYetToStart,
        notPunchedPastGrace,
        totalEmployees: expected,
    };
    return {
        companyId,
        companyName: companyName || 'CMK Enterprise',
        dateStr,
        dayOfWeek,
        asOfTime,
        generatedAt: new Date().toISOString(),
        isWorkingDayToday,
        todayBanner,
        expected,
        present,
        late,
        halfDay,
        onLeave,
        outdoorDuty,
        holiday,
        weeklyOff,
        notPunchedYetToStart,
        notPunchedPastGrace,
        noShiftAssigned,
        dataQualityWarnings,
        isHolidayToday,
        holidayName,
        todaySummary,
        byDepartment,
        byBranch,
        lateList,
        notPunchedList,
        leaveList,
        todayAllEmployees,
        yesterdayDateStr,
        yesterdayDayOfWeek,
        yesterdayExpected,
        yesterdayPresent,
        yesterdayLate,
        yesterdayHalfDay,
        yesterdayOnLeave,
        yesterdayOutdoorDuty,
        yesterdayHoliday,
        yesterdayWeeklyOff,
        yesterdayAbsent,
        yesterdayMissedPunchOut,
        yesterdayWorkedOnOffDay,
        yesterdayAbsentList,
        yesterdayMissedPunchOutList,
        yesterdayHalfDayList,
    };
}
/**
 * Loads read-only data from the database scoped by companyId
 * and produces the unified snapshot object.
 * DOES NOT write, update, or fabricate any attendance row.
 */
export async function getDailyAttendanceSnapshot(param, options) {
    const companyId = typeof param === 'string' ? param : param.companyId;
    const rawNow = typeof param === 'string' ? options?.now : param.dateStr || param.now;
    const clock = rawNow
        ? rawNow instanceof Date
            ? rawNow
            : new Date(rawNow)
        : new Date();
    const todayISTStr = getISTDateString(clock);
    const [y, m, d] = todayISTStr.split('-').map(Number);
    const yesterdayObj = new Date(Date.UTC(y, m - 1, d - 1));
    const yesterdayISTStr = yesterdayObj.toISOString().split('T')[0];
    const todayDateObj = new Date(Date.UTC(y, m - 1, d));
    const [company, employees, todayPunches, yesterdayPunches, todayLeaves, yesterdayLeaves, holidays, todayPermissions, yesterdayPermissions,] = await Promise.all([
        prisma.company.findUnique({
            where: { id: companyId },
            select: { id: true, name: true },
        }),
        prisma.employee.findMany({
            where: {
                companyId,
                status: { in: ['active', 'probation', 'on_leave', 'resigned', 'terminated'] },
            },
            select: {
                id: true,
                employeeCode: true,
                alwaysPresent: true,
                department: true,
                designation: true,
                branch: true,
                branchId: true,
                workingSite: true,
                weeklyOff: true,
                shift: true,
                status: true,
                updatedAt: true,
                user: { select: { name: true } },
                shiftRel: { select: { inTime: true, outTime: true, name: true } },
                branchRel: { select: { id: true, name: true, weeklyOff: true } },
                lifecycleEvents: {
                    select: { eventType: true, effectiveDate: true, createdAt: true, newValue: true },
                },
            },
            orderBy: { employeeCode: 'asc' },
        }),
        // Strictly read-only queries for punches
        prisma.attendance.findMany({
            where: {
                companyId,
                date: todayDateObj,
            },
        }),
        prisma.attendance.findMany({
            where: {
                companyId,
                date: yesterdayObj,
            },
        }),
        // Approved leaves covering today
        prisma.leaveRequest.findMany({
            where: {
                companyId,
                status: 'approved',
                startDate: { lte: todayDateObj },
                endDate: { gte: todayDateObj },
            },
            select: { id: true, employeeId: true, type: true, reason: true },
        }),
        // Approved leaves covering yesterday
        prisma.leaveRequest.findMany({
            where: {
                companyId,
                status: 'approved',
                startDate: { lte: yesterdayObj },
                endDate: { gte: yesterdayObj },
            },
            select: { id: true, employeeId: true, type: true, reason: true },
        }),
        // Holidays
        prisma.holiday.findMany({
            where: {
                companyId,
                status: 'active',
                date: { in: [todayDateObj, yesterdayObj] },
            },
        }),
        // Approved 1-hr permissions for today & yesterday
        prisma.attendancePermission.findMany({
            where: {
                companyId,
                status: 'approved',
                date: todayDateObj,
            },
            select: { employeeId: true, type: true, durationMinutes: true, status: true },
        }),
        prisma.attendancePermission.findMany({
            where: {
                companyId,
                status: 'approved',
                date: yesterdayObj,
            },
            select: { employeeId: true, type: true, durationMinutes: true, status: true },
        }),
    ]);
    return buildAttendanceSnapshotData({
        companyId,
        companyName: company?.name || 'CMK Enterprise',
        clock,
        employees,
        todayPunches,
        yesterdayPunches,
        todayLeaves,
        yesterdayLeaves,
        holidays,
        todayPermissions,
        yesterdayPermissions,
    });
}
/**
 * Builds the comprehensive 7-sheet Excel workbook using the `xlsx` library.
 * Freeze headers, format column widths, dates and times appropriately.
 */
export function generateAttendanceExcelWorkbook(data) {
    const wb = xlsx.utils.book_new();
    // Sheet 1: Summary
    const summaryRows = [
        ['CMK HRMS - Daily Attendance Report'],
        ['Company:', data.companyName],
        ['Report Date:', `${data.dateStr} (${data.dayOfWeek})`],
        ['As of Time:', `${data.asOfTime} IST`],
        ['Generated At:', data.generatedAt],
        ...(data.todayBanner ? [['Notice:', data.todayBanner]] : []),
        [],
        ['TODAY EXECUTIVE SUMMARY', 'COUNT'],
        ['Expected Employees', data.expected],
        ['Present', data.present],
        ['Late Arrivals', data.late],
        ['Half Day', data.halfDay],
        ['Not Punched (Past Shift Start)', data.notPunchedPastGrace],
        ['Not Punched (Shift Not Started)', data.notPunchedYetToStart],
        ['On Approved Leave', data.onLeave],
        ['Outdoor Duty (OD)', data.outdoorDuty],
        ['Company Holiday', data.holiday],
        ['Weekly Off', data.weeklyOff],
        [],
        ['DEPARTMENT BREAKDOWN'],
        ['Department', 'Expected', 'Present', 'Late', 'Not Punched', 'On Leave', 'Weekly Off', 'Holiday'],
        ...data.byDepartment.map((d) => [
            d.department,
            d.expected,
            d.present,
            d.late,
            d.notPunched,
            d.onLeave,
            d.weeklyOff,
            d.holiday,
        ]),
        [],
        ['BRANCH / SITE BREAKDOWN'],
        ['Branch', 'Expected', 'Present', 'Late', 'Not Punched', 'On Leave', 'Weekly Off', 'Holiday'],
        ...data.byBranch.map((b) => [
            b.branch,
            b.expected,
            b.present,
            b.late,
            b.notPunched,
            b.onLeave,
            b.weeklyOff,
            b.holiday,
        ]),
        [],
        ['PREVIOUS DAY SUMMARY', `${data.yesterdayDateStr} (${data.yesterdayDayOfWeek})`],
        ['Expected', data.yesterdayExpected],
        ['Present', data.yesterdayPresent],
        ['Late Arrivals', data.yesterdayLate],
        ['Half Day', data.yesterdayHalfDay],
        ['Absent (Full Day)', data.yesterdayAbsent],
        ['Missed Punch-Outs', data.yesterdayMissedPunchOut],
        ['On Leave & OD', data.yesterdayOnLeave + data.yesterdayOutdoorDuty],
        ['Weekly Off / Holiday', data.yesterdayWeeklyOff + data.yesterdayHoliday],
        ['Worked on Off Day', data.yesterdayWorkedOnOffDay],
    ];
    const wsSummary = xlsx.utils.aoa_to_sheet(summaryRows);
    wsSummary['!cols'] = [{ wch: 35 }, { wch: 15 }, { wch: 12 }, { wch: 12 }, { wch: 15 }, { wch: 12 }, { wch: 12 }, { wch: 12 }];
    xlsx.utils.book_append_sheet(wb, wsSummary, 'Summary');
    // Sheet 2: Today - All employees
    const allHeaders = ['Emp Code', 'Name', 'Department', 'Branch', 'Shift', 'Shift Start', 'Status', 'Punch In', 'Punch Out', 'Late (Min)', 'Source / Location'];
    const allRows = data.todayAllEmployees.map((e) => [
        e.code,
        e.name,
        e.department,
        e.branch,
        e.shift,
        e.shiftStart,
        e.status.toUpperCase(),
        e.punchIn,
        e.punchOut,
        e.lateMinutes > 0 ? e.lateMinutes : '-',
        e.sourceLocation,
    ]);
    const wsAll = xlsx.utils.aoa_to_sheet([allHeaders, ...allRows]);
    wsAll['!cols'] = [{ wch: 12 }, { wch: 24 }, { wch: 20 }, { wch: 18 }, { wch: 25 }, { wch: 12 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 28 }];
    xlsx.utils.book_append_sheet(wb, wsAll, 'Today - All employees');
    // Sheet 3: Not punched
    const notPunchedHeaders = ['Emp Code', 'Name', 'Department', 'Branch', 'Shift', 'Shift Start', 'Classification'];
    const notPunchedRows = data.notPunchedList.map((e) => [
        e.code,
        e.name,
        e.department,
        e.branch,
        e.shift,
        e.shiftStart,
        e.notPunchedReason === 'past_grace' ? 'Past Shift Start + Grace' : 'Shift Not Started Yet',
    ]);
    const wsNotPunched = xlsx.utils.aoa_to_sheet([notPunchedHeaders, ...notPunchedRows]);
    wsNotPunched['!cols'] = [{ wch: 12 }, { wch: 24 }, { wch: 20 }, { wch: 18 }, { wch: 25 }, { wch: 14 }, { wch: 26 }];
    xlsx.utils.book_append_sheet(wb, wsNotPunched, 'Not punched');
    // Sheet 4: Late
    const lateHeaders = ['Emp Code', 'Name', 'Department', 'Branch', 'Shift', 'Shift Start', 'Punch In Time', 'Minutes Late', 'Location'];
    const lateRows = data.lateList.map((e) => [
        e.code,
        e.name,
        e.department,
        e.branch,
        e.shift,
        e.shiftStart,
        e.punchIn,
        e.lateMinutes,
        e.sourceLocation,
    ]);
    const wsLate = xlsx.utils.aoa_to_sheet([lateHeaders, ...lateRows]);
    wsLate['!cols'] = [{ wch: 12 }, { wch: 24 }, { wch: 20 }, { wch: 18 }, { wch: 25 }, { wch: 12 }, { wch: 14 }, { wch: 14 }, { wch: 25 }];
    xlsx.utils.book_append_sheet(wb, wsLate, 'Late');
    // Sheet 5: On leave & OD
    const leaveHeaders = ['Emp Code', 'Name', 'Department', 'Branch', 'Type', 'Reason', 'Status'];
    const leaveRows = data.leaveList.map((e) => [
        e.code,
        e.name,
        e.department,
        e.branch,
        e.leaveType || e.status,
        e.leaveReason || '-',
        e.status.toUpperCase(),
    ]);
    const wsLeave = xlsx.utils.aoa_to_sheet([leaveHeaders, ...leaveRows]);
    wsLeave['!cols'] = [{ wch: 12 }, { wch: 24 }, { wch: 20 }, { wch: 18 }, { wch: 22 }, { wch: 30 }, { wch: 14 }];
    xlsx.utils.book_append_sheet(wb, wsLeave, 'On leave & OD');
    // Sheet 6: Previous day - Summary
    const prevSummaryRows = [
        [`Final Summary for ${data.yesterdayDateStr} (${data.yesterdayDayOfWeek})`],
        [],
        ['Metric', 'Count'],
        ['Total Expected', data.yesterdayExpected],
        ['Present', data.yesterdayPresent],
        ['Late Arrivals', data.yesterdayLate],
        ['Half Day', data.yesterdayHalfDay],
        ['Full Day Absent', data.yesterdayAbsent],
        ['Missed Punch-Outs', data.yesterdayMissedPunchOut],
        ['On Leave', data.yesterdayOnLeave],
        ['Outdoor Duty', data.yesterdayOutdoorDuty],
        ['Weekly Off', data.yesterdayWeeklyOff],
        ['Holiday', data.yesterdayHoliday],
        ['Worked on Off Day', data.yesterdayWorkedOnOffDay],
    ];
    const wsPrevSummary = xlsx.utils.aoa_to_sheet(prevSummaryRows);
    wsPrevSummary['!cols'] = [{ wch: 30 }, { wch: 15 }];
    xlsx.utils.book_append_sheet(wb, wsPrevSummary, 'Previous day - Summary');
    // Sheet 7: Previous day - Absent & missed
    const prevDetailHeaders = ['Emp Code', 'Name', 'Department', 'Branch', 'Shift', 'Category', 'Punch In'];
    const prevDetailRows = [
        ...data.yesterdayAbsentList.map((e) => [
            e.code,
            e.name,
            e.department,
            e.branch,
            e.shift,
            'Full Day Absent',
            '--:--',
        ]),
        ...data.yesterdayMissedPunchOutList.map((e) => [
            e.code,
            e.name,
            e.department,
            e.branch,
            e.shift,
            'Missed Punch-Out',
            e.punchIn,
        ]),
        ...data.yesterdayHalfDayList.map((e) => [
            e.code,
            e.name,
            e.department,
            e.branch,
            e.shift,
            'Half Day',
            e.punchIn,
        ]),
    ];
    const wsPrevDetails = xlsx.utils.aoa_to_sheet([prevDetailHeaders, ...prevDetailRows]);
    wsPrevDetails['!cols'] = [{ wch: 12 }, { wch: 24 }, { wch: 20 }, { wch: 18 }, { wch: 25 }, { wch: 20 }, { wch: 14 }];
    xlsx.utils.book_append_sheet(wb, wsPrevDetails, 'Previous day - Absent & missed');
    return xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
}
/**
 * Builds HTML and plain text email content with inline CSS.
 * Compatible across Outlook, Gmail, and mobile mail clients.
 */
export function buildAttendanceEmailContent(data) {
    const subject = `Daily Attendance Report - ${data.dateStr} (as of ${data.asOfTime})`;
    const dashboardUrl = env.APP_URL ? `${env.APP_URL.replace(/\/$/, '')}/attendance` : 'https://cmkhr.com/attendance';
    // Cap lists at 25 in HTML body
    const MAX_LIST_ROWS = 25;
    const latePreview = data.lateList.slice(0, MAX_LIST_ROWS);
    const notPunchedPreview = data.notPunchedList.slice(0, MAX_LIST_ROWS);
    const leavePreview = data.leaveList.slice(0, MAX_LIST_ROWS);
    const yAbsentPreview = data.yesterdayAbsentList.slice(0, MAX_LIST_ROWS);
    const yMissedPreview = data.yesterdayMissedPunchOutList.slice(0, MAX_LIST_ROWS);
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f4f6f8; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f4f6f8; padding: 24px 12px;">
    <tr>
      <td align="center">
        <!-- Main Card Container -->
        <table role="presentation" width="100%" style="max-width: 680px; background-color: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
          
          <!-- Header Bar -->
          <tr>
            <td style="background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%); padding: 24px; text-align: left;">
              <table width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <h1 style="margin: 0; font-size: 20px; font-weight: 700; color: #ffffff; letter-spacing: -0.02em;">${data.companyName}</h1>
                    <p style="margin: 4px 0 0 0; font-size: 13px; color: #93c5fd; font-weight: 500;">
                      Daily Attendance Report &bull; ${data.dateStr} (${data.dayOfWeek}) &bull; as of ${data.asOfTime} IST
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          ${data.todayBanner ? `
          <!-- Alert Banner -->
          <tr>
            <td style="padding: 12px 24px 0 24px;">
              <div style="background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 10px 14px; border-radius: 4px; font-size: 13px; color: #92400e; font-weight: 600;">
                ℹ️ ${data.todayBanner}
              </div>
            </td>
          </tr>` : ''}

          ${data.dataQualityWarnings.length > 0 ? `
          <!-- Data Quality Warnings -->
          <tr>
            <td style="padding: 12px 24px 0 24px;">
              <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; padding: 10px 14px; border-radius: 4px; font-size: 12px; color: #991b1b; line-height: 1.4;">
                ${data.dataQualityWarnings.map((w) => `<div>${w}</div>`).join('')}
              </div>
            </td>
          </tr>` : ''}

          <!-- Today Summary Stats Grid -->
          <tr>
            <td style="padding: 24px;">
              <h2 style="margin: 0 0 12px 0; font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #475569;">
                Today's Workforce Snapshot (as of ${data.asOfTime})
              </h2>
              <table width="100%" cellspacing="0" cellpadding="0" style="margin-bottom: 16px;">
                <tr>
                  <td width="25%" style="padding: 4px;">
                    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; text-align: center;">
                      <div style="font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 600;">Expected</div>
                      <div style="font-size: 22px; font-weight: 700; color: #0f172a; margin-top: 4px;">${data.expected}</div>
                    </div>
                  </td>
                  <td width="25%" style="padding: 4px;">
                    <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 12px; text-align: center;">
                      <div style="font-size: 11px; text-transform: uppercase; color: #166534; font-weight: 600;">Present</div>
                      <div style="font-size: 22px; font-weight: 700; color: #15803d; margin-top: 4px;">${data.present}</div>
                    </div>
                  </td>
                  <td width="25%" style="padding: 4px;">
                    <div style="background-color: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; padding: 12px; text-align: center;">
                      <div style="font-size: 11px; text-transform: uppercase; color: #92400e; font-weight: 600;">Late Arrivals</div>
                      <div style="font-size: 22px; font-weight: 700; color: #b45309; margin-top: 4px;">${data.late}</div>
                    </div>
                  </td>
                  <td width="25%" style="padding: 4px;">
                    <div style="background-color: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 12px; text-align: center;">
                      <div style="font-size: 11px; text-transform: uppercase; color: #991b1b; font-weight: 600;">Not Punched</div>
                      <div style="font-size: 22px; font-weight: 700; color: #dc2626; margin-top: 4px;">${data.notPunchedPastGrace + data.notPunchedYetToStart}</div>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td width="25%" style="padding: 4px;">
                    <div style="background-color: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 12px; text-align: center;">
                      <div style="font-size: 11px; text-transform: uppercase; color: #1e40af; font-weight: 600;">Leave & OD</div>
                      <div style="font-size: 20px; font-weight: 700; color: #1d4ed8; margin-top: 4px;">${data.onLeave + data.outdoorDuty}</div>
                    </div>
                  </td>
                  <td width="25%" style="padding: 4px;">
                    <div style="background-color: #faf5ff; border: 1px solid #e9d5ff; border-radius: 8px; padding: 12px; text-align: center;">
                      <div style="font-size: 11px; text-transform: uppercase; color: #6b21a8; font-weight: 600;">Half Day</div>
                      <div style="font-size: 20px; font-weight: 700; color: #7e22ce; margin-top: 4px;">${data.halfDay}</div>
                    </div>
                  </td>
                  <td width="25%" style="padding: 4px;">
                    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; text-align: center;">
                      <div style="font-size: 11px; text-transform: uppercase; color: #475569; font-weight: 600;">Weekly Off</div>
                      <div style="font-size: 20px; font-weight: 700; color: #334155; margin-top: 4px;">${data.weeklyOff}</div>
                    </div>
                  </td>
                  <td width="25%" style="padding: 4px;">
                    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; text-align: center;">
                      <div style="font-size: 11px; text-transform: uppercase; color: #475569; font-weight: 600;">Holiday</div>
                      <div style="font-size: 20px; font-weight: 700; color: #334155; margin-top: 4px;">${data.holiday}</div>
                    </div>
                  </td>
                </tr>
              </table>

              <!-- Department Breakdown Table -->
              <h3 style="margin: 20px 0 8px 0; font-size: 13px; font-weight: 700; color: #334155;">Department Attendance Summary</h3>
              <table width="100%" cellspacing="0" cellpadding="6" style="border-collapse: collapse; font-size: 12px; border: 1px solid #e2e8f0;">
                <thead>
                  <tr style="background-color: #f1f5f9; color: #475569; text-align: left; font-weight: 600;">
                    <th style="border: 1px solid #e2e8f0; padding: 6px 10px;">Department</th>
                    <th style="border: 1px solid #e2e8f0; padding: 6px 10px; text-align: center;">Expected</th>
                    <th style="border: 1px solid #e2e8f0; padding: 6px 10px; text-align: center;">Present</th>
                    <th style="border: 1px solid #e2e8f0; padding: 6px 10px; text-align: center;">Late</th>
                    <th style="border: 1px solid #e2e8f0; padding: 6px 10px; text-align: center;">Not Punched</th>
                    <th style="border: 1px solid #e2e8f0; padding: 6px 10px; text-align: center;">On Leave</th>
                  </tr>
                </thead>
                <tbody>
                  ${data.byDepartment.map((d) => `
                  <tr>
                    <td style="border: 1px solid #e2e8f0; padding: 6px 10px; font-weight: 500;">${d.department}</td>
                    <td style="border: 1px solid #e2e8f0; padding: 6px 10px; text-align: center;">${d.expected}</td>
                    <td style="border: 1px solid #e2e8f0; padding: 6px 10px; text-align: center; color: #16a34a; font-weight: 600;">${d.present}</td>
                    <td style="border: 1px solid #e2e8f0; padding: 6px 10px; text-align: center; color: #d97706;">${d.late}</td>
                    <td style="border: 1px solid #e2e8f0; padding: 6px 10px; text-align: center; color: #dc2626;">${d.notPunched}</td>
                    <td style="border: 1px solid #e2e8f0; padding: 6px 10px; text-align: center; color: #2563eb;">${d.onLeave}</td>
                  </tr>`).join('')}
                </tbody>
              </table>

              ${data.lateList.length > 0 ? `
              <!-- Late Arrivals Preview Table -->
              <h3 style="margin: 24px 0 8px 0; font-size: 13px; font-weight: 700; color: #92400e;">
                Late Arrivals Today (${data.lateList.length})
              </h3>
              <table width="100%" cellspacing="0" cellpadding="6" style="border-collapse: collapse; font-size: 12px; border: 1px solid #fde68a;">
                <thead>
                  <tr style="background-color: #fef3c7; color: #92400e; text-align: left; font-weight: 600;">
                    <th style="border: 1px solid #fde68a; padding: 6px 10px;">Emp Code</th>
                    <th style="border: 1px solid #fde68a; padding: 6px 10px;">Name</th>
                    <th style="border: 1px solid #fde68a; padding: 6px 10px;">Department</th>
                    <th style="border: 1px solid #fde68a; padding: 6px 10px;">Shift</th>
                    <th style="border: 1px solid #fde68a; padding: 6px 10px; text-align: center;">In Time</th>
                    <th style="border: 1px solid #fde68a; padding: 6px 10px; text-align: center;">Late By</th>
                  </tr>
                </thead>
                <tbody>
                  ${latePreview.map((e) => `
                  <tr>
                    <td style="border: 1px solid #fde68a; padding: 6px 10px; font-family: monospace;">${e.code}</td>
                    <td style="border: 1px solid #fde68a; padding: 6px 10px; font-weight: 500;">${e.name}</td>
                    <td style="border: 1px solid #fde68a; padding: 6px 10px;">${e.department}</td>
                    <td style="border: 1px solid #fde68a; padding: 6px 10px;">${e.shift}</td>
                    <td style="border: 1px solid #fde68a; padding: 6px 10px; text-align: center; font-weight: 600;">${e.punchIn}</td>
                    <td style="border: 1px solid #fde68a; padding: 6px 10px; text-align: center; color: #b45309; font-weight: 700;">${e.lateMinutes}m</td>
                  </tr>`).join('')}
                </tbody>
              </table>
              ${data.lateList.length > MAX_LIST_ROWS ? `<p style="margin: 6px 0 0 0; font-size: 11px; color: #64748b; font-style: italic;">Showing first 25 of ${data.lateList.length} late employees. See attached Excel for complete roster.</p>` : ''}
              ` : ''}

              ${data.notPunchedList.length > 0 ? `
              <!-- Not Punched Preview Table -->
              <h3 style="margin: 24px 0 8px 0; font-size: 13px; font-weight: 700; color: #b91c1c;">
                Not Punched Yet (${data.notPunchedList.length} Total: ${data.notPunchedPastGrace} past shift start)
              </h3>
              <table width="100%" cellspacing="0" cellpadding="6" style="border-collapse: collapse; font-size: 12px; border: 1px solid #fecaca;">
                <thead>
                  <tr style="background-color: #fee2e2; color: #991b1b; text-align: left; font-weight: 600;">
                    <th style="border: 1px solid #fecaca; padding: 6px 10px;">Emp Code</th>
                    <th style="border: 1px solid #fecaca; padding: 6px 10px;">Name</th>
                    <th style="border: 1px solid #fecaca; padding: 6px 10px;">Department</th>
                    <th style="border: 1px solid #fecaca; padding: 6px 10px;">Shift</th>
                    <th style="border: 1px solid #fecaca; padding: 6px 10px; text-align: center;">Shift Start</th>
                    <th style="border: 1px solid #fecaca; padding: 6px 10px; text-align: center;">Status</th>
                  </tr>
                </thead>
                <tbody>
                  ${notPunchedPreview.map((e) => `
                  <tr>
                    <td style="border: 1px solid #fecaca; padding: 6px 10px; font-family: monospace;">${e.code}</td>
                    <td style="border: 1px solid #fecaca; padding: 6px 10px; font-weight: 500;">${e.name}</td>
                    <td style="border: 1px solid #fecaca; padding: 6px 10px;">${e.department}</td>
                    <td style="border: 1px solid #fecaca; padding: 6px 10px;">${e.shift}</td>
                    <td style="border: 1px solid #fecaca; padding: 6px 10px; text-align: center;">${e.shiftStart}</td>
                    <td style="border: 1px solid #fecaca; padding: 6px 10px; text-align: center; font-weight: 600; color: ${e.notPunchedReason === 'past_grace' ? '#dc2626' : '#64748b'};">
                      ${e.notPunchedReason === 'past_grace' ? 'Past Grace Time' : 'Shift Not Started'}
                    </td>
                  </tr>`).join('')}
                </tbody>
              </table>
              ${data.notPunchedList.length > MAX_LIST_ROWS ? `<p style="margin: 6px 0 0 0; font-size: 11px; color: #64748b; font-style: italic;">Showing first 25 of ${data.notPunchedList.length} unpunched employees. See attached Excel for complete roster.</p>` : ''}
              ` : ''}

              <!-- Previous Day Reconciliation -->
              <h3 style="margin: 28px 0 10px 0; font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #475569;">
                Previous Day Final Reconciliation &bull; ${data.yesterdayDateStr} (${data.yesterdayDayOfWeek})
              </h3>
              <table width="100%" cellspacing="0" cellpadding="8" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; font-size: 12px; margin-bottom: 12px;">
                <tr>
                  <td><strong>Present:</strong> ${data.yesterdayPresent}</td>
                  <td><strong>Late:</strong> ${data.yesterdayLate}</td>
                  <td><strong>Half Day:</strong> ${data.yesterdayHalfDay}</td>
                  <td style="color: #dc2626;"><strong>Absent:</strong> ${data.yesterdayAbsent}</td>
                  <td style="color: #d97706;"><strong>Missed Punch-Out:</strong> ${data.yesterdayMissedPunchOut}</td>
                </tr>
              </table>

              ${data.yesterdayMissedPunchOutList.length > 0 ? `
              <div style="background-color: #fffbeb; border: 1px solid #fde68a; border-radius: 6px; padding: 10px 14px; margin-bottom: 12px; font-size: 12px; color: #92400e;">
                <strong>⚠️ Action Required:</strong> ${data.yesterdayMissedPunchOut} employee(s) had an open punch-in yesterday without a punch-out. Please regularize on the dashboard.
              </div>` : ''}

              <!-- Dashboard CTA Button -->
              <div style="text-align: center; margin-top: 32px; margin-bottom: 12px;">
                <a href="${dashboardUrl}" style="background-color: #0284c7; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 6px; font-weight: 600; font-size: 13px; display: inline-block;">
                  Open Live Attendance Dashboard &rarr;
                </a>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 16px 24px; text-align: center; font-size: 11px; color: #94a3b8;">
              <p style="margin: 0;">Automated daily attendance report from CMK HRMS. Complete records are attached as an Excel spreadsheet.</p>
              <p style="margin: 4px 0 0 0;">Confidential &bull; Generated for internal executive review only.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
    // Plain-text alternative
    const text = `DAILY ATTENDANCE REPORT - ${data.companyName}
Date: ${data.dateStr} (${data.dayOfWeek})
As of: ${data.asOfTime} IST
${data.todayBanner ? `Notice: ${data.todayBanner}\n` : ''}
TODAY SUMMARY:
- Expected Employees: ${data.expected}
- Present: ${data.present}
- Late Arrivals: ${data.late}
- Half Day: ${data.halfDay}
- Not Punched (Past Shift Start): ${data.notPunchedPastGrace}
- Not Punched (Yet To Start): ${data.notPunchedYetToStart}
- On Leave & OD: ${data.onLeave + data.outdoorDuty}
- Weekly Off: ${data.weeklyOff}
- Holiday: ${data.holiday}

LATE ARRIVALS (${data.lateList.length}):
${data.lateList.slice(0, 15).map((e) => `* ${e.code} - ${e.name} (${e.department}): In at ${e.punchIn} (Late by ${e.lateMinutes}m)`).join('\n')}

NOT PUNCHED (${data.notPunchedList.length}):
${data.notPunchedList.slice(0, 15).map((e) => `* ${e.code} - ${e.name} (${e.department}) - Shift Start ${e.shiftStart} [${e.notPunchedReason}]`).join('\n')}

PREVIOUS DAY (${data.yesterdayDateStr} - Final):
- Present: ${data.yesterdayPresent}
- Late: ${data.yesterdayLate}
- Half Day: ${data.yesterdayHalfDay}
- Absent: ${data.yesterdayAbsent}
- Missed Punch-Out: ${data.yesterdayMissedPunchOut}

A complete Excel spreadsheet with all rosters is attached to this email.
Dashboard: ${dashboardUrl}
--
Automated report from CMK HRMS`;
    return { subject, html, text };
}
