import { isHolidayForEmployee } from './attendanceResolver.js';
import { isWeeklyOffForEmployee, getEmployeeWeeklyOffDay } from './weeklyOff.js';
import { computeProbationEndDate, isEmployeeOnProbation } from './probation.js';

export interface LeaveRequestRecord {
  id?: string;
  startDate: Date | string;
  endDate: Date | string;
  days: number;
  session?: string | null;
  status: string; // 'pending_substitute' | 'substitute_declined' | 'pending_manager' | 'pending_hr' | 'approved' | 'rejected' | 'cancelled'
  type?: string | null;
}

export interface HolidayRecord {
  date: Date | string;
  name?: string;
  branchId?: string | null;
  branchName?: string | null;
}

export interface EmployeeValidationInfo {
  id: string;
  employeeCode?: string | null;
  joiningDate?: Date | string | null;
  confirmationStatus?: string | null;
  probationEndDate?: Date | string | null;
  confirmedAt?: Date | string | null;
  branchId?: string | null;
  branch?: string | null;
  weeklyOff?: string | null;
  workingSite?: string | null;
  department?: string | null;
  master?: { weeklyOff?: string | null; workMode?: string | null } | null;
}

export interface BalanceValidationInfo {
  allocated: number;
  used: number;
  pending: number;
  remaining: number;
  monthlyAccrual?: number;
}

export interface ValidateLeaveInput {
  companyId: string;
  employee: EmployeeValidationInfo;
  type: string;
  startDate: string; // 'YYYY-MM-DD'
  endDate: string; // 'YYYY-MM-DD'
  session?: 'full' | 'first_half' | 'second_half' | 'start_half' | 'end_half' | 'both_half' | string;
  startSession?: 'full' | 'first_half' | 'second_half' | string;
  endSession?: 'full' | 'first_half' | 'second_half' | string;
  reason?: string;
  existingLeaves?: LeaveRequestRecord[];
  holidays?: HolidayRecord[];
  balance?: BalanceValidationInfo | null;
  monthlyAccrual?: number;
  sandwichPolicy?: 'block' | 'count_off_days';
  excludeRequestId?: string;
  acceptedCoverages?: Array<{ id: string; startDate: Date | string; endDate: Date | string; applicantName?: string }>;
  now?: Date;
}

export interface MonthBreakdownItem {
  workingDays: number;
  existingUsed: number;
  existingPending: number;
  totalAfterRequest: number;
  exceedsLimit: boolean;
}

export interface ValidateLeaveResult {
  valid: boolean;
  errorCode?:
    | 'PROBATION_NO_LEAVE'
    | 'PAST_LEAVE_WINDOW_EXCEEDED'
    | 'INVALID_DATE_RANGE'
    | 'NO_WORKING_DAYS_IN_RANGE'
    | 'OVERLAPPING_LEAVE'
    | 'SUBSTITUTE_COMMITMENT_CONFLICT'
    | 'MAX_CONSECUTIVE_DAYS_EXCEEDED'
    | 'MONTHLY_LEAVE_LIMIT_EXCEEDED'
    | 'SANDWICH_LEAVE_NOT_ALLOWED'
    | 'INSUFFICIENT_LEAVE_BALANCE';
  errorMessage?: string;
  isOutdoorDuty: boolean;
  isLwp: boolean;
  calendarDays?: number;
  computedDays: number;
  sandwichedOffDaysCount: number;
  sandwichedOffDays: string[];
  workingDates: string[];
  offDates: Array<{ date: string; reason: 'weekly_off' | 'holiday'; name?: string }>;
  monthBreakdown: Record<string, MonthBreakdownItem>;
  isAdvanceLeave?: boolean;
  monthsAhead?: number;
  projectedAccrual?: number;
  effectiveRemaining?: number;
}

/**
 * Format a Date or date string to 'YYYY-MM-DD'
 */
export function toISODateStr(d: Date | string): string {
  if (typeof d === 'string') {
    return d.split('T')[0];
  }
  return d.toISOString().split('T')[0];
}

/**
 * Add or subtract days from a 'YYYY-MM-DD' string
 */
export function addDaysStr(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().split('T')[0];
}

/**
 * Helper to identify whether a leave type represents Leave Without Pay (LWP / LOP).
 */
export function isLeaveWithoutPay(type?: string | null): boolean {
  if (!type) return false;
  const t = type.trim().toLowerCase();
  return (
    t.includes('without pay') ||
    t.includes('unpaid') ||
    t === 'lwp' ||
    t.includes('(lwp)') ||
    t.includes('loss of pay') ||
    t === 'lop' ||
    t.includes('(lop)')
  );
}

/**
 * Legacy Sunday checker - kept for backwards compatibility.
 * Prefer `isWeeklyOffForEmployee` for per-employee weekly off resolution.
 */
export function isSundayStr(dateStr: string): boolean {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  return d.getUTCDay() === 0;
}

/**
 * Pure function: validate a leave request against CMK policy.
 */
export function validateLeaveRequest(input: ValidateLeaveInput): ValidateLeaveResult {
  const {
    employee,
    type,
    startDate,
    endDate,
    session = 'full',
    startSession,
    endSession,
    existingLeaves = [],
    holidays = [],
    balance,
    sandwichPolicy = 'block',
    excludeRequestId,
    now = new Date(),
  } = input;

  const isOutdoorDuty =
    (type || '').toLowerCase().includes('outdoor') ||
    (type || '').trim().toUpperCase() === 'OD';
  const isLwp = isLeaveWithoutPay(type);

  const defaultResult: ValidateLeaveResult = {
    valid: true,
    isOutdoorDuty,
    isLwp,
    computedDays: 0,
    sandwichedOffDaysCount: 0,
    sandwichedOffDays: [],
    workingDates: [],
    offDates: [],
    monthBreakdown: {},
  };

  // 1. Date range check
  if (!startDate || !endDate || endDate < startDate) {
    return {
      ...defaultResult,
      valid: false,
      errorCode: 'INVALID_DATE_RANGE',
      errorMessage: 'End date cannot be earlier than start date.',
    };
  }

  // Past leave application window check:
  // Employees are allowed to apply for leave for up to 7 days in the past (7-day window period for missed leaves).
  const todayISTStr = toISODateStr(input.now || new Date());
  const minAllowedPastDate = addDaysStr(todayISTStr, -7);
  if (startDate < minAllowedPastDate) {
    return {
      ...defaultResult,
      valid: false,
      errorCode: 'PAST_LEAVE_WINDOW_EXCEEDED',
      errorMessage: `Leaves can only be applied up to 7 days in the past (earliest allowed date: ${minAllowedPastDate}). Past leave window has expired.`,
    };
  }

  // Calculate calendar days
  const startD = new Date(`${startDate}T00:00:00.000Z`);
  const endD = new Date(`${endDate}T00:00:00.000Z`);
  const calendarDays = Math.round((endD.getTime() - startD.getTime()) / (1000 * 3600 * 24)) + 1;
  defaultResult.calendarDays = calendarDays;

  // 2. Maximum consecutive calendar days for Paid Leave:
  // Paid leave applications are strictly capped at 3 consecutive calendar days.
  // Leave Without Pay (LWP) and Outdoor Duty (OD) are exempt from this limit.
  if (!isOutdoorDuty && !isLwp) {
    if (calendarDays > 3) {
      return {
        ...defaultResult,
        valid: false,
        errorCode: 'MAX_CONSECUTIVE_DAYS_EXCEEDED',
        errorMessage: `Paid leave applications cannot exceed 3 consecutive calendar days (requested: ${calendarDays} days). For longer leaves, please apply for Leave Without Pay (LWP).`,
      };
    }
  }

  // 3. Probation rule: probationary employees (including auto 3-month probation from joiningDate) cannot take paid leaves.
  // LWP and Outdoor Duty are permitted on probation.
  if (isEmployeeOnProbation(employee, now) && !isOutdoorDuty && !isLwp) {
    const resolvedEnd = employee.probationEndDate
      ? employee.probationEndDate
      : employee.joiningDate
      ? computeProbationEndDate(employee.joiningDate)
      : null;
    const endDateStr = resolvedEnd
      ? toISODateStr(resolvedEnd)
      : 'probation period completion';
    return {
      ...defaultResult,
      valid: false,
      errorCode: 'PROBATION_NO_LEAVE',
      errorMessage: `Employees on probation are not eligible for paid leave until 3-month probation completion (${endDateStr}). Outdoor Duty (OD) and Leave Without Pay (LWP) are permitted.`,
    };
  }

  // Build helper sets for holidays and weekly offs
  const holidayDateMap = new Map<string, HolidayRecord>();
  for (const h of holidays) {
    if (isHolidayForEmployee(h, employee)) {
      holidayDateMap.set(toISODateStr(h.date), h);
    }
  }

  // Helper function to check if a specific date is an off-day (employee-specific weekly off or holiday)
  const isOffDay = (dateStr: string): { isOff: boolean; reason?: 'weekly_off' | 'holiday'; name?: string } => {
    if (isWeeklyOffForEmployee(dateStr, employee)) {
      const offName = getEmployeeWeeklyOffDay(employee);
      return { isOff: true, reason: 'weekly_off', name: `${offName} Weekly Off` };
    }
    const hol = holidayDateMap.get(dateStr);
    if (hol) {
      return { isOff: true, reason: 'holiday', name: hol.name || 'Public Holiday' };
    }
    return { isOff: false };
  };

  // 4. Classify all dates in the requested range
  const workingDates: string[] = [];
  const offDates: Array<{ date: string; reason: 'weekly_off' | 'holiday'; name?: string }> = [];

  let curStr = startDate;
  while (curStr <= endDate) {
    const offCheck = isOffDay(curStr);
    if (offCheck.isOff) {
      offDates.push({ date: curStr, reason: offCheck.reason!, name: offCheck.name });
    } else {
      workingDates.push(curStr);
    }
    curStr = addDaysStr(curStr, 1);
  }

  // If no working days in range
  if (workingDates.length === 0) {
    return {
      ...defaultResult,
      valid: false,
      workingDates,
      offDates,
      errorCode: 'NO_WORKING_DAYS_IN_RANGE',
      errorMessage: 'The selected date range contains only weekly offs or public holidays. No leave deduction is required.',
    };
  }

  // 5. Overlap check against existing active leaves (pending or approved)
  const activeExistingLeaves = existingLeaves.filter((l) => {
    if (excludeRequestId && l.id === excludeRequestId) return false;
    return ['pending_substitute', 'pending_manager', 'pending_hr', 'approved'].includes(l.status);
  });

  // Map of existing leave days: dateStr -> LeaveRequestRecord
  const existingLeaveDayMap = new Map<string, LeaveRequestRecord>();
  for (const el of activeExistingLeaves) {
    let dStr = toISODateStr(el.startDate);
    const elEnd = toISODateStr(el.endDate);
    while (dStr <= elEnd) {
      existingLeaveDayMap.set(dStr, el);
      dStr = addDaysStr(dStr, 1);
    }
  }

  for (const wDate of workingDates) {
    const overlap = existingLeaveDayMap.get(wDate);
    if (overlap) {
      const oStart = toISODateStr(overlap.startDate);
      const oEnd = toISODateStr(overlap.endDate);
      const st = overlap.status.replace('_', ' ');
      return {
        ...defaultResult,
        valid: false,
        workingDates,
        offDates,
        errorCode: 'OVERLAPPING_LEAVE',
        errorMessage: `You already have an active leave request (${st}) from ${oStart} to ${oEnd} overlapping ${wDate}.`,
      };
    }
  }

  // 5b. Substitute commitment conflict check: employee cannot apply for leave if they already agreed to cover a colleague
  if (input.acceptedCoverages && input.acceptedCoverages.length > 0) {
    for (const cov of input.acceptedCoverages) {
      const cStart = toISODateStr(cov.startDate);
      const cEnd = toISODateStr(cov.endDate);
      for (const wDate of workingDates) {
        if (wDate >= cStart && wDate <= cEnd) {
          return {
            ...defaultResult,
            valid: false,
            workingDates,
            offDates,
            errorCode: 'SUBSTITUTE_COMMITMENT_CONFLICT',
            errorMessage: `You have already agreed to cover as a substitute for ${cov.applicantName || 'a colleague'} from ${cStart} to ${cEnd}. You cannot apply for leave during your coverage commitment.`,
          };
        }
      }
    }
  }

  // 6. Sandwich Leave Detection (Applies only to regular paid leaves, not Outdoor Duty or LWP)
  const sandwichedOffDays: string[] = [];
  if (!isOutdoorDuty && !isLwp) {
    // Helper to check if a working day is on leave (either in current request OR in existing active leave)
    const isDayOnLeave = (dateStr: string): boolean => {
      if (workingDates.includes(dateStr)) return true;
      const el = existingLeaveDayMap.get(dateStr);
      if (el) {
        // Exclude OD existing leaves from regular leave sandwich
        const isElOd = (el.type || '').toLowerCase().includes('outdoor') || (el.type || '').trim().toUpperCase() === 'OD';
        return !isElOd;
      }
      return false;
    };

    // Find all contiguous off-day blocks that touch or are contained in the range
    // Look from 7 days before startDate to 7 days after endDate
    const searchStart = addDaysStr(startDate, -7);
    const searchEnd = addDaysStr(endDate, 7);

    let inspectDate = searchStart;
    while (inspectDate <= searchEnd) {
      if (isOffDay(inspectDate).isOff) {
        // Start of an off-day block
        const offBlock: string[] = [];
        while (inspectDate <= searchEnd && isOffDay(inspectDate).isOff) {
          offBlock.push(inspectDate);
          inspectDate = addDaysStr(inspectDate, 1);
        }

        // Now inspect the immediate working day before offBlock
        let prevWorkingDate = addDaysStr(offBlock[0], -1);
        while (isOffDay(prevWorkingDate).isOff && prevWorkingDate >= searchStart) {
          prevWorkingDate = addDaysStr(prevWorkingDate, -1);
        }

        // And the immediate working day after offBlock
        let nextWorkingDate = offBlock[offBlock.length - 1];
        nextWorkingDate = addDaysStr(nextWorkingDate, 1);
        while (isOffDay(nextWorkingDate).isOff && nextWorkingDate <= searchEnd) {
          nextWorkingDate = addDaysStr(nextWorkingDate, 1);
        }

        const prevIsLeave = isDayOnLeave(prevWorkingDate);
        const nextIsLeave = isDayOnLeave(nextWorkingDate);

        // A sandwich occurs if BOTH border working days are leave AND at least one border working day is part of THIS request
        const currentReqTouches = workingDates.includes(prevWorkingDate) || workingDates.includes(nextWorkingDate);

        if (prevIsLeave && nextIsLeave && currentReqTouches) {
          for (const d of offBlock) {
            if (!sandwichedOffDays.includes(d)) {
              sandwichedOffDays.push(d);
            }
          }
        }
      } else {
        inspectDate = addDaysStr(inspectDate, 1);
      }
    }

    if (sandwichedOffDays.length > 0) {
      if (sandwichPolicy === 'block') {
        const offListStr = sandwichedOffDays.join(', ');
        return {
          ...defaultResult,
          valid: false,
          workingDates,
          offDates,
          sandwichedOffDays,
          errorCode: 'SANDWICH_LEAVE_NOT_ALLOWED',
          errorMessage: `Sandwich leave is not permitted by company policy. Your request surrounds non-working day(s) (${offListStr}) with leave days. Please adjust your dates or apply for separate leaves.`,
        };
      }
    }
  }

  // 7. Compute total leave days (supports single-day 0.5 and multi-day 1.5, 2.5, etc.)
  let baseWorkingDays = workingDates.length;
  const isSingleHalf =
    workingDates.length === 1 &&
    (session === 'first_half' ||
      session === 'second_half' ||
      (Boolean(startSession) && startSession !== 'full') ||
      (Boolean(endSession) && endSession !== 'full'));
  const hasStartHalf =
    workingDates.length >= 2 &&
    (session === 'start_half' ||
      session === 'both_half' ||
      (Boolean(startSession) && startSession !== 'full'));
  const hasEndHalf =
    workingDates.length >= 2 &&
    (session === 'end_half' ||
      session === 'both_half' ||
      (Boolean(endSession) && endSession !== 'full'));

  if (isSingleHalf) {
    baseWorkingDays = 0.5;
  } else if (workingDates.length >= 2) {
    baseWorkingDays = Math.max(0.5, workingDates.length - (hasStartHalf ? 0.5 : 0) - (hasEndHalf ? 0.5 : 0));
  }

  const sandwichedOffDaysCount = sandwichPolicy === 'count_off_days' ? sandwichedOffDays.length : 0;
  const computedDays = Math.round((baseWorkingDays + sandwichedOffDaysCount) * 10) / 10;

  // 8. Monthly Cap Check (Calendar Month)
  // Outdoor Duty and Leave Without Pay (LWP) are exempt from the 3-day monthly cap
  const monthBreakdown: Record<string, MonthBreakdownItem> = {};

  if (!isOutdoorDuty && !isLwp) {
    // Map requested days to their calendar months (YYYY-MM)
    const requestDaysPerMonth: Record<string, number> = {};
    workingDates.forEach((wDate, idx) => {
      const mKey = wDate.substring(0, 7);
      let dayFactor = 1.0;
      if (isSingleHalf) {
        dayFactor = 0.5;
      } else if (workingDates.length >= 2) {
        if ((idx === 0 && hasStartHalf) || (idx === workingDates.length - 1 && hasEndHalf)) {
          dayFactor = 0.5;
        }
      }
      requestDaysPerMonth[mKey] = (requestDaysPerMonth[mKey] || 0) + dayFactor;
    });

    if (sandwichPolicy === 'count_off_days') {
      for (const sDate of sandwichedOffDays) {
        const mKey = sDate.substring(0, 7);
        requestDaysPerMonth[mKey] = (requestDaysPerMonth[mKey] || 0) + 1.0;
      }
    }

    // Now calculate existing leaves in these months
    for (const mKey of Object.keys(requestDaysPerMonth)) {
      const reqDays = requestDaysPerMonth[mKey];
      let existingUsed = 0;
      let existingPending = 0;

      for (const el of activeExistingLeaves) {
        // Skip OD and LWP
        const isElOd = (el.type || '').toLowerCase().includes('outdoor') || (el.type || '').trim().toUpperCase() === 'OD';
        const isElLwp = isLeaveWithoutPay(el.type);
        if (isElOd || isElLwp) continue;

        // Collect working dates of this existing leave to handle start_half / end_half / both_half accurately
        const elWorkingDates: string[] = [];
        let d = toISODateStr(el.startDate);
        const elEnd = toISODateStr(el.endDate);
        while (d <= elEnd) {
          if (!isOffDay(d).isOff) {
            elWorkingDates.push(d);
          }
          d = addDaysStr(d, 1);
        }

        const elSingleHalf =
          elWorkingDates.length <= 1 &&
          (el.days === 0.5 || el.session === 'first_half' || el.session === 'second_half');
        const elStartHalf =
          elWorkingDates.length >= 2 &&
          (el.session === 'start_half' || el.session === 'both_half');
        const elEndHalf =
          elWorkingDates.length >= 2 &&
          (el.session === 'end_half' || el.session === 'both_half');

        elWorkingDates.forEach((wD, wIdx) => {
          if (!wD.startsWith(mKey)) return;
          let factor = 1.0;
          if (elSingleHalf) {
            factor = 0.5;
          } else if (elWorkingDates.length >= 2) {
            if ((wIdx === 0 && elStartHalf) || (wIdx === elWorkingDates.length - 1 && elEndHalf)) {
              factor = 0.5;
            }
          }
          if (el.status === 'approved') {
            existingUsed += factor;
          } else {
            existingPending += factor;
          }
        });
      }

      const totalAfterRequest = Math.round((existingUsed + existingPending + reqDays) * 10) / 10;
      const exceedsLimit = totalAfterRequest > 3.0;

      monthBreakdown[mKey] = {
        workingDays: reqDays,
        existingUsed,
        existingPending,
        totalAfterRequest,
        exceedsLimit,
      };

      if (exceedsLimit) {
        return {
          ...defaultResult,
          valid: false,
          computedDays,
          sandwichedOffDaysCount,
          sandwichedOffDays,
          workingDates,
          offDates,
          monthBreakdown,
          errorCode: 'MONTHLY_LEAVE_LIMIT_EXCEEDED',
          errorMessage: `Monthly leave limit exceeded for ${mKey}. Employees can take at most 3 paid leave days in any calendar month (Used: ${existingUsed}, Pending: ${existingPending}, Requested: ${reqDays}, Total: ${totalAfterRequest} > 3.0). For additional days, please apply for Leave Without Pay (LWP).`,
        };
      }
    }
  }

  // 9. Balance Sufficiency Check (Outdoor Duty and LWP do not consume paid leave balance)
  // For advance leaves in upcoming months, account for projected future monthly accrual (1.5 days/month)
  if (!isOutdoorDuty && !isLwp && balance) {
    const startY = parseInt(startDate.substring(0, 4), 10);
    const startM = parseInt(startDate.substring(5, 7), 10);
    const todayY = parseInt(todayISTStr.substring(0, 4), 10);
    const todayM = parseInt(todayISTStr.substring(5, 7), 10);
    const monthsAhead = Math.max(0, (startY - todayY) * 12 + (startM - todayM));

    const accrualRate = input.monthlyAccrual ?? balance.monthlyAccrual ?? 1.5;
    const projectedAccrual = monthsAhead > 0 ? Math.round(monthsAhead * accrualRate * 10) / 10 : 0;
    const effectiveRemaining = Math.round((balance.remaining + projectedAccrual) * 10) / 10;

    defaultResult.isAdvanceLeave = monthsAhead > 0;
    defaultResult.monthsAhead = monthsAhead;
    defaultResult.projectedAccrual = projectedAccrual;
    defaultResult.effectiveRemaining = effectiveRemaining;

    if (computedDays > effectiveRemaining) {
      const monthLabel = startDate.substring(0, 7);
      const advanceNote =
        monthsAhead > 0
          ? ` (including projected future accrual of +${projectedAccrual}d for ${monthsAhead} month(s) ahead)`
          : '';
      return {
        ...defaultResult,
        valid: false,
        computedDays,
        sandwichedOffDaysCount,
        sandwichedOffDays,
        workingDates,
        offDates,
        monthBreakdown,
        isAdvanceLeave: monthsAhead > 0,
        monthsAhead,
        projectedAccrual,
        effectiveRemaining,
        errorCode: 'INSUFFICIENT_LEAVE_BALANCE',
        errorMessage: `Insufficient leave balance for ${monthLabel}. You are requesting ${computedDays} day(s), but only have ${effectiveRemaining} day(s) available${advanceNote}.`,
      };
    }
  }

  return {
    ...defaultResult,
    valid: true,
    isOutdoorDuty,
    isLwp,
    computedDays,
    sandwichedOffDaysCount,
    sandwichedOffDays,
    workingDates,
    offDates,
    monthBreakdown,
  };
}
