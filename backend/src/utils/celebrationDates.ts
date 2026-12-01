/**
 * Pure date calculation utilities for upcoming celebrations (Birthdays, Work Anniversaries, Marriage Anniversaries).
 * Fully timezone-safe for IST (Asia/Kolkata), zero database dependencies.
 */

export interface IstDate {
  year: number;
  month: number; // 1-12
  day: number;   // 1-31
  dateStr: string; // YYYY-MM-DD
}

export interface NextOccurrenceResult {
  nextDate: string; // YYYY-MM-DD
  daysAway: number;
  targetYear: number;
  celebrationDay: number;
  celebrationMonth: number;
}

/**
 * Returns today's date in IST (Asia/Kolkata).
 */
export function getIstToday(now: Date = new Date()): IstDate {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = formatter.format(now).split('-');
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');

  return {
    year,
    month,
    day,
    dateStr: `${year}-${mm}-${dd}`,
  };
}

/**
 * Checks if a given year is a leap year.
 */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
}

/**
 * Computes the next occurrence of a month/day event relative to IST today.
 * Handles:
 * - December to January year rollover
 * - Feb 29 leap years (celebrated on Feb 28 in non-leap years)
 * - Occurrences already passed this year (advances to next year)
 * - Today (daysAway = 0)
 * - Tomorrow (daysAway = 1)
 *
 * @param month 1-indexed month (1 = Jan, 12 = Dec)
 * @param day 1-indexed day (1-31)
 * @param todayIst Current IST date components
 */
export function getNextOccurrence(
  month: number,
  day: number,
  todayIst: { year: number; month: number; day: number }
): NextOccurrenceResult {
  let targetYear = todayIst.year;
  const todayUtcMidnight = Date.UTC(todayIst.year, todayIst.month - 1, todayIst.day);

  const getDayForYear = (y: number) => {
    if (month === 2 && day === 29) {
      return isLeapYear(y) ? 29 : 28;
    }
    return day;
  };

  let celebrationDay = getDayForYear(targetYear);
  let candidateUtcMidnight = Date.UTC(targetYear, month - 1, celebrationDay);

  // If candidate date is before today, move to next year
  if (candidateUtcMidnight < todayUtcMidnight) {
    targetYear += 1;
    celebrationDay = getDayForYear(targetYear);
    candidateUtcMidnight = Date.UTC(targetYear, month - 1, celebrationDay);
  }

  const diffMs = candidateUtcMidnight - todayUtcMidnight;
  const daysAway = Math.max(0, Math.round(diffMs / (24 * 60 * 60 * 1000)));

  const mm = String(month).padStart(2, '0');
  const dd = String(celebrationDay).padStart(2, '0');
  const nextDate = `${targetYear}-${mm}-${dd}`;

  return {
    nextDate,
    daysAway,
    targetYear,
    celebrationDay,
    celebrationMonth: month,
  };
}

/**
 * Computes the full elapsed years between a start date and the next occurrence date.
 */
export function yearsCompleted(
  startDate: Date | string,
  nextOccurrence: string | { targetYear: number }
): number {
  let startYear: number;
  if (startDate instanceof Date) {
    const iso = startDate.toISOString().split('T')[0];
    startYear = parseInt(iso.split('-')[0], 10);
  } else {
    const clean = String(startDate).split('T')[0].trim();
    startYear = parseInt(clean.split('-')[0], 10);
  }

  const targetYear = typeof nextOccurrence === 'string'
    ? parseInt(nextOccurrence.split('-')[0], 10)
    : nextOccurrence.targetYear;

  return Math.max(0, targetYear - startYear);
}

/**
 * Safely extracts month and day (1-indexed) from Date or string format.
 */
export function parseMonthDay(raw: Date | string | null | undefined): { month: number; day: number; year?: number } | null {
  if (!raw) return null;
  if (raw instanceof Date) {
    if (isNaN(raw.getTime())) return null;
    const iso = raw.toISOString().split('T')[0];
    const [y, m, d] = iso.split('-').map(Number);
    return { year: y, month: m, day: d };
  }
  const str = String(raw).trim();
  const match = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (match) {
    return {
      year: parseInt(match[1], 10),
      month: parseInt(match[2], 10),
      day: parseInt(match[3], 10),
    };
  }
  const dObj = new Date(str);
  if (isNaN(dObj.getTime())) return null;
  const iso = dObj.toISOString().split('T')[0];
  const [y, m, d] = iso.split('-').map(Number);
  return { year: y, month: m, day: d };
}

export type TodayCelebrationKind = 'birthday' | 'work_anniversary' | 'marriage_anniversary';

export interface TodayCelebrationItem {
  kind: TodayCelebrationKind;
  notifType:
    | 'celebration_birthday'
    | 'celebration_work_anniversary'
    | 'celebration_marriage_anniversary';
  entityId: string;
  employeeId: string;
  employeeUserId: string | null;
  employeeCode: string;
  employeeName: string;
  department: string;
  designation: string;
  branch: string;
  years?: number;
  nextDate: string;
  dateStr: string;
}

const CELEBRATION_MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/**
 * Pure helper to extract every active employee celebrating a Birthday,
 * Work Anniversary (1+ years), or Marriage Anniversary today in IST.
 * Privacy: Never exposes birth year, age, or marriage year.
 */
export function getTodayCelebrations(
  employees: Array<{
    id: string;
    userId?: string | null;
    employeeCode?: string | null;
    department?: string | null;
    designation?: string | null;
    branch?: string | null;
    joiningDate?: Date | string | null;
    user?: { id?: string | null; name?: string | null; status?: string | null } | null;
    master?: {
      dateOfBirth?: Date | string | null;
      maritalStatus?: string | null;
      marriageDate?: Date | string | null;
    } | null;
  }>,
  todayIst: IstDate = getIstToday()
): TodayCelebrationItem[] {
  const results: TodayCelebrationItem[] = [];

  for (const emp of employees) {
    const empName = emp.user?.name?.trim() || emp.employeeCode || 'Staff Member';
    const empUserId = emp.user?.id || emp.userId || null;
    const code = emp.employeeCode || emp.id;
    const dept = emp.department || 'General';
    const desig = emp.designation || 'Staff';
    const branch = emp.branch || 'Headquarters';

    // 1. Birthday
    if (emp.master?.dateOfBirth) {
      const dobParts = parseMonthDay(emp.master.dateOfBirth);
      if (dobParts) {
        const occ = getNextOccurrence(dobParts.month, dobParts.day, todayIst);
        if (occ.daysAway === 0) {
          results.push({
            kind: 'birthday',
            notifType: 'celebration_birthday',
            entityId: `bday-${emp.id}-${todayIst.dateStr}`,
            employeeId: emp.id,
            employeeUserId: empUserId,
            employeeCode: code,
            employeeName: empName,
            department: dept,
            designation: desig,
            branch,
            nextDate: occ.nextDate,
            dateStr: `${String(occ.celebrationDay).padStart(2, '0')} ${CELEBRATION_MONTH_NAMES[occ.celebrationMonth - 1]}`,
          });
        }
      }
    }

    // 2. Work Anniversary (1+ completed years)
    if (emp.joiningDate) {
      const jParts = parseMonthDay(emp.joiningDate);
      if (jParts) {
        const occ = getNextOccurrence(jParts.month, jParts.day, todayIst);
        if (occ.daysAway === 0) {
          const years = yearsCompleted(emp.joiningDate, occ);
          if (years >= 1) {
            results.push({
              kind: 'work_anniversary',
              notifType: 'celebration_work_anniversary',
              entityId: `work-${emp.id}-${todayIst.dateStr}`,
              employeeId: emp.id,
              employeeUserId: empUserId,
              employeeCode: code,
              employeeName: empName,
              department: dept,
              designation: desig,
              branch,
              years,
              nextDate: occ.nextDate,
              dateStr: `${String(occ.celebrationDay).padStart(2, '0')} ${CELEBRATION_MONTH_NAMES[occ.celebrationMonth - 1]}`,
            });
          }
        }
      }
    }

    // 3. Marriage Anniversary (Married employees with marriageDate)
    if (
      emp.master?.marriageDate &&
      (emp.master.maritalStatus || '').trim().toLowerCase() === 'married'
    ) {
      const mParts = parseMonthDay(emp.master.marriageDate);
      if (mParts) {
        const occ = getNextOccurrence(mParts.month, mParts.day, todayIst);
        if (occ.daysAway === 0) {
          const years = yearsCompleted(emp.master.marriageDate, occ);
          results.push({
            kind: 'marriage_anniversary',
            notifType: 'celebration_marriage_anniversary',
            entityId: `marr-${emp.id}-${todayIst.dateStr}`,
            employeeId: emp.id,
            employeeUserId: empUserId,
            employeeCode: code,
            employeeName: empName,
            department: dept,
            designation: desig,
            branch,
            years,
            nextDate: occ.nextDate,
            dateStr: `${String(occ.celebrationDay).padStart(2, '0')} ${CELEBRATION_MONTH_NAMES[occ.celebrationMonth - 1]}`,
          });
        }
      }
    }
  }

  return results;
}

/**
 * Generates notification copy for a celebration (for colleagues or the celebrant themselves).
 */
export function buildCelebrationNotificationCopy(
  item: TodayCelebrationItem,
  isSelf: boolean
): { title: string; body: string } {
  const firstName = item.employeeName.trim().split(/\s+/)[0] || 'there';
  const years = item.years || 0;

  if (item.kind === 'birthday') {
    if (isSelf) {
      return {
        title: `Happy Birthday, ${firstName}! 🎂`,
        body: 'Wishing you a joyful, healthy, and wonderful year ahead from everyone at CMK! 🎉',
      };
    }
    return {
      title: `Happy Birthday, ${item.employeeName}! 🎂`,
      body: `Today is ${firstName}'s birthday (${item.department}). Send your warm wishes! 🎉`,
    };
  }

  if (item.kind === 'work_anniversary') {
    const yrLabel = `${years} Year${years > 1 ? 's' : ''}`;
    if (isSelf) {
      return {
        title: `Happy ${yrLabel} Work Anniversary! 🏆`,
        body: `Congratulations on completing ${yrLabel.toLowerCase()} with CMK, ${firstName}! Thank you for your dedication. 🌟`,
      };
    }
    return {
      title: `${item.employeeName} completes ${yrLabel}! 🏆`,
      body: `Celebrate ${firstName} (${item.department}) reaching ${yrLabel.toLowerCase()} with CMK today! 🌟`,
    };
  }

  const milestoneText =
    years >= 1 ? `${years}-year marriage anniversary` : 'marriage anniversary';
  if (isSelf) {
    return {
      title: `Happy Marriage Anniversary, ${firstName}! 💍`,
      body: 'Wishing you and your family a lifetime of happiness and togetherness today! 💐',
    };
  }
  return {
    title: `Happy Marriage Anniversary, ${item.employeeName}! 💍`,
    body: `Today is ${firstName}'s ${milestoneText} (${item.department}). Send your best wishes! 💐`,
  };
}
