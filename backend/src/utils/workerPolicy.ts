import {
  ApprovedPermissionForDay,
  evaluatePunchStatus,
  extractTotalProductiveMinutesFromRow,
  getISTDate,
  getISTDateString,
  isHolidayForEmployee,
  isOutdoorDutyRow,
  resolveEmployeeShift,
} from './attendanceResolver.js';
import { getEmploymentWindowForMonth, normalizeToISTMidnight } from './employmentWindow.js';
import { isLeaveWithoutPay } from './leaveValidator.js';
import { isWeeklyOffForEmployee } from './weeklyOff.js';
import { PayrollConfigService } from '../services/payrollConfig.service.js';

export type WorkerPayType = 'monthly' | 'daily_wage';
export type WorkerPayTypeSource = 'auto' | 'manual';
export type WorkerPresentOnHolidayPolicy = 'pay_wage' | 'unpaid_holiday';
export type WorkerLatePenaltyMode = 'every_n_lates' | 'per_late' | 'none';
export type WorkerLateHandlingOverride = 'present' | 'half_day' | 'every_n_lates' | 'company_default';

export interface WorkerLatePenaltyPolicy {
  mode: WorkerLatePenaltyMode;
  n: number;
  penaltyDays: number;
}

export interface CompanyWorkerPolicy {
  WORKER_JOB_ROLES: string[];
  WORKER_PRESENT_ON_HOLIDAY: WorkerPresentOnHolidayPolicy;
  WORKER_WEEKLY_OFF_PAID: boolean;
  WORKER_PAY_WEEKLY_OFF_WORK: boolean;
  WORKER_PAID_LEAVE: boolean;
  WORKER_LATE_PENALTY: WorkerLatePenaltyPolicy;
  WORKER_LATE_POLICY_CONFIRMED: boolean;
  WORKER_DEFAULT_APPLY_PF: boolean;
  WORKER_DEFAULT_APPLY_ESIC: boolean;
  WORKER_DEFAULT_APPLY_PT: boolean;
}

export const DEFAULT_WORKER_POLICY: CompanyWorkerPolicy = {
  WORKER_JOB_ROLES: ['Worker'],
  WORKER_PRESENT_ON_HOLIDAY: 'pay_wage',
  WORKER_WEEKLY_OFF_PAID: false,
  WORKER_PAY_WEEKLY_OFF_WORK: true,
  WORKER_PAID_LEAVE: false,
  WORKER_LATE_PENALTY: { mode: 'every_n_lates', n: 3, penaltyDays: 0.5 },
  WORKER_LATE_POLICY_CONFIRMED: false,
  WORKER_DEFAULT_APPLY_PF: false,
  WORKER_DEFAULT_APPLY_ESIC: false,
  WORKER_DEFAULT_APPLY_PT: false,
};

export const MAX_DAILY_WAGE_RATE = 100000;

export function getCurrentISTPeriodKey(clock: Date = new Date()): string {
  const istStr = getISTDateString(clock); // YYYY-MM-DD
  return istStr.slice(0, 7);
}

export function getPreviousPeriodKey(periodKey: string): string {
  const [yStr, mStr] = periodKey.split('-');
  const y = parseInt(yStr, 10);
  const m = parseInt(mStr, 10);
  if (isNaN(y) || isNaN(m)) return getCurrentISTPeriodKey();
  if (m === 1) return `${y - 1}-12`;
  return `${y}-${String(m - 1).padStart(2, '0')}`;
}

export function getNextPeriodKey(periodKey: string): string {
  const [yStr, mStr] = periodKey.split('-');
  const y = parseInt(yStr, 10);
  const m = parseInt(mStr, 10);
  if (isNaN(y) || isNaN(m)) return getCurrentISTPeriodKey();
  if (m === 12) return `${y + 1}-01`;
  return `${y}-${String(m + 1).padStart(2, '0')}`;
}

const MONTH_NAMES_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function formatPeriodKeyToMonthLabel(periodKey: string): string {
  const [yStr, mStr] = periodKey.split('-');
  const y = parseInt(yStr, 10);
  const m = parseInt(mStr, 10);
  if (isNaN(y) || isNaN(m) || m < 1 || m > 12) return periodKey;
  return `${MONTH_NAMES_FULL[m - 1]} ${y}`;
}

export function normalizeRoleToken(role?: string | null): string {
  if (!role || typeof role !== 'string') return '';
  return role.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function toSingularRoleToken(normalized: string): string {
  if (normalized.length > 3 && normalized.endsWith('s') && !normalized.endsWith('ss')) {
    return normalized.slice(0, -1);
  }
  return normalized;
}

/**
 * Matches an Employee.designation against configured WORKER_JOB_ROLES
 * case-insensitively after trimming and normalizing singular/plural forms.
 */
export function doesDesignationMatchWorkerRoles(
  designation?: string | null,
  workerRoles: string[] = DEFAULT_WORKER_POLICY.WORKER_JOB_ROLES
): boolean {
  const normDes = normalizeRoleToken(designation);
  if (!normDes) return false;
  const singularDes = toSingularRoleToken(normDes);

  const roles = Array.isArray(workerRoles) && workerRoles.length > 0
    ? workerRoles
    : DEFAULT_WORKER_POLICY.WORKER_JOB_ROLES;

  for (const r of roles) {
    const normRole = normalizeRoleToken(r);
    if (!normRole) continue;
    const singularRole = toSingularRoleToken(normRole);
    if (normDes === normRole || singularDes === singularRole) {
      return true;
    }
  }
  return false;
}

/**
 * Resolves employee pay type for a target YYYY-MM period using EmployeePayTypeHistory
 * (latest row with effectiveFromMonth <= periodKey), falling back to Employee.payType.
 */
export function resolveEffectivePayTypeForMonth(
  employee: {
    payType?: string | null;
    payTypeSource?: string | null;
    payTypeHistories?: Array<{
      payType: string;
      effectiveFromMonth: string;
      createdAt?: Date | string;
    }>;
  },
  periodKey: string
): WorkerPayType {
  const histories = employee.payTypeHistories;
  if (Array.isArray(histories) && histories.length > 0) {
    const matching = histories
      .filter((h) => h.effectiveFromMonth && h.effectiveFromMonth <= periodKey)
      .sort((a, b) => {
        const cmp = b.effectiveFromMonth.localeCompare(a.effectiveFromMonth);
        if (cmp !== 0) return cmp;
        const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return tB - tA;
      });
    if (matching.length > 0) {
      return matching[0].payType === 'daily_wage' ? 'daily_wage' : 'monthly';
    }
  }
  return employee.payType === 'daily_wage' ? 'daily_wage' : 'monthly';
}

export interface DailyWageDeductionItem {
  code: 'pf' | 'esic' | 'pt' | 'diwali_bonus' | 'loan_emi';
  label: string;
  amount: number;
  basis?: string;
}

export interface DailyWageWarningItem {
  code:
    | 'MISSING_WAGE'
    | 'INVALID_WAGE'
    | 'MISSED_PUNCH_OUT'
    | 'MONTH_IN_PROGRESS'
    | 'PENDING_REGULARIZATION'
    | 'UNRESOLVED_LATE_POLICY';
  message: string;
  dates?: string[];
}

export interface DailyWageDayLog {
  date: string;
  classification:
    | 'present'
    | 'late'
    | 'half_day'
    | 'outdoor_duty'
    | 'worked_on_holiday'
    | 'worked_on_weekly_off'
    | 'holiday'
    | 'weekly_off'
    | 'on_leave'
    | 'absent'
    | 'upcoming'
    | 'not_employed';
  credit: number;
  missedPunchOut?: boolean;
  lateClearedByPermission?: boolean;
  note?: string;
}

export interface DailyWageBreakdown {
  present: number;
  late: number;
  lateMarks: number;
  lateClearedByPermission: number;
  latePenaltyDays: number;
  latePenaltyMode: WorkerLatePenaltyMode;
  latePenaltyN: number;
  latePenaltyPerCut: number;
  halfDays: number;
  outdoorDuty: number;
  holidays: number; // unpaid holidays count
  workedOnHoliday: number;
  weeklyOffs: number;
  workedOnWeeklyOff: number;
  leave: number;
  paidLeave: number;
  absent: number;
  upcomingDays: number;
  employedDays: number;
  totalDaysInMonth: number;
  missedPunchOut: number;
  missedPunchOutDates: string[];
  workedOnHolidayDates: string[];
  workedOnWeeklyOffDates: string[];
  lateDates: string[];
  policySnapshot: CompanyWorkerPolicy & {
    effectiveLateHandling: WorkerLateHandlingOverride;
  };
}

export interface PlannedLoanRecovery {
  loanId: string;
  monthlyEmi: number;
  effectiveBalance: number;
  recoveredAmount: number;
  status: 'recovered' | 'deferred' | 'skipped_zero_earned' | 'already_completed';
}

export interface DailyWageCalcResult {
  employeeId: string;
  employeeCode: string;
  periodKey: string;
  ratePerDay: number;
  wageMissing: boolean;
  canGenerate: boolean;
  dayCredits: number;
  paidDays: number;
  earned: number;
  pf: number;
  esic: number;
  pt: number;
  diwaliBonusDeduction: number;
  loanEmi: number;
  loanStatus: 'none' | 'recovered' | 'deferred' | 'zero_earned';
  plannedLoanRecoveries: PlannedLoanRecovery[];
  deductions: DailyWageDeductionItem[];
  totalDeductions: number;
  net: number;
  breakdown: DailyWageBreakdown;
  warnings: DailyWageWarningItem[];
  days: DailyWageDayLog[];
  isMonthInProgress: boolean;
}

export interface DailyWageCalcInput {
  employee: {
    id: string;
    employeeCode: string;
    joiningDate?: Date | string | null;
    status?: string | null;
    weeklyOff?: string | null;
    workingSite?: string | null;
    branch?: string | null;
    branchId?: string | null;
    branchRel?: any;
    master?: any;
    lifecycleEvents?: any[];
    shift?: string | null;
    shiftRel?: any;
    salaryStructure?: {
      pfApplicable?: boolean;
      esicApplicable?: boolean;
      ptApplicable?: boolean;
      diwaliBonusApplicable?: boolean;
    } | null;
  };
  periodKey: string; // 'YYYY-MM'
  attendanceRows: any[];
  holidays?: any[];
  weeklyOffRule?: boolean | ((emp: any, dateStr: string) => boolean);
  approvedLeaves?: any[];
  outdoorDuty?: any[];
  approvedPermissions?: Array<{
    date: Date | string;
    type: string;
    durationMinutes?: number | null;
    status?: string | null;
  }>;
  exitWindow?: {
    isEmployedInMonth: boolean;
    firstPaidDay: number;
    lastPaidDay: number;
    employedDays: number;
    totalDaysInMonth: number;
    joinDate: Date | null;
    exitDate: Date | null;
    isJoinMonth: boolean;
    isExitMonth: boolean;
  };
  ratePerDay: number | null | undefined;
  policy: CompanyWorkerPolicy;
  options?: {
    applyPf?: boolean | null;
    applyEsic?: boolean | null;
    applyPt?: boolean | null;
    applyDiwaliBonus?: boolean | null;
    recoverLoanEmi?: boolean | null;
    lateHandling?: WorkerLateHandlingOverride | null;
  } | null;
  loans?: Array<{
    id: string;
    monthlyEmi: number;
    balanceAmount: number;
    status?: string;
  }>;
  existingLoanRepaymentsByLoanId?: Map<string, { id: string; amount: number; status: string }>;
  statutoryFlags?: {
    pfApplicable?: boolean;
    esicApplicable?: boolean;
    ptApplicable?: boolean;
    diwaliBonusApplicable?: boolean;
  };
  clock?: Date;
}

function toISTDateKey(d: Date | string): string {
  return getISTDateString(d);
}

/**
 * Pure, side-effect-free calculation engine for daily-wage worker pay.
 * Walks each calendar day in the target YYYY-MM month inside the employment window,
 * evaluates precedence: real punch / OD > approved leave > holiday > weekly off > absent,
 * applies company/per-worker late penalty, computes statutory cuts on EARNED pay,
 * and caps loan EMI recovery at disposable earned amount.
 */
export function calculateDailyWagePay(input: DailyWageCalcInput): DailyWageCalcResult {
  const {
    employee,
    periodKey,
    attendanceRows = [],
    holidays = [],
    weeklyOffRule,
    approvedLeaves = [],
    outdoorDuty = [],
    approvedPermissions = [],
    exitWindow,
    ratePerDay,
    policy,
    options,
    loans = [],
    existingLoanRepaymentsByLoanId,
    statutoryFlags,
    clock = new Date(),
  } = input;

  const [yStr, mStr] = periodKey.split('-');
  const year = parseInt(yStr, 10);
  const monthIdx = parseInt(mStr, 10) - 1;
  const totalDaysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
  const empWindow = exitWindow || getEmploymentWindowForMonth({ ...employee, status: employee.status || 'active' }, monthIdx, year);
  const todayISTStr = getISTDateString(clock);
  const currentISTPeriod = todayISTStr.slice(0, 7);
  const isMonthInProgress = periodKey === currentISTPeriod;

  // Validate daily wage rate (never seed or guess)
  const numericRate = ratePerDay === null || ratePerDay === undefined ? NaN : Number(ratePerDay);
  const wageMissing = ratePerDay === null || ratePerDay === undefined || Number.isNaN(numericRate);
  const wageInvalid = !wageMissing && (numericRate <= 0 || numericRate > MAX_DAILY_WAGE_RATE);
  const effectiveRate = !wageMissing && !wageInvalid ? numericRate : 0;

  // Index attendance rows by IST date
  const attByDate = new Map<string, any>();
  for (const row of attendanceRows) {
    if (!row?.date) continue;
    const key = toISTDateKey(row.date);
    if (!attByDate.has(key)) {
      attByDate.set(key, row);
    }
  }

  // Index approved permissions by IST date
  const permsByDate = new Map<string, ApprovedPermissionForDay[]>();
  for (const perm of approvedPermissions) {
    if (!perm?.date) continue;
    if (perm.status && perm.status !== 'approved') continue;
    const key = toISTDateKey(perm.date);
    const list = permsByDate.get(key) || [];
    list.push({ type: perm.type, durationMinutes: perm.durationMinutes, status: perm.status || 'approved' });
    permsByDate.set(key, list);
  }

  // Index Outdoor Duty records by IST date
  const odDates = new Set<string>();
  for (const od of outdoorDuty) {
    if (!od?.date) continue;
    odDates.add(toISTDateKey(od.date));
  }

  // Expand approved leaves by IST date
  const leaveByDate = new Map<string, { type: string; days: number; isOd: boolean }>();
  for (const lv of approvedLeaves) {
    if (!lv?.startDate || !lv?.endDate) continue;
    if (lv.status && lv.status !== 'approved') continue;
    const typeStr = String(lv.type || '');
    const isOd = typeStr.toLowerCase().includes('outdoor') || typeStr.trim().toUpperCase() === 'OD';
    const perDay = typeof lv.days === 'number' && lv.days > 0 && lv.days < 1 ? lv.days : 1;
    const startStr = toISTDateKey(lv.startDate);
    const endStr = toISTDateKey(lv.endDate);
    const [sy, sm, sd] = startStr.split('-').map(Number);
    const [ey, em, ed] = endStr.split('-').map(Number);
    const cur = new Date(Date.UTC(sy, sm - 1, sd));
    const endDt = new Date(Date.UTC(ey, em - 1, ed));
    while (cur <= endDt) {
      const k = cur.toISOString().split('T')[0];
      if (k.startsWith(`${periodKey}-`)) {
        leaveByDate.set(k, { type: typeStr, days: perDay, isOd });
      }
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
  }

  // Index active holidays matching this employee's branch by IST date
  const holidayDates = new Set<string>();
  for (const hol of holidays) {
    if (!hol?.date) continue;
    if (hol.status && hol.status !== 'active') continue;
    if (isHolidayForEmployee(hol, employee)) {
      holidayDates.add(toISTDateKey(hol.date));
    }
  }

  const empShift = resolveEmployeeShift(employee.shiftRel, employee.shift);

  let present = 0;
  let late = 0;
  let lateMarks = 0;
  let lateClearedByPermission = 0;
  let halfDays = 0;
  let outdoorDutyCount = 0;
  let holidaysUnpaid = 0;
  let workedOnHoliday = 0;
  let weeklyOffs = 0;
  let workedOnWeeklyOff = 0;
  let leaveCount = 0;
  let paidLeaveCount = 0;
  let absentCount = 0;
  let upcomingDays = 0;
  let missedPunchOutCount = 0;
  let dayCredits = 0;

  const missedPunchOutDates: string[] = [];
  const workedOnHolidayDates: string[] = [];
  const workedOnWeeklyOffDates: string[] = [];
  const lateDates: string[] = [];
  const pendingRegDates: string[] = [];
  const days: DailyWageDayLog[] = [];

  for (let day = 1; day <= totalDaysInMonth; day++) {
    const dateStr = `${periodKey}-${String(day).padStart(2, '0')}`;
    const dt = new Date(Date.UTC(year, monthIdx, day, 0, 0, 0, 0));

    if (!empWindow.isEmployedInMonth || day < empWindow.firstPaidDay || day > empWindow.lastPaidDay) {
      days.push({ date: dateStr, classification: 'not_employed', credit: 0 });
      continue;
    }

    const att = attByDate.get(dateStr);
    const perms = permsByDate.get(dateStr) || [];
    const leaveInfo = leaveByDate.get(dateStr);
    const isHoliday = holidayDates.has(dateStr) || att?.status === 'holiday';
    const isWeeklyOff =
      typeof weeklyOffRule === 'function'
        ? weeklyOffRule(employee, dateStr)
        : typeof weeklyOffRule === 'boolean'
        ? weeklyOffRule
        : isWeeklyOffForEmployee(dt, employee);

    const hasPunchIn = Boolean(
      att?.punchIn &&
      String(att.punchIn).trim() !== '' &&
      !['—', '-', '--:--'].includes(String(att.punchIn).trim())
    );
    const hasPunchOut = Boolean(
      att?.punchOut &&
      String(att.punchOut).trim() !== '' &&
      !['—', '-', '--:--'].includes(String(att.punchOut).trim())
    );
    const rawStatus = String(att?.status || '').toLowerCase();
    const isPendingReg = att?.regularizationStatus === 'pending';
    const isApprovedReg = att?.regularizationStatus === 'approved';
    if (isPendingReg) {
      pendingRegDates.push(dateStr);
    }

    const isOd = Boolean(
      odDates.has(dateStr) ||
      leaveInfo?.isOd ||
      (att && isOutdoorDutyRow(att))
    );

    const hasWorkingStatus =
      ['present', 'late', 'half_day'].includes(rawStatus) && (!isPendingReg || hasPunchIn);
    const didRealWork = isOd || hasPunchIn || hasWorkingStatus || isApprovedReg;

    // Precedence 1: Real punch or Outdoor Duty
    if (didRealWork) {
      const hasMissedOut = Boolean(
        att &&
        !isOd &&
        (att.missedPunchOut === true || (hasPunchIn && !hasPunchOut && rawStatus !== 'absent'))
      );

      if (hasMissedOut) {
        missedPunchOutCount++;
        missedPunchOutDates.push(dateStr);
      }

      // Check holiday punch override first
      if (isHoliday && (hasPunchIn || hasWorkingStatus || isOd)) {
        if (policy.WORKER_PRESENT_ON_HOLIDAY === 'pay_wage') {
          let credit = 1;
          if (!hasMissedOut && rawStatus === 'half_day') {
            if (!hasPunchIn || att?.isManualOverride) {
              credit = 0.5;
            } else {
              const pEval = evaluatePunchStatus({
                punchIn: att.punchIn,
                punchOut: att.punchOut,
                shift: empShift,
                approvedPermissions: perms,
                totalProductiveMinutes: extractTotalProductiveMinutesFromRow(att),
              });
              if (pEval.isEarlyOut || pEval.isHalfHours) credit = 0.5;
            }
          }
          workedOnHoliday++;
          workedOnHolidayDates.push(dateStr);
          dayCredits += credit;
          days.push({
            date: dateStr,
            classification: 'worked_on_holiday',
            credit,
            missedPunchOut: hasMissedOut,
            note: 'Worked on holiday (paid 1x day wage)',
          });
        } else {
          holidaysUnpaid++;
          days.push({
            date: dateStr,
            classification: 'holiday',
            credit: 0,
            missedPunchOut: hasMissedOut,
            note: 'Holiday (unpaid per policy)',
          });
        }
        continue;
      }

      // Check weekly-off punch override next (real punch > weekly off)
      if (isWeeklyOff && !isHoliday && (hasPunchIn || hasWorkingStatus || isOd)) {
        if (policy.WORKER_PAY_WEEKLY_OFF_WORK) {
          let credit = 1;
          if (!hasMissedOut && rawStatus === 'half_day') {
            if (!hasPunchIn || att?.isManualOverride) {
              credit = 0.5;
            } else {
              const pEval = evaluatePunchStatus({
                punchIn: att.punchIn,
                punchOut: att.punchOut,
                shift: empShift,
                approvedPermissions: perms,
                totalProductiveMinutes: extractTotalProductiveMinutesFromRow(att),
              });
              if (pEval.isEarlyOut || pEval.isHalfHours) credit = 0.5;
            }
          }
          workedOnWeeklyOff++;
          workedOnWeeklyOffDates.push(dateStr);
          dayCredits += credit;
          days.push({
            date: dateStr,
            classification: 'worked_on_weekly_off',
            credit,
            missedPunchOut: hasMissedOut,
            note: 'Worked on weekly off',
          });
        } else {
          const woCredit = policy.WORKER_WEEKLY_OFF_PAID ? 1 : 0;
          weeklyOffs++;
          dayCredits += woCredit;
          days.push({
            date: dateStr,
            classification: 'weekly_off',
            credit: woCredit,
            missedPunchOut: hasMissedOut,
          });
        }
        continue;
      }

      // Outdoor Duty counts as Present (full day)
      if (isOd) {
        present++;
        outdoorDutyCount++;
        dayCredits += 1;
        days.push({ date: dateStr, classification: 'outdoor_duty', credit: 1 });
        continue;
      }

      // Missed punch-out counts as Present with HR warning
      if (hasMissedOut) {
        present++;
        dayCredits += 1;
        days.push({
          date: dateStr,
          classification: 'present',
          credit: 1,
          missedPunchOut: true,
          note: 'Missed punch-out (counted as present)',
        });
        continue;
      }

      const hasApprovedLatePerm = perms.some((p) => !p.status || (p.status === 'approved' && p.type === 'late_coming'));

      // Manual override or synthetic row without punchIn timestamps
      if (att?.isManualOverride || !hasPunchIn) {
        if (rawStatus === 'half_day') {
          halfDays++;
          dayCredits += 0.5;
          days.push({ date: dateStr, classification: 'half_day', credit: 0.5 });
        } else if (rawStatus === 'late') {
          if (hasApprovedLatePerm) {
            present++;
            lateClearedByPermission++;
            dayCredits += 1;
            days.push({
              date: dateStr,
              classification: 'present',
              credit: 1,
              lateClearedByPermission: true,
              note: 'Late cleared by approved 1-hr permission',
            });
          } else {
            late++;
            lateMarks++;
            lateDates.push(dateStr);
            dayCredits += 1;
            days.push({ date: dateStr, classification: 'late', credit: 1 });
          }
        } else {
          present++;
          dayCredits += 1;
          days.push({ date: dateStr, classification: 'present', credit: 1 });
        }
        continue;
      }

      // Timestamped punch evaluation via shared attendanceResolver rules (5 min grace + 1 hr permission)
      const pEval = evaluatePunchStatus({
        punchIn: att.punchIn,
        punchOut: att.punchOut,
        shift: empShift,
        approvedPermissions: perms,
        totalProductiveMinutes: extractTotalProductiveMinutesFromRow(att),
      });

      const isPureLateArrival =
        rawStatus === 'late' ||
        (rawStatus === 'half_day' && pEval.isLateIn && !pEval.isEarlyOut && !pEval.isHalfHours);

      if (isPureLateArrival) {
        if (pEval.lateGraceUsed || (rawStatus === 'late' && hasApprovedLatePerm && !pEval.isLateIn)) {
          present++;
          lateClearedByPermission++;
          dayCredits += 1;
          days.push({
            date: dateStr,
            classification: 'present',
            credit: 1,
            lateClearedByPermission: true,
            note: 'Late cleared by approved 1-hr permission',
          });
        } else {
          late++;
          lateMarks++;
          lateDates.push(dateStr);
          dayCredits += 1;
          days.push({ date: dateStr, classification: 'late', credit: 1 });
        }
      } else if (rawStatus === 'half_day' || pEval.status === 'half_day') {
        halfDays++;
        dayCredits += 0.5;
        days.push({ date: dateStr, classification: 'half_day', credit: 0.5 });
      } else {
        present++;
        dayCredits += 1;
        days.push({
          date: dateStr,
          classification: 'present',
          credit: 1,
          lateClearedByPermission: pEval.lateGraceUsed,
        });
      }
      continue;
    }

    // Precedence 2: Approved Leave (non-OD)
    if (leaveInfo || rawStatus === 'on_leave') {
      const lvFrac = leaveInfo?.days ?? 1;
      leaveCount += lvFrac;
      const isUnpaidType = leaveInfo ? isLeaveWithoutPay(leaveInfo.type) : false;
      if (policy.WORKER_PAID_LEAVE && !isUnpaidType) {
        paidLeaveCount += lvFrac;
        dayCredits += lvFrac;
        days.push({ date: dateStr, classification: 'on_leave', credit: lvFrac });
      } else {
        days.push({ date: dateStr, classification: 'on_leave', credit: 0 });
      }
      continue;
    }

    // Precedence 3: Active Holiday (unworked)
    if (isHoliday) {
      holidaysUnpaid++;
      days.push({ date: dateStr, classification: 'holiday', credit: 0 });
      continue;
    }

    // Precedence 4: Weekly Off (unworked)
    if (isWeeklyOff || rawStatus === 'weekly_off') {
      weeklyOffs++;
      const woCredit = policy.WORKER_WEEKLY_OFF_PAID ? 1 : 0;
      dayCredits += woCredit;
      days.push({ date: dateStr, classification: 'weekly_off', credit: woCredit });
      continue;
    }

    // Precedence 5: Elapsed unworked working day -> absent; future day -> upcoming
    if (dateStr > todayISTStr && rawStatus !== 'absent') {
      upcomingDays++;
      days.push({ date: dateStr, classification: 'upcoming', credit: 0 });
    } else {
      absentCount++;
      days.push({ date: dateStr, classification: 'absent', credit: 0 });
    }
  }

  // Evaluate Late Penalty mode (company policy + per-worker HR confirmation override)
  const effectiveLateHandling: WorkerLateHandlingOverride =
    options?.lateHandling || 'company_default';

  let penaltyMode: WorkerLatePenaltyMode = policy.WORKER_LATE_PENALTY?.mode || 'every_n_lates';
  let penaltyN = Math.max(1, Number(policy.WORKER_LATE_PENALTY?.n || 3));
  let penaltyPerCut = Math.max(0, Number(policy.WORKER_LATE_PENALTY?.penaltyDays ?? 0.5));

  if (effectiveLateHandling === 'present') {
    penaltyMode = 'none';
    penaltyPerCut = 0;
  } else if (effectiveLateHandling === 'half_day') {
    penaltyMode = 'per_late';
    penaltyN = 1;
    penaltyPerCut = 0.5;
  } else if (effectiveLateHandling === 'every_n_lates') {
    penaltyMode = 'every_n_lates';
  }

  let rawLatePenalty = 0;
  if (lateMarks > 0) {
    if (penaltyMode === 'every_n_lates') {
      rawLatePenalty = Math.floor(lateMarks / penaltyN) * penaltyPerCut;
    } else if (penaltyMode === 'per_late') {
      rawLatePenalty = lateMarks * penaltyPerCut;
    }
  }
  const latePenaltyDays = Math.round(rawLatePenalty * 100) / 100;

  const roundedCredits = Math.round(dayCredits * 100) / 100;
  const paidDays = Math.max(0, Math.round((roundedCredits - latePenaltyDays) * 100) / 100);
  const earned = Math.round(effectiveRate * paidDays);

  // Statutory toggles (WorkerPayrollOptions -> employee flags -> company defaults)
  const pfApplicable =
    options?.applyPf ?? statutoryFlags?.pfApplicable ?? policy.WORKER_DEFAULT_APPLY_PF;
  const esicApplicable =
    options?.applyEsic ?? statutoryFlags?.esicApplicable ?? policy.WORKER_DEFAULT_APPLY_ESIC;
  const ptApplicable =
    options?.applyPt ?? statutoryFlags?.ptApplicable ?? policy.WORKER_DEFAULT_APPLY_PT;
  const diwaliApplicable =
    options?.applyDiwaliBonus ?? statutoryFlags?.diwaliBonusApplicable ?? false;
  const recoverLoanEmi = options?.recoverLoanEmi ?? true;

  // Apply existing PayrollConfigService rules on EARNED amount
  const pf = pfApplicable ? PayrollConfigService.calculatePF(earned, true) : 0;
  const esic = esicApplicable ? PayrollConfigService.calculateESIC(earned, earned, true) : 0;
  const pt = ptApplicable ? PayrollConfigService.calculatePT(earned, true) : 0;
  const diwaliBonusDeduction = diwaliApplicable
    ? PayrollConfigService.calculateDiwaliBonusDeduction(earned)
    : 0;

  const deductions: DailyWageDeductionItem[] = [];
  if (pf > 0) {
    deductions.push({
      code: 'pf',
      label: 'Provident Fund (PF)',
      amount: pf,
      basis: earned >= 25000 ? 'Fixed ₹3,000 (Earned ≥ ₹25,000)' : '12% of Earned',
    });
  }
  if (esic > 0) {
    deductions.push({
      code: 'esic',
      label: 'ESIC (Employee 0.75%)',
      amount: esic,
      basis: '0.75% of Earned',
    });
  }
  if (pt > 0) {
    deductions.push({
      code: 'pt',
      label: 'Professional Tax (PT)',
      amount: pt,
      basis: 'Standard PT slab on Earned ≥ ₹12,000',
    });
  }
  if (diwaliBonusDeduction > 0) {
    deductions.push({
      code: 'diwali_bonus',
      label: 'Diwali Bonus Fund',
      amount: diwaliBonusDeduction,
      basis: '8.33% of Earned',
    });
  }

  // Loan recovery planning (idempotent with any already-recovered repayment in this period)
  const statutorySum = pf + esic + pt + diwaliBonusDeduction;
  let remainingDisposable = Math.max(0, earned - statutorySum);
  let loanEmi = 0;
  const plannedLoanRecoveries: PlannedLoanRecovery[] = [];
  let hasActiveLoan = false;
  let hasDeferredLoan = false;

  for (const loan of loans) {
    const existingRep = existingLoanRepaymentsByLoanId?.get(loan.id);
    const prevRecoveredForMonth =
      existingRep && existingRep.status === 'recovered' ? Number(existingRep.amount || 0) : 0;
    const effectiveBalance = Math.max(0, Number(loan.balanceAmount || 0) + prevRecoveredForMonth);

    if (effectiveBalance <= 0 && prevRecoveredForMonth <= 0) {
      plannedLoanRecoveries.push({
        loanId: loan.id,
        monthlyEmi: loan.monthlyEmi,
        effectiveBalance: 0,
        recoveredAmount: 0,
        status: 'already_completed',
      });
      continue;
    }

    hasActiveLoan = true;

    if (!recoverLoanEmi) {
      hasDeferredLoan = true;
      plannedLoanRecoveries.push({
        loanId: loan.id,
        monthlyEmi: loan.monthlyEmi,
        effectiveBalance,
        recoveredAmount: 0,
        status: 'deferred',
      });
      continue;
    }

    if (remainingDisposable <= 0) {
      plannedLoanRecoveries.push({
        loanId: loan.id,
        monthlyEmi: loan.monthlyEmi,
        effectiveBalance,
        recoveredAmount: 0,
        status: 'skipped_zero_earned',
      });
      continue;
    }

    const recover = Math.min(Number(loan.monthlyEmi || 0), effectiveBalance, remainingDisposable);
    loanEmi += recover;
    remainingDisposable = Math.max(0, remainingDisposable - recover);
    plannedLoanRecoveries.push({
      loanId: loan.id,
      monthlyEmi: loan.monthlyEmi,
      effectiveBalance,
      recoveredAmount: recover,
      status: recover > 0 ? 'recovered' : 'skipped_zero_earned',
    });
  }

  if (loanEmi > 0) {
    deductions.push({
      code: 'loan_emi',
      label: 'Loan / Advance EMI Recovery',
      amount: loanEmi,
      basis: 'Capped at earned amount after statutory deductions',
    });
  }

  const totalDeductions = statutorySum + loanEmi;
  const net = Math.max(0, earned - totalDeductions);

  const loanStatus: DailyWageCalcResult['loanStatus'] = !hasActiveLoan
    ? 'none'
    : hasDeferredLoan
    ? 'deferred'
    : loanEmi > 0
    ? 'recovered'
    : 'zero_earned';

  // Assemble HR warnings
  const warnings: DailyWageWarningItem[] = [];
  if (wageMissing) {
    warnings.push({
      code: 'MISSING_WAGE',
      message: `Daily wage missing for ${periodKey} — enter rate before generating payroll.`,
    });
  } else if (wageInvalid) {
    warnings.push({
      code: 'INVALID_WAGE',
      message: `Daily wage must be between ₹1 and ₹${MAX_DAILY_WAGE_RATE.toLocaleString('en-IN')}.`,
    });
  }
  if (missedPunchOutDates.length > 0) {
    warnings.push({
      code: 'MISSED_PUNCH_OUT',
      message: `${missedPunchOutDates.length} day(s) have punch-in with missed punch-out (counted as present).`,
      dates: missedPunchOutDates,
    });
  }
  if (pendingRegDates.length > 0) {
    warnings.push({
      code: 'PENDING_REGULARIZATION',
      message: `${pendingRegDates.length} pending attendance regularization request(s).`,
      dates: pendingRegDates,
    });
  }
  if (isMonthInProgress) {
    warnings.push({
      code: 'MONTH_IN_PROGRESS',
      message: `Month in progress (calculated through ${todayISTStr}).`,
    });
  }
  if (lateMarks > 0 && !policy.WORKER_LATE_POLICY_CONFIRMED && effectiveLateHandling === 'company_default') {
    warnings.push({
      code: 'UNRESOLVED_LATE_POLICY',
      message: `${lateMarks} late mark(s) found — HR confirmation recommended (Present vs Half-Day vs 3-late cut).`,
      dates: lateDates,
    });
  }

  return {
    employeeId: employee.id,
    employeeCode: employee.employeeCode,
    periodKey,
    ratePerDay: effectiveRate,
    wageMissing,
    canGenerate: !wageMissing && !wageInvalid,
    dayCredits: roundedCredits,
    paidDays,
    earned,
    pf,
    esic,
    pt,
    diwaliBonusDeduction,
    loanEmi,
    loanStatus,
    plannedLoanRecoveries,
    deductions,
    totalDeductions,
    net,
    breakdown: {
      present,
      late,
      lateMarks,
      lateClearedByPermission,
      latePenaltyDays,
      latePenaltyMode: penaltyMode,
      latePenaltyN: penaltyN,
      latePenaltyPerCut: penaltyPerCut,
      halfDays,
      outdoorDuty: outdoorDutyCount,
      holidays: holidaysUnpaid,
      workedOnHoliday,
      weeklyOffs,
      workedOnWeeklyOff,
      leave: leaveCount,
      paidLeave: paidLeaveCount,
      absent: absentCount,
      upcomingDays,
      employedDays: empWindow.employedDays,
      totalDaysInMonth,
      missedPunchOut: missedPunchOutCount,
      missedPunchOutDates,
      workedOnHolidayDates,
      workedOnWeeklyOffDates,
      lateDates,
      policySnapshot: {
        ...policy,
        effectiveLateHandling,
      },
    },
    warnings,
    days,
    isMonthInProgress,
  };
}
