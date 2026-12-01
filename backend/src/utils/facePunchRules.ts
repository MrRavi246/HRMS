import { logger } from './logger.js';

export type FacePunchType = 'CHECK_IN' | 'LUNCH_OUT' | 'LUNCH_IN' | 'CHECK_OUT';

export interface RecordedPunch {
  type: FacePunchType;
  time: string; // "hh:mm A" display
  timestamp: Date;
  punchNumber?: number;
}

export interface ShiftInfo {
  name: string;
  inTime: string; // e.g. "09:30 AM" or "09:30"
  outTime: string; // e.g. "06:30 PM" or "18:30"
  inMinutes: number; // minutes from midnight (0 - 1439)
  outMinutes: number; // minutes from midnight (0 - 1439)
  workingHours?: string | null;
  workingMinutes: number;
  isNightShift: boolean;
}

export interface PunchRulesConfig {
  LUNCH_WINDOW_START: string; // default "12:00"
  LUNCH_WINDOW_END: string; // default "14:00"
  FACE_PUNCH_COOLDOWN_SECONDS: number; // default 60
  LATE_GRACE_MINUTES: number; // default 5
  MIN_GAP_AFTER_LUNCH_IN_MINUTES: number; // default 5
  SHIFT_END_EARLY_TOLERANCE_MINUTES: number; // default 30
}

export interface DeterminePunchDecision {
  shouldRecord: boolean;
  matched: boolean;
  success: boolean;
  alreadyCompleted: boolean;
  isCooldown?: boolean;
  isGapViolation?: boolean;
  punchType?: FacePunchType;
  punchNumber?: number;
  late?: boolean;
  earlyLeave?: boolean;
  status?: string; // 'present' | 'late' | 'half_day' | 'absent'
  message: string;
  previousPunch?: RecordedPunch;
}

/**
 * Tolerant time string parser.
 * Handles "09:30", "9:30 AM", "18:30", "06:30 PM", "6:30 PM", "12:00 PM", "12:00 AM".
 * Returns minutes from midnight (0..1439) or null if invalid.
 */
export function parseTimeToMinutesTolerant(timeStr?: string | null): number | null {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const cleaned = timeStr.trim();
  if (!cleaned) return null;

  // 1. Try 12-hour AM/PM: e.g. "09:30 AM", "9:30 am", "6:30 PM", "1:00 PM"
  const match12 = cleaned.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i);
  if (match12) {
    let hours = parseInt(match12[1], 10);
    const minutes = parseInt(match12[2], 10);
    const meridiem = match12[3].toUpperCase();
    if (hours < 0 || hours > 12 || minutes < 0 || minutes > 59) return null;
    if (meridiem === 'PM' && hours !== 12) hours += 12;
    if (meridiem === 'AM' && hours === 12) hours = 0;
    return hours * 60 + minutes;
  }

  // 2. Try 24-hour: e.g. "09:30", "18:30", "9:30", "18:30:00"
  const match24 = cleaned.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (match24) {
    const hours = parseInt(match24[1], 10);
    const minutes = parseInt(match24[2], 10);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
    return hours * 60 + minutes;
  }

  return null;
}

/**
 * Format total minutes from midnight into 12-hour IST display ("09:30 AM")
 */
export function formatMinutesTo12Hour(minutesFromMidnight: number): string {
  const normalized = ((minutesFromMidnight % 1440) + 1440) % 1440;
  let hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  const meridiem = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')} ${meridiem}`;
}

/**
 * Format Date in Asia/Kolkata timezone to standard 12-hour string (e.g. "09:30 AM")
 */
export function getISTTimeString(date = new Date()): string {
  return date.toLocaleTimeString('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Get current time in Asia/Kolkata as minutes from midnight (0..1439)
 */
export function getISTMinutesFromMidnight(date = new Date()): number {
  const timeStr = date.toLocaleTimeString('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = timeStr.split(':').map(Number);
  // In case of 24-hour return e.g. "24:00"
  const hours = parts[0] === 24 ? 0 : parts[0];
  return (hours * 60 + parts[1]) % 1440;
}

/**
 * Format duration minutes into standard "Xh YYm" or "0 hrs"
 */
export function formatWorkingDuration(totalMinutes: number): string {
  if (!totalMinutes || totalMinutes <= 0) return '0 hrs';
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${hours}h ${mins.toString().padStart(2, '0')}m`;
}

/**
 * Load default configuration from environment variables or standard defaults
 */
export function getPunchRulesConfig(): PunchRulesConfig {
  const parseNum = (val: string | undefined, defaultVal: number): number => {
    if (!val) return defaultVal;
    const n = parseInt(val, 10);
    return isNaN(n) ? defaultVal : n;
  };

  return {
    LUNCH_WINDOW_START: process.env.LUNCH_WINDOW_START || '12:00',
    LUNCH_WINDOW_END: process.env.LUNCH_WINDOW_END || '14:00',
    FACE_PUNCH_COOLDOWN_SECONDS: parseNum(process.env.FACE_PUNCH_COOLDOWN_SECONDS, 60),
    LATE_GRACE_MINUTES: parseNum(process.env.LATE_GRACE_MINUTES, 5),
    MIN_GAP_AFTER_LUNCH_IN_MINUTES: parseNum(process.env.MIN_GAP_AFTER_LUNCH_IN_MINUTES, 5),
    SHIFT_END_EARLY_TOLERANCE_MINUTES: parseNum(process.env.SHIFT_END_EARLY_TOLERANCE_MINUTES, 30),
  };
}

/**
 * Parse and resolve Shift details from Shift entity or legacy employee.shift string.
 * Falls back to 09:30 AM - 06:30 PM with warning.
 */
export function resolveEmployeeShift(
  shiftEntity?: {
    name?: string | null;
    inTime?: string | null;
    outTime?: string | null;
    workingHours?: string | null;
  } | null,
  legacyShiftString?: string | null
): ShiftInfo {
  let name = shiftEntity?.name || 'General Shift';
  let inTimeStr = shiftEntity?.inTime || '';
  let outTimeStr = shiftEntity?.outTime || '';
  let workingHours = shiftEntity?.workingHours || null;

  // If inTime or outTime missing, attempt to parse legacy shift string
  if ((!inTimeStr || !outTimeStr) && legacyShiftString) {
    name = legacyShiftString;
    // Look for patterns like "09:30 AM - 06:30 PM" or "8:30 AM to 5:30 PM" or "09:30 - 18:30"
    const match = legacyShiftString.match(
      /(\d{1,2}:\d{2}(?:\s*(?:AM|PM))?)\s*(?:-|to)\s*(\d{1,2}:\d{2}(?:\s*(?:AM|PM))?)/i
    );
    if (match) {
      inTimeStr = match[1].trim();
      outTimeStr = match[2].trim();
    }
  }

  let inMinutes = parseTimeToMinutesTolerant(inTimeStr);
  let outMinutes = parseTimeToMinutesTolerant(outTimeStr);

  if (inMinutes === null || outMinutes === null) {
    logger.warn(
      `[ShiftResolution] Failed to resolve shift times from entity / legacy string ('${legacyShiftString}'). Falling back to 09:30 - 18:30 default.`
    );
    inTimeStr = '09:30 AM';
    outTimeStr = '06:30 PM';
    inMinutes = 9 * 60 + 30; // 570
    outMinutes = 18 * 60 + 30; // 1110
    name = 'Default General Shift (09:30 AM - 06:30 PM)';
  }

  const isNightShift = outMinutes < inMinutes;
  let workingMinutes = 0;
  if (isNightShift) {
    workingMinutes = outMinutes + 1440 - inMinutes;
  } else {
    workingMinutes = outMinutes - inMinutes;
  }

  if (!workingHours) {
    workingHours = formatWorkingDuration(workingMinutes);
  }

  return {
    name,
    inTime: inTimeStr,
    outTime: outTimeStr,
    inMinutes,
    outMinutes,
    workingHours,
    workingMinutes,
    isNightShift,
  };
}

/**
 * Resolves the Attendance.date boundary for an employee punch.
 * In Indian Standard Time (IST, UTC+05:30):
 * For normal day shifts, date is current IST midnight boundary.
 * For night shifts (outMinutes < inMinutes):
 * If now is in early morning before shift end + 2 hours (or cutoff), the punch belongs to the shift that started yesterday.
 */
export function resolveAttendanceDate(now = new Date(), shift: ShiftInfo): {
  normalizedDate: Date;
  dateString: string;
} {
  const istDateStr = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const [y, m, d] = istDateStr.split('-').map(Number);
  const todayISTMidnight = new Date(Date.UTC(y, m - 1, d));

  if (!shift.isNightShift) {
    return {
      normalizedDate: todayISTMidnight,
      dateString: istDateStr,
    };
  }

  // Night shift handling:
  // e.g. Shift 20:00 (8 PM) to 05:00 (5 AM).
  // If current IST time is early morning, e.g. <= outMinutes + 180 (e.g. up to 08:00 AM) or <= 12:00 PM,
  // this punch belongs to yesterday's shift.
  const currentMinutes = getISTMinutesFromMidnight(now);
  const morningShiftCutoff = Math.min(shift.outMinutes + 180, 12 * 60);

  if (currentMinutes <= morningShiftCutoff) {
    const yesterday = new Date(todayISTMidnight.getTime() - 24 * 60 * 60 * 1000);
    const yesterdayStr = yesterday.toISOString().split('T')[0];
    return {
      normalizedDate: yesterday,
      dateString: yesterdayStr,
    };
  }

  return {
    normalizedDate: todayISTMidnight,
    dateString: istDateStr,
  };
}

/**
 * Pure function: determinePunchType(todayPunches, now, shift, config)
 *
 * Rules:
 * 1. Cooldown: Scan within FACE_PUNCH_COOLDOWN_SECONDS of previous punch -> record nothing.
 * 2. Already completed: If CHECK_OUT already recorded -> record nothing.
 * 3. No punches today -> CHECK_IN (even inside lunch window). Late if now > shift.inTime + LATE_GRACE_MINUTES.
 * 4. Only CHECK_IN:
 *    - now inside lunch window AND now < (shift.outTime - SHIFT_END_EARLY_TOLERANCE_MINUTES) -> LUNCH_OUT.
 *    - otherwise (outside lunch window OR within end-of-shift tolerance) -> CHECK_OUT.
 * 5. CHECK_IN + LUNCH_OUT -> LUNCH_IN.
 * 6. CHECK_IN + LUNCH_OUT + LUNCH_IN:
 *    - not earlier than MIN_GAP_AFTER_LUNCH_IN_MINUTES after LUNCH_IN -> CHECK_OUT.
 *    - if within MIN_GAP_AFTER_LUNCH_IN_MINUTES -> record nothing, return wait message.
 * 7. Early check-out: still record it, set earlyLeave = true.
 */
export function determinePunchType(
  todayPunches: RecordedPunch[],
  now: Date,
  shift: ShiftInfo,
  config: PunchRulesConfig = getPunchRulesConfig()
): DeterminePunchDecision {
  // Sort today's punches by timestamp ascending
  const sortedPunches = [...todayPunches].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  const lastPunch = sortedPunches.length > 0 ? sortedPunches[sortedPunches.length - 1] : null;

  // 1. Rapid repeat scan cooldown check
  if (lastPunch) {
    const elapsedSeconds = (now.getTime() - lastPunch.timestamp.getTime()) / 1000;
    if (elapsedSeconds < config.FACE_PUNCH_COOLDOWN_SECONDS) {
      return {
        shouldRecord: false,
        matched: true,
        success: true,
        alreadyCompleted: false,
        isCooldown: true,
        previousPunch: lastPunch,
        message: `Already punched at ${lastPunch.time}`,
      };
    }
  }

  // 2. Already checked out check
  const hasCheckOut = sortedPunches.some((p) => p.type === 'CHECK_OUT');
  if (hasCheckOut) {
    return {
      shouldRecord: false,
      matched: true,
      success: true,
      alreadyCompleted: true,
      message: 'Attendance already completed for today',
    };
  }

  const nowMinutes = getISTMinutesFromMidnight(now);
  const lunchStartMinutes = parseTimeToMinutesTolerant(config.LUNCH_WINDOW_START) ?? 12 * 60; // 12:00 = 720
  const lunchEndMinutes = parseTimeToMinutesTolerant(config.LUNCH_WINDOW_END) ?? 14 * 60; // 14:00 = 840

  const hasCheckIn = sortedPunches.some((p) => p.type === 'CHECK_IN');
  const hasLunchOut = sortedPunches.some((p) => p.type === 'LUNCH_OUT');
  const hasLunchIn = sortedPunches.some((p) => p.type === 'LUNCH_IN');

  // 3. No punches today -> CHECK_IN
  if (!hasCheckIn) {
    let isLate = false;
    if (shift.isNightShift) {
      // For night shift starting e.g. at 20:00 (1200m)
      const lateCutoff = (shift.inMinutes + config.LATE_GRACE_MINUTES) % 1440;
      // If employee arrives past shift start + grace and before shift ends
      if (nowMinutes > lateCutoff && (nowMinutes < shift.outMinutes || nowMinutes > shift.inMinutes)) {
        isLate = true;
      }
    } else {
      const lateCutoff = shift.inMinutes + config.LATE_GRACE_MINUTES;
      if (nowMinutes > lateCutoff) {
        isLate = true;
      }
    }

    return {
      shouldRecord: true,
      matched: true,
      success: true,
      alreadyCompleted: false,
      punchType: 'CHECK_IN',
      punchNumber: 1,
      late: isLate,
      earlyLeave: false,
      status: isLate ? 'half_day' : 'present',
      message: 'Punching In',
    };
  }

  // Calculate shift end early tolerance threshold
  // E.g. shift ends at 18:30 (1110m) - 30m = 18:00 (1080m)
  // For shift ending at 13:00 (780m) - 30m = 12:30 (750m)
  const shiftEndToleranceThreshold = shift.outMinutes - config.SHIFT_END_EARLY_TOLERANCE_MINUTES;

  // Helper to determine if now is within end-of-shift tolerance
  const isWithinShiftEndTolerance = shift.isNightShift
    ? nowMinutes >= (shiftEndToleranceThreshold + 1440) % 1440 || nowMinutes >= shift.outMinutes
    : nowMinutes >= shiftEndToleranceThreshold;

  // Helper to check early leave on CHECK_OUT
  const isEarlyLeave = shift.isNightShift
    ? nowMinutes < shift.outMinutes && nowMinutes > (shift.outMinutes - 360)
    : nowMinutes < shift.outMinutes;

  // 4. Only CHECK_IN exists
  if (hasCheckIn && !hasLunchOut && !hasLunchIn) {
    const isInsideLunchWindow = nowMinutes >= lunchStartMinutes && nowMinutes <= lunchEndMinutes;

    // Inside lunch window AND earlier than (shift.outTime - SHIFT_END_EARLY_TOLERANCE_MINUTES)
    if (isInsideLunchWindow && !isWithinShiftEndTolerance) {
      return {
        shouldRecord: true,
        matched: true,
        success: true,
        alreadyCompleted: false,
        punchType: 'LUNCH_OUT',
        punchNumber: 2,
        late: false,
        earlyLeave: false,
        message: 'Lunch Out',
      };
    }

    // Outside lunch window OR within end-of-shift tolerance (e.g. shift ending at 1 PM or normal evening check-out)
    return {
      shouldRecord: true,
      matched: true,
      success: true,
      alreadyCompleted: false,
      punchType: 'CHECK_OUT',
      punchNumber: 2,
      late: false,
      earlyLeave: isEarlyLeave,
      message: 'Punching Out, day complete',
    };
  }

  // 5. CHECK_IN + LUNCH_OUT
  if (hasCheckIn && hasLunchOut && !hasLunchIn) {
    return {
      shouldRecord: true,
      matched: true,
      success: true,
      alreadyCompleted: false,
      punchType: 'LUNCH_IN',
      punchNumber: 3,
      late: false,
      earlyLeave: false,
      message: 'Welcome back from lunch',
    };
  }

  // 6. CHECK_IN + LUNCH_OUT + LUNCH_IN
  if (hasCheckIn && hasLunchOut && hasLunchIn) {
    const lunchInPunch = sortedPunches.find((p) => p.type === 'LUNCH_IN')!;
    const elapsedMinutesFromLunchIn = (now.getTime() - lunchInPunch.timestamp.getTime()) / (60 * 1000);

    if (elapsedMinutesFromLunchIn < config.MIN_GAP_AFTER_LUNCH_IN_MINUTES) {
      const waitMinutes = Math.ceil(config.MIN_GAP_AFTER_LUNCH_IN_MINUTES - elapsedMinutesFromLunchIn);
      return {
        shouldRecord: false,
        matched: true,
        success: true,
        alreadyCompleted: false,
        isGapViolation: true,
        message: `Please wait ${waitMinutes} more minute${waitMinutes > 1 ? 's' : ''} after lunch before punching out`,
      };
    }

    return {
      shouldRecord: true,
      matched: true,
      success: true,
      alreadyCompleted: false,
      punchType: 'CHECK_OUT',
      punchNumber: 4,
      late: false,
      earlyLeave: isEarlyLeave,
      message: 'Punching Out, day complete',
    };
  }

  // Fallback default
  return {
    shouldRecord: false,
    matched: true,
    success: true,
    alreadyCompleted: true,
    message: 'Attendance already completed for today',
  };
}

export interface KioskAttendanceContext {
  currentAtt?: {
    id?: string;
    punchIn?: string | null;
    punchOut?: string | null;
    lunchOut?: string | null;
    lunchIn?: string | null;
    lunchMinutes?: number | null;
    workingHours?: string | null;
    status?: string | null;
    regularizationReason?: string | null;
    updatedAt?: Date;
    createdAt?: Date;
  } | null;
  existingLogs: Array<{
    id?: string;
    direction?: string | null;
    punchType?: string | null;
    punchNumber?: number | null;
    punchDateTime: Date;
  }>;
  now: Date;
  shift: ShiftInfo;
  config?: PunchRulesConfig;
}

export interface KioskToggleDecision {
  shouldRecord: boolean;
  matched: boolean;
  success: boolean;
  alreadyCompleted: boolean;
  isCooldown?: boolean;
  action: 'PUNCH_IN' | 'PUNCH_OUT';
  punchType: 'CHECK_IN' | 'CHECK_OUT';
  type: 'in' | 'out';
  punchNumber: number;
  late?: boolean;
  earlyLeave?: boolean;
  status?: string;
  message: string;
  isResumingShift?: boolean;
}

/**
 * Helper to safely extract sessions and breaks from attendance regularizationReason metadata.
 */
export function parseAttendanceMetadata(rawReason?: string | null): {
  sessions: Array<{ in?: string; out?: string }>;
  breaks: Array<{ in?: string; out?: string; durationMinutes?: number; type?: string }>;
} {
  if (!rawReason) return { sessions: [], breaks: [] };
  const trimmed = rawReason.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed);
      return {
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        breaks: Array.isArray(parsed.breaks) ? parsed.breaks : [],
      };
    } catch {
      return { sessions: [], breaks: [] };
    }
  }
  return { sessions: [], breaks: [] };
}

/**
 * Universal Attendance Toggle Detector for Kiosks (Face Kiosk, PIN fallback, Biometrics).
 *
 * Rules:
 * 1. Cooldown Anti-Bounce: If the employee punched within cooldown seconds (15-20s),
 *    reject duplicate scan to avoid rapid toggle-flipping while standing in front of kiosk.
 * 2. Cross-System State Detection:
 *    - Employee is ALREADY PUNCHED IN if:
 *      * currentAtt has punchIn AND (punchOut is null / empty / '--:--' OR an active session in meta.sessions has in without out)
 *      * OR the latest punch log today was within 10 min and was direction 'In' / 'CHECK_IN'.
 * 3. Toggle Action:
 *    - If already punched in -> PUNCH OUT (CHECK_OUT, direction 'Out')
 *    - If NOT punched in -> PUNCH IN (CHECK_IN, direction 'In')
 *      (If first punch today: evaluates late grace; if resuming after earlier checkout: marks break & resumes).
 */
export function evaluateKioskToggleDecision(
  context: KioskAttendanceContext
): KioskToggleDecision {
  const { currentAtt, existingLogs, now, shift } = context;
  const config = context.config || getPunchRulesConfig();

  // Sort logs by time ascending
  const sortedLogs = [...existingLogs].sort(
    (a, b) => a.punchDateTime.getTime() - b.punchDateTime.getTime()
  );
  const lastLog = sortedLogs.length > 0 ? sortedLogs[sortedLogs.length - 1] : null;

  // 1. Anti-bounce cooldown check
  // Cooldown applies to recent scans within FACE_PUNCH_COOLDOWN_SECONDS (capped at 20s for snappy responsiveness)
  const cooldownSecLimit = Math.max(10, Math.min(config.FACE_PUNCH_COOLDOWN_SECONDS || 30, 20));
  let lastPunchTime: Date | null = lastLog ? lastLog.punchDateTime : null;
  if (currentAtt?.updatedAt && (!lastPunchTime || currentAtt.updatedAt > lastPunchTime)) {
    // If attendance record was updated within the last few seconds (e.g. from mobile/web)
    lastPunchTime = currentAtt.updatedAt;
  }

  if (lastPunchTime) {
    const elapsedSec = (now.getTime() - lastPunchTime.getTime()) / 1000;
    if (elapsedSec >= 0 && elapsedSec < cooldownSecLimit) {
      const lastDir = lastLog?.direction || (currentAtt?.punchOut ? 'Out' : 'In');
      const lastTimeStr = lastLog
        ? getISTTimeString(lastLog.punchDateTime)
        : (currentAtt?.punchOut || currentAtt?.punchIn || getISTTimeString(now));
      return {
        shouldRecord: false,
        matched: true,
        success: true,
        alreadyCompleted: false,
        isCooldown: true,
        action: lastDir === 'In' ? 'PUNCH_IN' : 'PUNCH_OUT',
        punchType: lastDir === 'In' ? 'CHECK_IN' : 'CHECK_OUT',
        type: lastDir === 'In' ? 'in' : 'out',
        punchNumber: sortedLogs.length || 1,
        message: `Already punched ${lastDir} at ${lastTimeStr}`,
      };
    }
  }

  // 2. State Detection: Is the employee already punched in?
  const meta = parseAttendanceMetadata(currentAtt?.regularizationReason);
  const sessions = meta.sessions || [];
  const lastSession = sessions.length > 0 ? sessions[sessions.length - 1] : null;

  const hasOpenSession = Boolean(lastSession && lastSession.in && !lastSession.out);
  const hasPunchIn = Boolean(currentAtt && currentAtt.punchIn && currentAtt.punchIn.trim() !== '');
  const hasPunchOut = Boolean(
    currentAtt &&
    currentAtt.punchOut &&
    currentAtt.punchOut.trim() !== '' &&
    currentAtt.punchOut !== '--:--'
  );

  let isAlreadyPunchedIn = Boolean(hasPunchIn && (!hasPunchOut || hasOpenSession));

  // Reconcile with latest audit log if recent (< 10 minutes)
  if (lastLog) {
    const logElapsedSec = (now.getTime() - lastLog.punchDateTime.getTime()) / 1000;
    if (logElapsedSec < 600) {
      if (lastLog.direction === 'In' || ['CHECK_IN', 'LUNCH_IN'].includes(lastLog.punchType || '')) {
        isAlreadyPunchedIn = true;
      } else if (lastLog.direction === 'Out' || ['CHECK_OUT', 'LUNCH_OUT'].includes(lastLog.punchType || '')) {
        isAlreadyPunchedIn = false;
      }
    }
  }

  const nextPunchNumber = sortedLogs.length + 1;
  const nowMinutes = getISTMinutesFromMidnight(now);

  // 3. Execution Action
  if (isAlreadyPunchedIn) {
    // Employee is currently punched in -> PUNCH THEM OUT
    const isEarlyLeave = shift.isNightShift
      ? nowMinutes < shift.outMinutes && nowMinutes > (shift.outMinutes - 360)
      : nowMinutes < shift.outMinutes;

    return {
      shouldRecord: true,
      matched: true,
      success: true,
      alreadyCompleted: false,
      isCooldown: false,
      action: 'PUNCH_OUT',
      punchType: 'CHECK_OUT',
      type: 'out',
      punchNumber: nextPunchNumber,
      late: false,
      earlyLeave: isEarlyLeave,
      message: 'Punched Out successfully',
    };
  } else {
    // Employee is NOT punched in -> PUNCH THEM IN
    const isResumingShift = Boolean(hasPunchIn && hasPunchOut);
    let isLate = false;

    if (!isResumingShift) {
      // First punch of the day: evaluate late grace
      const graceMinutes = config.LATE_GRACE_MINUTES ?? 5;
      if (shift.isNightShift) {
        const lateCutoff = (shift.inMinutes + graceMinutes) % 1440;
        if (nowMinutes > lateCutoff && (nowMinutes < shift.outMinutes || nowMinutes > shift.inMinutes)) {
          isLate = true;
        }
      } else {
        const lateCutoff = shift.inMinutes + graceMinutes;
        if (nowMinutes > lateCutoff) {
          isLate = true;
        }
      }
    }

    return {
      shouldRecord: true,
      matched: true,
      success: true,
      alreadyCompleted: false,
      isCooldown: false,
      action: 'PUNCH_IN',
      punchType: 'CHECK_IN',
      type: 'in',
      punchNumber: nextPunchNumber,
      late: isLate,
      earlyLeave: false,
      status: isLate ? 'half_day' : 'present',
      isResumingShift,
      message: isResumingShift ? 'Welcome back, punched in' : 'Punched In successfully',
    };
  }
}

