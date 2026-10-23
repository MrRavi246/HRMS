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
