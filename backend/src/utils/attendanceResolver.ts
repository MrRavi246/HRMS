import { isEmployedOn, normalizeToISTMidnight } from './employmentWindow.js';
import { logger } from './logger.js';
import { isWeeklyOffForEmployee, getEmployeeWeeklyOffDay } from './weeklyOff.js';

export const LATE_GRACE_MINUTES = Number(process.env.LATE_GRACE_MINUTES) || 5;
export const EARLY_GRACE_MINUTES = Number(process.env.EARLY_GRACE_MINUTES ?? 0);

export interface ShiftInfoResolved {
  name: string;
  inTime: string;
  outTime: string;
  inMinutes: number;
  outMinutes: number;
  isResolved: boolean;
}

/**
 * Formats a Date or string into YYYY-MM-DD in Asia/Kolkata timezone
 */
export function getISTDateString(date: Date | string = new Date()): string {
  const d = date instanceof Date ? date : new Date(date);
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

/**
 * Formats a Date or string into 12-hour "hh:mm AM/PM" in Asia/Kolkata timezone
 */
export function getISTTimeString(date: Date | string = new Date()): string {
  const d = date instanceof Date ? date : new Date(date);
  return d.toLocaleTimeString('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Returns total minutes from midnight in Asia/Kolkata timezone
 */
export function getISTMinutes(date: Date | string = new Date()): number {
  const d = date instanceof Date ? date : new Date(date);
  const timeStr = d.toLocaleTimeString('en-US', {
    timeZone: 'Asia/Kolkata',
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
  });
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Normalizes any Date or string to UTC midnight representing the IST calendar day
 */
export function getISTDate(date: Date | string = new Date()): Date {
  const istString = getISTDateString(date);
  const [year, month, day] = istString.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
}

/**
 * Parses tolerant time formats ("09:30 AM", "9:30 am", "18:30", "9:30") to minutes from midnight
 */
export function parseTimeToMinutes(timeStr?: string | null): number | null {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const clean = timeStr.trim();
  if (!clean || clean === '--:--') return null;

  // 12-hour pattern: "09:30 AM" or "9:30pm"
  const match12 = clean.match(/^(\d{1,2}):(\d{2})(?:\s*([APap][Mm]))?$/);
  if (match12) {
    let hours = parseInt(match12[1], 10);
    const minutes = parseInt(match12[2], 10);
    const meridiem = match12[3] ? match12[3].toUpperCase() : null;

    if (isNaN(hours) || isNaN(minutes) || minutes < 0 || minutes >= 60) return null;

    if (meridiem === 'PM' && hours < 12) hours += 12;
    if (meridiem === 'AM' && hours === 12) hours = 0;

    return hours * 60 + minutes;
  }

  // 24-hour pattern: "18:30"
  const match24 = clean.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const hours = parseInt(match24[1], 10);
    const minutes = parseInt(match24[2], 10);
    if (isNaN(hours) || isNaN(minutes) || hours < 0 || hours >= 24 || minutes < 0 || minutes >= 60) {
      return null;
    }
    return hours * 60 + minutes;
  }

  return null;
}

/**
 * Resolves shift details from shift relation or legacy shift string.
 * Handles both time-range strings like "General Shift (09:30 AM - 06:30 PM)"
 * and name-only references.
 */
export function resolveEmployeeShift(
  shiftEntity?: { name?: string | null; inTime?: string | null; outTime?: string | null; workingHours?: string | null } | null,
  legacyShiftString?: string | null
): ShiftInfoResolved {
  let inTimeStr = shiftEntity?.inTime || '';
  let outTimeStr = shiftEntity?.outTime || '';
  let name = shiftEntity?.name || legacyShiftString || 'General Shift';

  let inMinutes = parseTimeToMinutes(inTimeStr);
  let outMinutes = parseTimeToMinutes(outTimeStr);

  if ((inMinutes === null || outMinutes === null) && legacyShiftString) {
    name = legacyShiftString;
    // Regex matches "09:30 AM - 06:30 PM" or "8:30 AM to 5:30 PM" or "09:30 - 18:30"
    const match = legacyShiftString.match(
      /(\d{1,2}:\d{2}(?:\s*(?:AM|PM))?)\s*(?:-|to)\s*(\d{1,2}:\d{2}(?:\s*(?:AM|PM))?)/i
    );
    if (match) {
      inTimeStr = match[1].trim();
      outTimeStr = match[2].trim();
      inMinutes = parseTimeToMinutes(inTimeStr);
      outMinutes = parseTimeToMinutes(outTimeStr);
    }
  }

  // Check name-based well-known shifts if times still missing
  if (inMinutes === null || outMinutes === null) {
    const lower = (name || '').toLowerCase();
    if (lower.includes('shift a')) {
      inTimeStr = '08:30 AM';
      outTimeStr = '07:00 PM';
      inMinutes = 8 * 60 + 30; // 510
      outMinutes = 19 * 60; // 1140
      return { name, inTime: inTimeStr, outTime: outTimeStr, inMinutes, outMinutes, isResolved: true };
    }
    if (lower.includes('general') || lower.includes('regular') || lower.includes('standard')) {
      inTimeStr = '09:30 AM';
      outTimeStr = '06:30 PM';
      inMinutes = 9 * 60 + 30; // 570
      outMinutes = 18 * 60 + 30; // 1110
      return { name, inTime: inTimeStr, outTime: outTimeStr, inMinutes, outMinutes, isResolved: true };
    }

    // Truly unresolvable shift
    return {
      name: name || 'Unassigned Shift',
      inTime: '09:30 AM',
      outTime: '06:30 PM',
      inMinutes: 9 * 60 + 30,
      outMinutes: 18 * 60 + 30,
      isResolved: false,
    };
  }

  return {
    name,
    inTime: inTimeStr,
    outTime: outTimeStr,
    inMinutes,
    outMinutes,
    isResolved: true,
  };
}

/**
 * Checks whether a holiday applies to a specific employee.
 * Accepts branchId null, branchName in (All, All Branches, empty) and branch name matches (trim, case-insensitive).
 */
export function isHolidayForEmployee(
  holiday: { branchId?: string | null; branchName?: string | null } | null | undefined,
  employee: { branch?: string | null; branchId?: string | null }
): boolean {
  if (!holiday) return false;

  // Global holiday for all branches
  if (!holiday.branchId) {
    const bName = (holiday.branchName || '').trim().toLowerCase();
    if (!bName || bName === 'all' || bName === 'all branches' || bName === 'all branch') {
      return true;
    }
  }

  // Exact branch ID match
  if (employee.branchId && holiday.branchId && employee.branchId === holiday.branchId) {
    return true;
  }

  // Branch name match (trim, case-insensitive)
  if (employee.branch && holiday.branchName) {
    const empBranch = employee.branch.trim().toLowerCase();
    const holBranch = holiday.branchName.trim().toLowerCase();
    if (holBranch === 'all' || holBranch === 'all branches' || holBranch === 'all branch') {
      return true;
    }
    if (empBranch === holBranch || holBranch.includes(empBranch) || empBranch.includes(holBranch)) {
      return true;
    }
  }

  return false;
}

/**
 * Computes an employee's daily wage for payroll projections (grossSalary / 30),
 * or returns the active/last-known daily wage rate for daily-wage workers (never inventing a CTC fallback).
 */
export function getEmployeeDailyWage(
  emp: {
    id?: string;
    payType?: string | null;
    designation?: string | null;
    activeDailyWageRate?: number | null;
    salaryStructure?: { grossSalary?: number | null } | null;
  },
  dailyWageMap?: Map<string, number>
): number {
  if (emp.payType === 'daily_wage') {
    if (typeof emp.activeDailyWageRate === 'number' && emp.activeDailyWageRate > 0) {
      return Math.round(emp.activeDailyWageRate);
    }
    if (emp.id && dailyWageMap?.has(emp.id)) {
      return Math.round(dailyWageMap.get(emp.id)!);
    }
    return 0;
  }

  let gross = emp.salaryStructure?.grossSalary;
  if (!gross || gross <= 0) {
    const des = (emp.designation || '').toLowerCase();
    if (des.includes('director')) gross = 175000;
    else if (des.includes('operation head') || des.includes('hod')) gross = 95000;
    else if (des.includes('manager')) gross = 85000;
    else if (des.includes('sr executive') || des.includes('senior')) gross = 52000;
    else if (des.includes('executive')) gross = 38000;
    else if (des.includes('supervisor')) gross = 32000;
    else if (des.includes('helper') || des.includes('operator')) gross = 24000;
    else gross = 35000;
  }
  return Math.round(gross / 30);
}

/**
 * Whitelist of employee codes that are strictly always counted as present (30/30 days):
 * 1001, 1101, 10022, 112, 111 (including DIR-111 and DIR-112).
 * Replaced the old broad module that checked designations, departments, or roles.
 */
export const ALWAYS_PRESENT_EMPLOYEE_CODES = new Set([
  '1001',
  '1101',
  '10022',
  '112',
  '111',
  'DIR-111',
  'DIR-112',
]);

/** Array form of always-present codes for use in Prisma `notIn` clauses. */
export const ALWAYS_PRESENT_CODES_ARRAY = [
  '1001',
  '1101',
  '10022',
  '112',
  '111',
  'DIR-111',
  'DIR-112',
];

const ALWAYS_PRESENT_EMPLOYEE_IDS = new Set([
  'emp-cmk-1001',
  'emp-cmk-1101',
  'emp-cmk-10022',
  'emp-cmk-112',
  'emp-cmk-111',
  'emp-admin-master',
]);

/**
 * Checks if employee is in the Always Present list (codes 1001, 1101, 10022, 112, 111).
 * These employees are counted as Present by default everyday of the month (30/30).
 */
export function isAlwaysPresentEmployee(emp?: {
  employeeCode?: string | null;
  code?: string | null;
  id?: string | null;
  alwaysPresent?: boolean | number | null;
  isAlwaysPresent?: boolean | number | null;
  [key: string]: any;
} | null): boolean {
  if (!emp) return false;

  // Direct boolean flag check (from database or client)
  if (
    emp.alwaysPresent === true ||
    emp.alwaysPresent === 1 ||
    emp.isAlwaysPresent === true ||
    emp.isAlwaysPresent === 1
  ) {
    return true;
  }

  // Direct ID check
  const rawId = String(emp.id || '').trim().toLowerCase();
  if (rawId && ALWAYS_PRESENT_EMPLOYEE_IDS.has(rawId)) {
    return true;
  }

  // Code normalization check
  const rawCode = String(emp.employeeCode || emp.code || '').trim().toUpperCase();
  if (rawCode) {
    if (ALWAYS_PRESENT_EMPLOYEE_CODES.has(rawCode)) return true;
    const stripped = rawCode.replace(/^(?:EMP|DIR)[-_]?/i, '').trim();
    if (ALWAYS_PRESENT_EMPLOYEE_CODES.has(stripped)) return true;
  }

  return false;
}

/**
 * Backward compatibility alias for isAlwaysPresentEmployee.
 */
export const isDirectorOrCeo = isAlwaysPresentEmployee;

export type ResolvedAttendanceStatus =
  | 'present'
  | 'late'
  | 'half_day'
  | 'on_leave'
  | 'outdoor_duty'
  | 'holiday'
  | 'weekly_off'
  | 'absent'
  | 'not_punched'
  | 'upcoming'
  | 'not_employed';

export interface ApprovedPermissionForDay {
  type: 'late_coming' | 'early_going' | string;
  durationMinutes?: number | null;
  status?: string | null;
}

export interface EvaluatePunchStatusInput {
  punchIn?: string | null;
  punchOut?: string | null;
  shift: Pick<ShiftInfoResolved, 'inMinutes' | 'outMinutes'> & { workingMinutes?: number };
  approvedPermissions?: ApprovedPermissionForDay[] | null;
  totalProductiveMinutes?: number | null;
  lateGraceMinutes?: number;
  earlyGraceMinutes?: number;
}

export interface EvaluatePunchStatusResult {
  status: 'present' | 'half_day';
  isLateIn: boolean;
  isEarlyOut: boolean;
  lateMinutes: number;
  earlyMinutes: number;
  lateGraceUsed: boolean;
  earlyGraceUsed: boolean;
  isHalfHours: boolean;
}

/**
 * Shared pure punch evaluator for CMK HRMS attendance rules:
 * - Punch-in after shift start + base grace (5 min) -> automatically 'half_day'
 *   UNLESS an approved 'late_coming' 1-hr permission is present, which grants +1 hr extra grace.
 * - Punch-out before shift end (- base early grace, default 0) -> automatically 'half_day'
 *   UNLESS an approved 'early_going' 1-hr permission is present, which grants +1 hr extra grace.
 * - Even with an approved 1-hr permission, exceeding the 1-hr grace window results in 'half_day'.
 * - Working less than half shift duration (e.g. due to long breaks) also results in 'half_day'.
 */
export function evaluatePunchStatus(input: EvaluatePunchStatusInput): EvaluatePunchStatusResult {
  const {
    punchIn,
    punchOut,
    shift,
    approvedPermissions,
    totalProductiveMinutes,
    lateGraceMinutes,
    earlyGraceMinutes,
  } = input;

  const perms = Array.isArray(approvedPermissions)
    ? approvedPermissions.filter((p) => !p.status || p.status === 'approved')
    : [];

  const approvedLate = perms.find((p) => p.type === 'late_coming');
  const approvedEarly = perms.find((p) => p.type === 'early_going');

  const baseLateGrace = lateGraceMinutes ?? LATE_GRACE_MINUTES;
  const lateExtraGrace = approvedLate ? Math.max(0, Number(approvedLate.durationMinutes ?? 60)) : 0;
  const allowedLateMinutes = baseLateGrace + lateExtraGrace;

  const baseEarlyGrace = earlyGraceMinutes ?? EARLY_GRACE_MINUTES;
  const earlyExtraGrace = approvedEarly ? Math.max(0, Number(approvedEarly.durationMinutes ?? 60)) : 0;
  const allowedEarlyMinutes = baseEarlyGrace + earlyExtraGrace;

  const inMin = parseTimeToMinutes(punchIn);
  let lateMinutes = 0;
  let isLateIn = false;
  let lateGraceUsed = false;
  if (inMin !== null) {
    const arrivalOffset = (inMin - shift.inMinutes + 1440) % 1440;
    if (arrivalOffset > 0 && arrivalOffset <= 720) {
      lateMinutes = arrivalOffset;
    }
    isLateIn = lateMinutes > allowedLateMinutes;
    lateGraceUsed = Boolean(approvedLate && lateMinutes > baseLateGrace && !isLateIn);
  }

  const outMin = parseTimeToMinutes(punchOut);
  let earlyMinutes = 0;
  let isEarlyOut = false;
  let earlyGraceUsed = false;
  if (outMin !== null) {
    const earlyOffset = (shift.outMinutes - outMin + 1440) % 1440;
    if (earlyOffset > 0 && earlyOffset <= 720) {
      earlyMinutes = earlyOffset;
    }
    isEarlyOut = earlyMinutes > allowedEarlyMinutes;
    earlyGraceUsed = Boolean(approvedEarly && earlyMinutes > baseEarlyGrace && !isEarlyOut);
  }

  const shiftWorkingMinutes =
    shift.workingMinutes && shift.workingMinutes > 0
      ? shift.workingMinutes
      : ((shift.outMinutes - shift.inMinutes + 1440) % 1440) || 540;
  const halfShiftMinutes = Math.floor(shiftWorkingMinutes / 2) || 270;

  // Calculate actual worked minutes when both punchIn and punchOut are present
  const spanMinutes =
    inMin !== null && outMin !== null ? (outMin - inMin + 1440) % 1440 : null;
  const workedMinutes =
    typeof totalProductiveMinutes === 'number' && totalProductiveMinutes > 0
      ? totalProductiveMinutes
      : spanMinutes;

  const isHalfHours =
    typeof workedMinutes === 'number' &&
    workedMinutes > 0 &&
    workedMinutes < halfShiftMinutes;

  // An employee who punched in & out and worked a full day (>= 8 hours / 480 mins) is 'present'
  const FULL_DAY_MIN_MINUTES = 480;
  const completedFullDay =
    inMin !== null &&
    outMin !== null &&
    typeof workedMinutes === 'number' &&
    workedMinutes >= FULL_DAY_MIN_MINUTES;

  const status: 'present' | 'half_day' = completedFullDay
    ? 'present'
    : isLateIn || isEarlyOut || isHalfHours
    ? 'half_day'
    : 'present';

  return {
    status,
    isLateIn,
    isEarlyOut,
    lateMinutes,
    earlyMinutes,
    lateGraceUsed,
    earlyGraceUsed,
    isHalfHours,
  };
}

/**
 * Extracts total productive minutes from an attendance row's metadata JSON or workingHours string.
 */
export function extractTotalProductiveMinutesFromRow(row?: {
  regularizationReason?: string | null;
  workingHours?: string | null;
} | null): number | null {
  if (!row) return null;
  if (row.regularizationReason) {
    const trimmed = row.regularizationReason.trim();
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (typeof parsed.totalProductiveMinutes === 'number' && parsed.totalProductiveMinutes > 0) {
          return parsed.totalProductiveMinutes;
        }
      } catch {
        // Ignore JSON parse errors
      }
    }
  }
  if (row.workingHours && typeof row.workingHours === 'string') {
    const hm = row.workingHours.match(/(\d+)\s*h(?:rs?)?\s*(\d+)?\s*m?/i);
    if (hm) {
      const h = parseInt(hm[1], 10) || 0;
      const m = hm[2] ? parseInt(hm[2], 10) || 0 : 0;
      const total = h * 60 + m;
      return total > 0 ? total : null;
    }
    const dec = row.workingHours.match(/^(\d+(?:\.\d+)?)\s*hrs?$/i);
    if (dec) {
      const total = Math.round(parseFloat(dec[1]) * 60);
      return total > 0 ? total : null;
    }
  }
  return null;
}

/**
 * Checks if an attendance row represents Official Outdoor Duty (counts as full Present).
 */
export function isOutdoorDutyRow(row?: {
  location?: string | null;
  regularizationReason?: string | null;
} | null): boolean {
  if (!row) return false;
  const loc = (row.location || '').toLowerCase();
  const reason = (row.regularizationReason || '').toLowerCase();
  return loc.includes('outdoor') || reason.includes('outdoor duty');
}

export interface ResolveDayStatusInput {
  employee: any;
  date: Date | string; // Calendar date being evaluated
  realRow?: {
    id?: string;
    punchIn?: string | null;
    punchOut?: string | null;
    status?: string | null;
    location?: string | null;
    regularizationStatus?: string | null;
    regularizationReason?: string | null;
    workingHours?: string | null;
    isManualOverride?: boolean | null;
    [key: string]: any;
  } | null;
  approvedLeave?: {
    id?: string;
    type?: string;
    reason?: string | null;
    status?: string;
    [key: string]: any;
  } | null;
  outdoorDuty?: {
    id?: string;
    type?: string;
    reason?: string | null;
    [key: string]: any;
  } | null;
  holiday?: {
    id?: string;
    name?: string;
    branchId?: string | null;
    branchName?: string | null;
    [key: string]: any;
  } | null;
  approvedPermissions?: ApprovedPermissionForDay[] | null;
  isWeeklyOff?: boolean;
  now?: Date | string; // Injectable clock (defaults to now)
}

export interface DayStatusResult {
  status: ResolvedAttendanceStatus;
  punchIn: string | null;
  punchOut: string | null;
  workingHours: string;
  workedOnOffDay: boolean;
  rowId?: string;
  source?: string;
  location?: string | null;
  leaveType?: string;
  leaveReason?: string;
  holidayName?: string;
  isEmployed: boolean;
  missedPunchOut?: boolean;
}

/**
 * Shared pure resolver with precedence:
 * real punch row > approved leave / Outdoor Duty > holiday > weekly off > (past date: absent; today: not punched yet).
 * Weekly off and holidays for days without a stored row are computed VIRTUALLY at read time, not written.
 */
export function resolveDayStatus(input: ResolveDayStatusInput): DayStatusResult {
  const { employee, date, realRow, approvedLeave, outdoorDuty, holiday, approvedPermissions, isWeeklyOff, now } = input;

  const targetDateStr = getISTDateString(date);
  const nowClock = now ? (now instanceof Date ? now : new Date(now)) : new Date();
  const todayISTStr = getISTDateString(nowClock);

  // 1. Employment window check (exited employees excluded after separation)
  if (!isEmployedOn(employee, targetDateStr)) {
    return {
      status: 'not_employed',
      punchIn: null,
      punchOut: null,
      workingHours: '0 hrs',
      workedOnOffDay: false,
      isEmployed: false,
    };
  }

  // Executive Leadership (Director & CEO): must be present by default everyday of the month 30/30
  if (isDirectorOrCeo(employee)) {
    const hasRealPunchIn = Boolean(
      realRow &&
      realRow.punchIn &&
      typeof realRow.punchIn === 'string' &&
      realRow.punchIn.trim() !== '' &&
      realRow.punchIn.trim() !== '--:--'
    );
    const punchIn = hasRealPunchIn && realRow?.punchIn ? realRow.punchIn : '09:30 AM';
    const punchOut = realRow?.punchOut && realRow.punchOut !== '--:--' ? realRow.punchOut : '06:30 PM';
    const workingHours = realRow?.workingHours && realRow.workingHours !== '0 hrs' ? realRow.workingHours : '9.0 hrs';

    return {
      status: 'present',
      punchIn,
      punchOut,
      workingHours,
      workedOnOffDay: false,
      rowId: realRow?.id,
      source: realRow?.source || 'web',
      location: realRow?.location || 'Corporate HQ',
      isEmployed: true,
      missedPunchOut: false,
    };
  }

  const shift = resolveEmployeeShift(employee.shiftRel, employee.shift);
  const resolvedIsWeeklyOff = isWeeklyOff !== undefined ? isWeeklyOff : isWeeklyOffForEmployee(targetDateStr, employee);
  const isOffDay = Boolean(resolvedIsWeeklyOff || (holiday && isHolidayForEmployee(holiday, employee)));

  // 2. Real punch row check (MUST have a real, non-empty punchIn to count as punch)
  const hasRealPunchIn = Boolean(
    realRow &&
    realRow.punchIn &&
    typeof realRow.punchIn === 'string' &&
    realRow.punchIn.trim() !== '' &&
    realRow.punchIn.trim() !== '--:--'
  );

  if (hasRealPunchIn && realRow) {
    const workedOnOffDay = isOffDay;
    let finalStatus: ResolvedAttendanceStatus = 'present';

    if (realRow.status === 'on_leave') {
      finalStatus = 'on_leave';
    } else if (isOutdoorDutyRow(realRow)) {
      finalStatus = 'present';
    } else if (realRow.regularizationStatus === 'approved') {
      finalStatus = realRow.status === 'half_day' && realRow.isManualOverride ? 'half_day' : 'present';
    } else if (realRow.isManualOverride) {
      // Explicit HR/Admin manual override: preserve stored status
      finalStatus =
        realRow.status === 'half_day'
          ? 'half_day'
          : realRow.status === 'late'
          ? 'late'
          : realRow.status === 'absent'
          ? 'absent'
          : 'present';
    } else {
      const evaluated = evaluatePunchStatus({
        punchIn: realRow.punchIn,
        punchOut: realRow.punchOut,
        shift,
        approvedPermissions,
        totalProductiveMinutes: extractTotalProductiveMinutesFromRow(realRow),
      });
      finalStatus = evaluated.status;
    }

    return {
      status: finalStatus,
      punchIn: realRow.punchIn || null,
      punchOut: realRow.punchOut && realRow.punchOut !== '--:--' ? realRow.punchOut : null,
      workingHours: realRow.workingHours || '0 hrs',
      workedOnOffDay,
      rowId: realRow.id,
      source: realRow.source || 'punch',
      location: realRow.location || null,
      isEmployed: true,
      missedPunchOut: (realRow as any).missedPunchOut ?? false,
    };
  }

  // 2b. Approved regularization without a raw punchIn (e.g. missed punch-in corrected via regularization)
  if (
    realRow &&
    realRow.regularizationStatus === 'approved' &&
    realRow.status !== 'on_leave' &&
    realRow.status !== 'weekly_off' &&
    realRow.status !== 'holiday' &&
    realRow.status !== 'absent'
  ) {
    return {
      status: realRow.status === 'half_day' && realRow.isManualOverride ? 'half_day' : 'present',
      punchIn: realRow.punchIn && realRow.punchIn !== '--:--' ? realRow.punchIn : '09:30 AM',
      punchOut: realRow.punchOut && realRow.punchOut !== '--:--' ? realRow.punchOut : '06:30 PM',
      workingHours: realRow.workingHours && realRow.workingHours !== '0 hrs' ? realRow.workingHours : '9.0 hrs',
      workedOnOffDay: isOffDay,
      rowId: realRow.id,
      source: realRow.source || 'regularization',
      location: realRow.location || 'Regularized (Approved)',
      isEmployed: true,
      missedPunchOut: false,
    };
  }
  if (realRow && realRow.regularizationStatus === 'approved' && realRow.status === 'absent') {
    return {
      status: 'present',
      punchIn: '09:30 AM',
      punchOut: '06:30 PM',
      workingHours: realRow.workingHours && realRow.workingHours !== '0 hrs' ? realRow.workingHours : '9.0 hrs',
      workedOnOffDay: isOffDay,
      rowId: realRow.id,
      source: realRow.source || 'regularization',
      location: realRow.location || 'Regularized (Approved)',
      isEmployed: true,
      missedPunchOut: false,
    };
  }

  // 3. Approved Leave / Outdoor Duty check
  const isOutdoor =
    Boolean(outdoorDuty) ||
    Boolean(
      approvedLeave &&
      ((approvedLeave.type || '').toLowerCase().includes('outdoor') ||
        (approvedLeave.type || '').trim().toUpperCase() === 'OD' ||
        (approvedLeave.reason || '').toLowerCase().includes('outdoor duty'))
    );

  if (isOutdoor) {
    return {
      status: 'outdoor_duty',
      punchIn: null,
      punchOut: null,
      workingHours: '0 hrs',
      workedOnOffDay: false,
      leaveType: 'Outdoor Duty',
      leaveReason: outdoorDuty?.reason || approvedLeave?.reason || 'Official Outdoor Duty',
      location: 'Gone for Outdoor Duty',
      isEmployed: true,
    };
  }

  if (approvedLeave) {
    return {
      status: 'on_leave',
      punchIn: null,
      punchOut: null,
      workingHours: '0 hrs',
      workedOnOffDay: false,
      leaveType: approvedLeave.type || 'Approved Leave',
      leaveReason: approvedLeave.reason || 'Approved Leave',
      location: 'Approved Leave',
      isEmployed: true,
    };
  }

  // Check if realRow itself was an approved leave row
  if (realRow && realRow.status === 'on_leave') {
    return {
      status: 'on_leave',
      punchIn: null,
      punchOut: null,
      workingHours: '0 hrs',
      workedOnOffDay: false,
      leaveType: realRow.regularizationReason?.split(':')[0] || 'Approved Leave',
      leaveReason: realRow.regularizationReason || 'Approved Leave',
      location: realRow.location || 'Approved Leave',
      isEmployed: true,
      rowId: realRow.id,
    };
  }

  // 4. Holiday check
  if (holiday && isHolidayForEmployee(holiday, employee)) {
    return {
      status: 'holiday',
      punchIn: null,
      punchOut: null,
      workingHours: '0 hrs',
      workedOnOffDay: false,
      holidayName: holiday.name || 'Holiday',
      location: `Holiday: ${holiday.name || 'Company Holiday'}`,
      isEmployed: true,
    };
  }

  // 5. Weekly Off check
  if (resolvedIsWeeklyOff) {
    const offDayName = getEmployeeWeeklyOffDay(employee);
    return {
      status: 'weekly_off',
      punchIn: null,
      punchOut: null,
      workingHours: '0 hrs',
      workedOnOffDay: false,
      location: `Weekly Off (${offDayName})`,
      isEmployed: true,
    };
  }

  // 6. Chronological evaluation
  if (targetDateStr < todayISTStr) {
    return {
      status: 'absent',
      punchIn: null,
      punchOut: null,
      workingHours: '0 hrs',
      workedOnOffDay: false,
      location: realRow?.location || 'Unpunched (Absent)',
      isEmployed: true,
      rowId: realRow?.id,
    };
  }

  if (targetDateStr === todayISTStr) {
    return {
      status: 'not_punched',
      punchIn: null,
      punchOut: null,
      workingHours: '0 hrs',
      workedOnOffDay: false,
      location: null,
      isEmployed: true,
    };
  }

  // Future dates
  return {
    status: 'upcoming',
    punchIn: null,
    punchOut: null,
    workingHours: '0 hrs',
    workedOnOffDay: false,
    location: null,
    isEmployed: true,
  };
}

export interface AttendanceSnapshot {
  date: string;
  asOf: string;
  expected: number;
  present: number;
  late: number;
  halfDay: number;
  onLeave: number;
  outdoorDuty: number;
  holiday: number;
  weeklyOff: number;
  notPunched: {
    yetToStart: number;
    pastShiftStart: number;
  };
  noShiftAssigned: number;
  dailyWorkingPayroll: number;
  dailyWorkingPayrollFormatted: string;
  totalDailyPayrollBudget: number;
  totalDailyPayrollBudgetFormatted: string;
  missingDailyWageWorkers?: number;
  dailyWageNote?: string;
  // Compatibility fields
  totalEmployees: number;
  presentCount: number;
  lateCount: number;
  halfDayCount: number;
  absentCount: number;
  onLeaveCount: number;
  outdoorDutyCount: number;
  holidayCount: number;
  weeklyOffCount: number;
  workingEmployeesCount: number;
  pendingRegularizations?: number;
}

export interface ComputeSnapshotInput {
  companyId?: string;
  employees: any[];
  rowsForDate: any[];
  leaves?: any[];
  outdoorDuty?: any[];
  holidays?: any[];
  permissions?: Array<ApprovedPermissionForDay & { employeeId: string }>;
  weeklyOff?: boolean | ((emp: any, dateStr: string) => boolean);
  nowIst?: Date | string; // Injectable clock
  pendingRegularizations?: number;
  dailyWageMap?: Map<string, number>;
}

/**
 * Shared shift-aware snapshot generator with an injectable clock.
 * Used by GET /attendance/stats, /dashboard/overview, /dashboard/manager and socket broadcast.
 */
export function computeAttendanceSnapshot(input: ComputeSnapshotInput): AttendanceSnapshot {
  const {
    employees,
    rowsForDate,
    leaves = [],
    outdoorDuty = [],
    holidays = [],
    permissions = [],
    weeklyOff,
    nowIst,
    pendingRegularizations = 0,
    dailyWageMap,
  } = input;

  const clock = nowIst ? (nowIst instanceof Date ? nowIst : new Date(nowIst)) : new Date();
  const dateStr = getISTDateString(clock);
  const asOf = getISTTimeString(clock);
  const currentMinutes = getISTMinutes(clock);

  // Map attendance rows by employeeId
  const rowMap = new Map<string, any>();
  for (const r of rowsForDate) {
    if (r.employeeId) {
      rowMap.set(r.employeeId, r);
    }
  }

  // Map approved leaves covering today
  const leaveMap = new Map<string, any>();
  for (const l of leaves) {
    if (l.employeeId) {
      leaveMap.set(l.employeeId, l);
    }
  }

  // Map outdoor duty covering today
  const odMap = new Map<string, any>();
  for (const od of outdoorDuty) {
    if (od.employeeId) {
      odMap.set(od.employeeId, od);
    }
  }

  // Map approved permissions covering today by employeeId
  const permMap = new Map<string, ApprovedPermissionForDay[]>();
  for (const p of permissions) {
    if (p.employeeId && (!p.status || p.status === 'approved')) {
      const arr = permMap.get(p.employeeId) || [];
      arr.push(p);
      permMap.set(p.employeeId, arr);
    }
  }

  let expected = 0;
  let present = 0;
  let late = 0;
  let halfDay = 0;
  let onLeave = 0;
  let outdoorDutyCount = 0;
  let holidayCount = 0;
  let weeklyOffCount = 0;
  let yetToStart = 0;
  let pastShiftStart = 0;
  let noShiftAssigned = 0;
  let dailyWorkingPayroll = 0;
  let totalDailyPayrollBudget = 0;
  let missingDailyWageWorkers = 0;
  let includesDailyWageWorkers = false;

  // Evaluate weekly-off default (Sunday in IST)
  const dObj = getISTDate(clock);
  const defaultIsSunday = dObj.getUTCDay() === 0;

  for (const emp of employees) {
    // 0. Exclude terminated, resigned, and always-present personnel from dashboard attendance counts
    if (emp.status === 'terminated' || emp.status === 'resigned' || isAlwaysPresentEmployee(emp)) {
      continue;
    }

    // 1. Exclude separated/exited employees not employed today
    if (!isEmployedOn(emp, dateStr)) {
      continue;
    }

    expected++;

    const dailyWage = getEmployeeDailyWage(emp, dailyWageMap);
    if (emp.payType === 'daily_wage') {
      includesDailyWageWorkers = true;
      if (dailyWage <= 0) {
        missingDailyWageWorkers++;
      }
    }
    totalDailyPayrollBudget += dailyWage;

    // 2. Shift resolution & tracking
    const shift = resolveEmployeeShift(emp.shiftRel, emp.shift);
    if (!shift.isResolved) {
      noShiftAssigned++;
    }

    const realRow = rowMap.get(emp.id) || null;
    const approvedLeave = leaveMap.get(emp.id) || null;
    const od = odMap.get(emp.id) || null;

    // 3. Holiday lookup for this employee
    const matchedHoliday = holidays.find((h) => isHolidayForEmployee(h, emp)) || null;

    // 4. Weekly-off lookup
    const isEmpWeeklyOff =
      typeof weeklyOff === 'function'
        ? weeklyOff(emp, dateStr)
        : typeof weeklyOff === 'boolean'
        ? weeklyOff
        : isWeeklyOffForEmployee(dateStr, emp);

    // 5. Pure status resolution
    const resolved = resolveDayStatus({
      employee: emp,
      date: dateStr,
      realRow,
      approvedLeave,
      outdoorDuty: od,
      holiday: matchedHoliday,
      approvedPermissions: permMap.get(emp.id) || [],
      isWeeklyOff: isEmpWeeklyOff,
      now: clock,
    });

    switch (resolved.status) {
      case 'present':
        present++;
        dailyWorkingPayroll += dailyWage;
        break;
      case 'late':
        late++;
        dailyWorkingPayroll += dailyWage;
        break;
      case 'half_day':
        halfDay++;
        dailyWorkingPayroll += Math.round(dailyWage * 0.5);
        break;
      case 'on_leave':
        onLeave++;
        break;
      case 'outdoor_duty':
        outdoorDutyCount++;
        break;
      case 'holiday':
        holidayCount++;
        break;
      case 'weekly_off':
        weeklyOffCount++;
        break;
      case 'not_punched':
        // Split into yetToStart vs pastShiftStart based on shift start + grace
        const shiftStartWithGrace = shift.inMinutes + LATE_GRACE_MINUTES;
        if (currentMinutes <= shiftStartWithGrace) {
          yetToStart++;
        } else {
          pastShiftStart++;
        }
        break;
      case 'absent':
        pastShiftStart++;
        break;
      default:
        break;
    }
  }

  const workingEmployeesCount = present + late + halfDay;

  return {
    date: dateStr,
    asOf,
    expected,
    present,
    late,
    halfDay,
    onLeave,
    outdoorDuty: outdoorDutyCount,
    holiday: holidayCount,
    weeklyOff: weeklyOffCount,
    notPunched: {
      yetToStart,
      pastShiftStart,
    },
    noShiftAssigned,
    dailyWorkingPayroll,
    dailyWorkingPayrollFormatted: `₹${Math.round(dailyWorkingPayroll).toLocaleString('en-IN')}`,
    totalDailyPayrollBudget,
    totalDailyPayrollBudgetFormatted: `₹${Math.round(totalDailyPayrollBudget).toLocaleString('en-IN')}`,
    missingDailyWageWorkers,
    ...(includesDailyWageWorkers
      ? {
          dailyWageNote:
            missingDailyWageWorkers > 0
              ? `Uses active daily wage rate (fallback to last known rate); ${missingDailyWageWorkers} worker(s) missing wage counted as ₹0.`
              : 'Uses active month daily wage rate (or last known rate) for daily-wage workers.',
        }
      : {}),
    // Compatibility fields
    totalEmployees: expected,
    presentCount: present,
    lateCount: late,
    halfDayCount: halfDay,
    absentCount: 0, // In IST daytime, unpunched rows are tracked in notPunched; autoClose marks them EOD
    onLeaveCount: onLeave,
    outdoorDutyCount,
    holidayCount,
    weeklyOffCount,
    workingEmployeesCount,
    pendingRegularizations,
  };
}
