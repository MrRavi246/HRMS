import { logger } from './logger.js';

export interface EmployeeWithLifecycle {
  id: string;
  employeeCode?: string;
  status: string;
  updatedAt?: Date | string;
  lifecycleEvents?: Array<{
    eventType: string;
    effectiveDate?: Date | string;
    eventDate?: Date | string;
    createdAt?: Date | string;
    newValue?: any;
    reason?: string | null;
  }>;
}

export interface EmployeeExitInfo {
  employeeId: string;
  employeeCode?: string;
  status: string;
  isActive: boolean;
  exitType?: 'resignation' | 'termination' | 'other';
  rawExitDate: Date | null;
  lastShownDate: Date | null; // Inclusive last day on which attendance/records may appear
  exitMonth: number | null; // 0-indexed IST month
  exitYear: number | null; // IST year
  isLegacy: boolean;
}

// Track legacy employees already warned to prevent log spam
const warnedLegacyEmployees = new Set<string>();

/**
 * Normalizes any Date or string to UTC midnight representing the IST calendar day
 */
export function normalizeToISTMidnight(date: Date | string | null | undefined): Date | null {
  if (!date) return null;
  const d = new Date(date);
  if (isNaN(d.getTime())) return null;

  const istDateString = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const [year, month, day] = istDateString.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
}

/**
 * Parses month input (e.g. "October", "oct", "10", or 0-11 number) into 0-indexed month (0 = January)
 */
export function parseMonthToZeroIndex(month: string | number | undefined | null): number {
  if (month === undefined || month === null) {
    return new Date().getMonth();
  }
  if (typeof month === 'number') {
    if (month >= 0 && month <= 11) {
      return month;
    }
    if (month === 12) {
      return 11;
    }
    return Math.max(0, Math.min(11, month));
  }
  const mStr = String(month).trim().toLowerCase();
  const monthNames = [
    'january', 'february', 'march', 'april', 'may', 'june',
    'july', 'august', 'september', 'october', 'november', 'december'
  ];
  const idx = monthNames.findIndex((m) => m.startsWith(mStr.slice(0, 3)));
  if (idx !== -1) return idx;

  const num = parseInt(mStr, 10);
  if (!isNaN(num) && num >= 1 && num <= 12) {
    return num - 1;
  }
  return new Date().getMonth();
}

/**
 * Returns the effective exit date (IST-normalized UTC-midnight Date) or null for active employees
 * or if the exit date falls after the queried window.
 */
export function getExitDate(
  employee: EmployeeWithLifecycle | null | undefined,
  lifecycleEvents?: any[],
  queriedWindowEnd?: Date | string
): Date | null {
  if (!employee) return null;

  const status = (employee.status || '').toLowerCase();
  if (status === 'active' || status === 'probation' || status === 'on_leave') {
    return null;
  }

  // Look for exit lifecycle event
  const events = lifecycleEvents || employee.lifecycleEvents || [];
  const exitEvent = events.find((e: any) =>
    ['resignation', 'termination', 'exit_clearance'].includes((e.eventType || '').toLowerCase())
  ) || events[0];

  let rawExitDate: Date | null = null;

  if (exitEvent) {
    let newVal: any = {};
    if (typeof exitEvent.newValue === 'object' && exitEvent.newValue !== null) {
      newVal = exitEvent.newValue;
    } else if (typeof exitEvent.newValue === 'string') {
      try {
        newVal = JSON.parse(exitEvent.newValue);
      } catch {
        newVal = {};
      }
    }

    const rawLastWorkingDate = newVal?.lastWorkingDate || (exitEvent as any).lastWorkingDate;
    if (rawLastWorkingDate) {
      rawExitDate = normalizeToISTMidnight(rawLastWorkingDate);
    } else {
      const rawEventDate = exitEvent.eventDate || exitEvent.effectiveDate || exitEvent.createdAt;
      if (rawEventDate) {
        rawExitDate = normalizeToISTMidnight(rawEventDate);
      }
    }
  }

  if (!rawExitDate) {
    // Legacy fallback: non-active row without lifecycle event
    if (!warnedLegacyEmployees.has(employee.id)) {
      warnedLegacyEmployees.add(employee.id);
      logger.warn(
        `[employmentWindow] Legacy non-active employee "${employee.employeeCode || employee.id}" has status "${employee.status}" but no lifecycle events. Falling back to updatedAt timestamp.`
      );
    }
    rawExitDate = normalizeToISTMidnight(employee.updatedAt || new Date());
  }

  if (queriedWindowEnd && rawExitDate) {
    const normEnd = normalizeToISTMidnight(queriedWindowEnd);
    if (normEnd && rawExitDate.getTime() > normEnd.getTime()) {
      return null;
    }
  }

  return rawExitDate;
}

/**
 * Returns full exit calculation metadata according to business rules
 */
export function resolveEmployeeExitInfo(employee: EmployeeWithLifecycle | null | undefined): EmployeeExitInfo {
  const status = (employee?.status || '').toLowerCase();
  if (!employee || status === 'active' || status === 'probation' || status === 'on_leave') {
    return {
      employeeId: employee?.id || '',
      employeeCode: employee?.employeeCode,
      status: employee?.status || 'active',
      isActive: true,
      rawExitDate: null,
      lastShownDate: null,
      exitMonth: null,
      exitYear: null,
      isLegacy: false,
    };
  }

  const events = employee.lifecycleEvents || [];
  const exitEvent = events.find((e) =>
    ['resignation', 'termination', 'exit_clearance'].includes((e.eventType || '').toLowerCase())
  ) || events[0];

  const newVal = typeof exitEvent?.newValue === 'object' && exitEvent?.newValue !== null
    ? (exitEvent.newValue as Record<string, any>)
    : {};

  const isTermination = status === 'terminated' || newVal.exitType === 'termination' || exitEvent?.eventType === 'termination';
  const isResignation = status === 'resigned' || newVal.exitType === 'resignation' || exitEvent?.eventType === 'resignation';
  const isLegacy = !exitEvent;

  let rawExitDate: Date | null = null;
  let lastShownDate: Date | null = null;

  const rawLastWorkingDateStr = newVal.lastWorkingDate || (exitEvent as any)?.lastWorkingDate;

  if (isLegacy) {
    if (!warnedLegacyEmployees.has(employee.id)) {
      warnedLegacyEmployees.add(employee.id);
      logger.warn(
        `[employmentWindow] Legacy non-active employee "${employee.employeeCode || employee.id}" status="${employee.status}" has no lifecycle event. Using updatedAt as exit date.`
      );
    }
    rawExitDate = normalizeToISTMidnight(employee.updatedAt || new Date())!;
  } else if (rawLastWorkingDateStr) {
    rawExitDate = normalizeToISTMidnight(rawLastWorkingDateStr)!;
  } else {
    const rawDate = exitEvent?.eventDate || exitEvent?.effectiveDate || exitEvent?.createdAt || employee.updatedAt;
    rawExitDate = normalizeToISTMidnight(rawDate || new Date())!;
  }

  if (isTermination) {
    // Terminated employee: shown up to and including termination month (i.e. last day of that month)
    const y = rawExitDate.getUTCFullYear();
    const m = rawExitDate.getUTCMonth();
    const lastDayOfMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    lastShownDate = new Date(Date.UTC(y, m, lastDayOfMonth, 0, 0, 0, 0));
  } else if (isResignation) {
    if (rawLastWorkingDateStr) {
      // If lastWorkingDate is set, that day is the last day shown (inclusive)
      lastShownDate = rawExitDate;
    } else {
      // If only eventDate exists, hide data from that date onward (the resign date itself is not shown)
      const prevDay = new Date(rawExitDate.getTime());
      prevDay.setUTCDate(prevDay.getUTCDate() - 1);
      lastShownDate = prevDay;
    }
  } else {
    // Other separated statuses
    lastShownDate = rawExitDate;
  }

  return {
    employeeId: employee.id,
    employeeCode: employee.employeeCode,
    status: employee.status,
    isActive: false,
    exitType: isTermination ? 'termination' : isResignation ? 'resignation' : 'other',
    rawExitDate,
    lastShownDate,
    exitMonth: rawExitDate.getUTCMonth(),
    exitYear: rawExitDate.getUTCFullYear(),
    isLegacy,
  };
}

/**
 * Evaluates whether the employee should have attendance/data on a specific IST calendar date
 */
export function isEmployedOn(
  employeeOrInfo: EmployeeWithLifecycle | EmployeeExitInfo | null | undefined,
  targetDate: Date | string
): boolean {
  if (!employeeOrInfo) return false;

  const info: EmployeeExitInfo = 'isActive' in employeeOrInfo
    ? employeeOrInfo
    : resolveEmployeeExitInfo(employeeOrInfo);

  if (info.isActive || !info.lastShownDate) {
    return true;
  }

  const normalizedTarget = normalizeToISTMidnight(targetDate);
  if (!normalizedTarget) return false;

  return normalizedTarget.getTime() <= info.lastShownDate.getTime();
}

export interface EmploymentWindowForMonth {
  firstPaidDay: number;
  lastPaidDay: number;
  employedDays: number;
  isEmployedInMonth: boolean;
  totalDaysInMonth: number;
  unworkedDays: number;
  isJoinMonth: boolean;
  isExitMonth: boolean;
  joinDate: Date | null;
  exitDate: Date | null;
}

/**
 * Calculates the exact employment and paid window for a specific month & year,
 * taking into account both joiningDate and exitDate.
 *
 * - Exit day is inclusive (the last paid day).
 * - Pre-joining days and post-exit days are unworked/unpaid days.
 */
export function getEmploymentWindowForMonth(
  employee: (EmployeeWithLifecycle & { joiningDate?: Date | string | null; dateOfJoining?: Date | string | null }) | null | undefined,
  month: string | number,
  year: number
): EmploymentWindowForMonth {
  const monthIdx = parseMonthToZeroIndex(month);
  const targetYear = Number(year);
  const totalDaysInMonth = new Date(Date.UTC(targetYear, monthIdx + 1, 0)).getUTCDate();
  const monthStart = new Date(Date.UTC(targetYear, monthIdx, 1, 0, 0, 0, 0));
  const monthEnd = new Date(Date.UTC(targetYear, monthIdx, totalDaysInMonth, 0, 0, 0, 0));

  const rawJoin = (employee as any)?.joiningDate || (employee as any)?.dateOfJoining;
  const joinDate = normalizeToISTMidnight(rawJoin);

  // If joined after this month
  if (joinDate && joinDate.getTime() > monthEnd.getTime()) {
    return {
      firstPaidDay: 1,
      lastPaidDay: 0,
      employedDays: 0,
      isEmployedInMonth: false,
      totalDaysInMonth,
      unworkedDays: totalDaysInMonth,
      isJoinMonth: false,
      isExitMonth: false,
      joinDate,
      exitDate: null,
    };
  }

  let joinDay = 1;
  let isJoinMonth = false;
  if (joinDate && joinDate.getTime() >= monthStart.getTime() && joinDate.getTime() <= monthEnd.getTime()) {
    joinDay = joinDate.getUTCDate();
    isJoinMonth = true;
  }

  const exitDate = getExitDate(employee, employee?.lifecycleEvents);

  // If exited prior to this month
  if (exitDate && exitDate.getTime() < monthStart.getTime()) {
    return {
      firstPaidDay: 1,
      lastPaidDay: 0,
      employedDays: 0,
      isEmployedInMonth: false,
      totalDaysInMonth,
      unworkedDays: totalDaysInMonth,
      isJoinMonth,
      isExitMonth: false,
      joinDate,
      exitDate,
    };
  }

  let exitDay = totalDaysInMonth;
  let isExitMonth = false;
  if (exitDate && exitDate.getTime() >= monthStart.getTime() && exitDate.getTime() <= monthEnd.getTime()) {
    exitDay = exitDate.getUTCDate();
    isExitMonth = true;
  }

  const firstPaidDay = joinDay;
  const lastPaidDay = exitDay;

  if (firstPaidDay > lastPaidDay) {
    return {
      firstPaidDay,
      lastPaidDay,
      employedDays: 0,
      isEmployedInMonth: false,
      totalDaysInMonth,
      unworkedDays: totalDaysInMonth,
      isJoinMonth,
      isExitMonth,
      joinDate,
      exitDate,
    };
  }

  const employedDays = lastPaidDay - firstPaidDay + 1;
  const unworkedDays = totalDaysInMonth - employedDays;

  return {
    firstPaidDay,
    lastPaidDay,
    employedDays,
    isEmployedInMonth: true,
    totalDaysInMonth,
    unworkedDays,
    isJoinMonth,
    isExitMonth,
    joinDate,
    exitDate,
  };
}

/**
 * Evaluates whether an employee should appear in monthly payroll or summary for month & year.
 * Terminated/Resigned: month <= exit month (exit month is still generated/prorated; later months excluded)
 */
export function isEmployedInMonth(
  employeeOrInfo: (EmployeeWithLifecycle & { joiningDate?: Date | string | null; dateOfJoining?: Date | string | null }) | EmployeeExitInfo | null | undefined,
  month: string | number,
  year: number
): boolean {
  if (!employeeOrInfo) return false;

  if ('isActive' in employeeOrInfo) {
    if (employeeOrInfo.isActive || employeeOrInfo.exitYear === null || employeeOrInfo.exitMonth === null) {
      return true;
    }
    const targetMonthIdx = parseMonthToZeroIndex(month);
    const targetYear = Number(year);
    if (targetYear < employeeOrInfo.exitYear) return true;
    if (targetYear > employeeOrInfo.exitYear) return false;
    return targetMonthIdx <= employeeOrInfo.exitMonth;
  }

  const window = getEmploymentWindowForMonth(employeeOrInfo, month, year);
  return window.isEmployedInMonth;
}

/**
 * Returns a Prisma WHERE clause fragment to query employees who could have data in [rangeStart, rangeEnd].
 * Active employees OR non-active employees whose updatedAt/effective exit might overlap the window.
 */
export function employedInRangeWhere(rangeStart: Date, rangeEnd: Date) {
  return {
    OR: [
      { status: { in: ['active', 'probation'] } },
      {
        status: { in: ['resigned', 'terminated', 'on_leave'] },
        updatedAt: { gte: rangeStart },
      },
    ],
  };
}
