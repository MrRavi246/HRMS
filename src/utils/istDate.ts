import { useState, useEffect } from 'react';

/**
 * Returns a date string formatted as YYYY-MM-DD in Asia/Kolkata (Indian Standard Time, UTC+05:30).
 * Prevents UTC day-lag bugs where early morning IST (e.g. 05:00 AM) resolved to the previous UTC day.
 */
export function getISTDateString(date: Date | string = new Date()): string {
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) {
    const fallback = new Date();
    return fallback.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  }
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

/**
 * Returns a 12-hour formatted time string (e.g. "09:30 AM") in Asia/Kolkata timezone.
 */
export function getISTTimeString(date: Date | string = new Date()): string {
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Calculates milliseconds remaining until the next IST midnight (00:00:00 Asia/Kolkata).
 */
export function getMillisecondsUntilISTMidnight(now: Date = new Date()): number {
  const istDateStr = getISTDateString(now);
  const [year, month, day] = istDateStr.split('-').map(Number);

  // Tomorrow in IST calendar
  const tomorrowIST = new Date(Date.UTC(year, month - 1, day + 1, 0, 0, 0));
  // IST is UTC+05:30, so IST midnight in UTC is 18:30:00 of the previous calendar day
  // Offset: 5 hours 30 minutes = 330 minutes = 19,800,000 ms
  const nextISTMidnightUTC = tomorrowIST.getTime() - (5 * 60 + 30) * 60 * 1000;

  const diff = nextISTMidnightUTC - now.getTime();
  return diff > 0 ? diff : 1000; // Minimum 1 second fallback
}

/**
 * React hook that returns today's IST calendar date string (YYYY-MM-DD).
 * Automatically updates:
 * 1. Exactly at midnight IST across day boundary without page reload.
 * 2. On browser tab visibility change (tab reactivation / foreground).
 * 3. On window focus.
 */
export function useISTDate(): string {
  const [istDate, setIstDate] = useState<string>(() => getISTDateString());

  useEffect(() => {
    const updateIfChanged = () => {
      const current = getISTDateString();
      setIstDate((prev) => (prev !== current ? current : prev));
    };

    // 1. Midnight timer schedule
    let timerId: ReturnType<typeof setTimeout>;
    const scheduleMidnightTimer = () => {
      const msUntilMidnight = getMillisecondsUntilISTMidnight();
      timerId = setTimeout(() => {
        updateIfChanged();
        scheduleMidnightTimer();
      }, msUntilMidnight + 100); // 100ms buffer past boundary
    };

    scheduleMidnightTimer();

    // 2. Visibility change & window focus listeners
    const handleVisibility = () => {
      if (!document.hidden) {
        updateIfChanged();
      }
    };

    const handleFocus = () => {
      updateIfChanged();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);

    return () => {
      clearTimeout(timerId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  return istDate;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

/**
 * Returns the current periodKey in IST ('YYYY-MM', e.g. '2026-11')
 */
export function getISTCurrentPeriodKey(date: Date | string = new Date()): string {
  return getISTDateString(date).slice(0, 7);
}

/**
 * Formats a periodKey ('YYYY-MM') into human-readable label (e.g. 'November 2026')
 */
export function formatPeriodKeyToLabel(periodKey: string): string {
  if (!periodKey || !periodKey.includes('-')) return periodKey || '';
  const [yearStr, monthStr] = periodKey.split('-');
  const mIdx = parseInt(monthStr, 10) - 1;
  if (mIdx >= 0 && mIdx < 12) {
    return `${MONTH_NAMES[mIdx]} ${yearStr}`;
  }
  return periodKey;
}

/**
 * Converts a month label like 'November 2026' or 'November' into 'YYYY-MM'
 */
export function parsePeriodLabelToKey(label: string, defaultYear?: number): string {
  if (!label) return getISTCurrentPeriodKey();
  const trimmed = label.trim();
  if (/^\d{4}-\d{2}$/.test(trimmed)) return trimmed;

  const parts = trimmed.split(/\s+/);
  const namePart = parts[0].toLowerCase();
  const foundIdx = MONTH_NAMES.findIndex((m) => m.toLowerCase().startsWith(namePart.slice(0, 3)));
  const y = parts[1] ? parseInt(parts[1], 10) : (defaultYear || new Date().getFullYear());
  const m = foundIdx !== -1 ? foundIdx + 1 : 1;
  return `${y}-${String(m).padStart(2, '0')}`;
}

/**
 * Generates an array of available period options { key: 'YYYY-MM', label: 'November 2026' }
 * based on the earliest date/payslip and current IST period.
 */
export function generateAvailablePeriods(earliestPeriodKey = '2025-01'): Array<{ key: string; label: string }> {
  const currentKey = getISTCurrentPeriodKey();
  const [curY, curM] = currentKey.split('-').map(Number);
  const [minY, minM] = earliestPeriodKey.split('-').map(Number);

  const list: Array<{ key: string; label: string }> = [];
  let y = curY;
  let m = curM;

  while (y > minY || (y === minY && m >= minM)) {
    const key = `${y}-${String(m).padStart(2, '0')}`;
    list.push({
      key,
      label: formatPeriodKeyToLabel(key),
    });
    m--;
    if (m < 1) {
      m = 12;
      y--;
    }
  }

  return list;
}

/**
 * React hook that gives the live IST period and checks whether the month has ended
 */
export function useISTPeriodInfo(selectedPeriodKey?: string) {
  const istDate = useISTDate();
  const currentKey = istDate.slice(0, 7);
  const targetKey = selectedPeriodKey || currentKey;

  const [tY, tM] = targetKey.split('-').map(Number);
  const [cY, cM, cD] = istDate.split('-').map(Number);

  const isCurrentMonth = targetKey === currentKey;
  const isPastMonth = tY < cY || (tY === cY && tM < cM);
  const isFutureMonth = tY > cY || (tY === cY && tM > cM);

  const daysInTargetMonth = new Date(tY, tM, 0).getDate();
  const isMonthEnded = isPastMonth;

  return {
    currentKey,
    currentLabel: formatPeriodKeyToLabel(currentKey),
    selectedKey: targetKey,
    selectedLabel: formatPeriodKeyToLabel(targetKey),
    isCurrentMonth,
    isPastMonth,
    isFutureMonth,
    isMonthEnded,
    daysInMonth: daysInTargetMonth,
    daysElapsed: isCurrentMonth ? cD : (isPastMonth ? daysInTargetMonth : 0),
  };
}
