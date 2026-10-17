export type FacePunchType = 'CHECK_IN' | 'LUNCH_OUT' | 'LUNCH_IN' | 'CHECK_OUT';
export interface RecordedPunch {
    type: FacePunchType;
    time: string;
    timestamp: Date;
    punchNumber?: number;
}
export interface ShiftInfo {
    name: string;
    inTime: string;
    outTime: string;
    inMinutes: number;
    outMinutes: number;
    workingHours?: string | null;
    workingMinutes: number;
    isNightShift: boolean;
}
export interface PunchRulesConfig {
    LUNCH_WINDOW_START: string;
    LUNCH_WINDOW_END: string;
    FACE_PUNCH_COOLDOWN_SECONDS: number;
    LATE_GRACE_MINUTES: number;
    MIN_GAP_AFTER_LUNCH_IN_MINUTES: number;
    SHIFT_END_EARLY_TOLERANCE_MINUTES: number;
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
    status?: string;
    message: string;
    previousPunch?: RecordedPunch;
}
/**
 * Tolerant time string parser.
 * Handles "09:30", "9:30 AM", "18:30", "06:30 PM", "6:30 PM", "12:00 PM", "12:00 AM".
 * Returns minutes from midnight (0..1439) or null if invalid.
 */
export declare function parseTimeToMinutesTolerant(timeStr?: string | null): number | null;
/**
 * Format total minutes from midnight into 12-hour IST display ("09:30 AM")
 */
export declare function formatMinutesTo12Hour(minutesFromMidnight: number): string;
/**
 * Format Date in Asia/Kolkata timezone to standard 12-hour string (e.g. "09:30 AM")
 */
export declare function getISTTimeString(date?: Date): string;
/**
 * Get current time in Asia/Kolkata as minutes from midnight (0..1439)
 */
export declare function getISTMinutesFromMidnight(date?: Date): number;
/**
 * Format duration minutes into standard "Xh YYm" or "0 hrs"
 */
export declare function formatWorkingDuration(totalMinutes: number): string;
/**
 * Load default configuration from environment variables or standard defaults
 */
export declare function getPunchRulesConfig(): PunchRulesConfig;
/**
 * Parse and resolve Shift details from Shift entity or legacy employee.shift string.
 * Falls back to 09:30 AM - 06:30 PM with warning.
 */
export declare function resolveEmployeeShift(shiftEntity?: {
    name?: string | null;
    inTime?: string | null;
    outTime?: string | null;
    workingHours?: string | null;
} | null, legacyShiftString?: string | null): ShiftInfo;
/**
 * Resolves the Attendance.date boundary for an employee punch.
 * In Indian Standard Time (IST, UTC+05:30):
 * For normal day shifts, date is current IST midnight boundary.
 * For night shifts (outMinutes < inMinutes):
 * If now is in early morning before shift end + 2 hours (or cutoff), the punch belongs to the shift that started yesterday.
 */
export declare function resolveAttendanceDate(now: Date | undefined, shift: ShiftInfo): {
    normalizedDate: Date;
    dateString: string;
};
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
export declare function determinePunchType(todayPunches: RecordedPunch[], now: Date, shift: ShiftInfo, config?: PunchRulesConfig): DeterminePunchDecision;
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
export declare function parseAttendanceMetadata(rawReason?: string | null): {
    sessions: Array<{
        in?: string;
        out?: string;
    }>;
    breaks: Array<{
        in?: string;
        out?: string;
        durationMinutes?: number;
        type?: string;
    }>;
};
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
export declare function evaluateKioskToggleDecision(context: KioskAttendanceContext): KioskToggleDecision;
