export type WeekdayName =
  | 'Sunday'
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday';

export const WEEKDAY_MAP: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

export const INDEX_TO_WEEKDAY: WeekdayName[] = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export interface EmployeeWeeklyOffContext {
  id?: string;
  weeklyOff?: string | null;
  workingSite?: string | null;
  department?: string | null;
  branchId?: string | null;
  branch?: string | any | null;
  branchRel?: { weeklyOff?: string | null; name?: string | null; id?: string | null } | null;
  master?: { weeklyOff?: string | null; workMode?: string | null } | null;
}

/**
 * Authoritative resolver for employee weekly-off day name.
 * Rules:
 * 1. Explicit per-branch `employee.branchRel.weeklyOff` or `employee.branch.weeklyOff`.
 * 2. Explicit field on `employee.weeklyOff`.
 * 3. Explicit field on `employee.master.weeklyOff`.
 * 4. Classification from workingSite or department:
 *    - If workingSite is 'Office', weekly off is 'Sunday'.
 *    - If workingSite is 'Plant' or department is 'PRODUCTION', weekly off is 'Wednesday'.
 * 5. Default: 'Wednesday' for all remaining employees per business policy.
 */
export function getEmployeeWeeklyOffDay(emp?: EmployeeWeeklyOffContext | null): WeekdayName {
  if (!emp) return 'Wednesday';

  // 1. Explicit field on employee's branch (branchRel or branch object)
  const branchObj =
    emp.branchRel ||
    (typeof emp.branch === 'object' && emp.branch !== null ? (emp.branch as any) : null);
  if (branchObj?.weeklyOff && typeof branchObj.weeklyOff === 'string') {
    const cleaned = branchObj.weeklyOff.trim().toLowerCase();
    if (cleaned in WEEKDAY_MAP) {
      return (cleaned.charAt(0).toUpperCase() + cleaned.slice(1)) as WeekdayName;
    }
  }

  // 2. Explicit field on employee
  if (emp.weeklyOff && typeof emp.weeklyOff === 'string') {
    const cleaned = emp.weeklyOff.trim().toLowerCase();
    if (cleaned === 'sunday') return 'Sunday';
    if (cleaned === 'wednesday') return 'Wednesday';
    if (cleaned in WEEKDAY_MAP) {
      return (cleaned.charAt(0).toUpperCase() + cleaned.slice(1)) as WeekdayName;
    }
  }

  // 3. Explicit field on employee.master
  if (emp.master?.weeklyOff && typeof emp.master.weeklyOff === 'string') {
    const cleaned = emp.master.weeklyOff.trim().toLowerCase();
    if (cleaned === 'sunday') return 'Sunday';
    if (cleaned === 'wednesday') return 'Wednesday';
    if (cleaned in WEEKDAY_MAP) {
      return (cleaned.charAt(0).toUpperCase() + cleaned.slice(1)) as WeekdayName;
    }
  }

  // 4. Classification from workingSite or department
  const site = (emp.workingSite || '').trim().toLowerCase();
  const dept = (emp.department || '').trim().toLowerCase();

  if (site === 'office') {
    return 'Sunday';
  }

  if (site === 'plant' || dept === 'production') {
    return 'Wednesday';
  }

  // 5. Policy fallback default: Wednesday
  return 'Wednesday';
}

/**
 * Returns the numeric UTC day index (0 = Sunday, 1 = Monday ... 6 = Saturday) for an employee's weekly off
 */
export function getEmployeeWeeklyOffIndex(emp?: EmployeeWeeklyOffContext | null): number {
  const dayName = getEmployeeWeeklyOffDay(emp);
  return WEEKDAY_MAP[dayName.toLowerCase()] ?? 3;
}

/**
 * Determines whether a given date is the weekly off for an employee.
 * Supports Date objects or 'YYYY-MM-DD' ISO date strings.
 */
export function isWeeklyOffForEmployee(
  date: Date | string,
  emp?: EmployeeWeeklyOffContext | null
): boolean {
  const offIndex = getEmployeeWeeklyOffIndex(emp);
  let dayIndex: number;

  if (typeof date === 'string') {
    const datePart = date.split('T')[0];
    const [y, m, d] = datePart.split('-').map(Number);
    dayIndex = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  } else {
    dayIndex = date.getUTCDay();
  }

  return dayIndex === offIndex;
}

/**
 * Collects all dates in [startDate, endDate] that are weekly off days for this employee.
 */
export function getWeeklyOffDatesInRange(
  startDate: string,
  endDate: string,
  emp?: EmployeeWeeklyOffContext | null
): string[] {
  const offDates: string[] = [];
  let cur = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);

  while (cur <= end) {
    const dStr = cur.toISOString().split('T')[0];
    if (isWeeklyOffForEmployee(cur, emp)) {
      offDates.push(dStr);
    }
    cur.setUTCDate(cur.getUTCDate() + 1);
  }

  return offDates;
}

