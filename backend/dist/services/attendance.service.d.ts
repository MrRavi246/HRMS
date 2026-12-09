import { ApprovedPermissionForDay } from '../utils/attendanceResolver.js';
import { AuthorizedScope } from '../utils/teamScope.js';
export interface AttendancePunchSession {
    in: string;
    out?: string | null;
}
export interface AttendanceBreakSession {
    out: string;
    in: string;
    durationMinutes: number;
    type?: 'lunch' | 'tea' | 'break';
}
export interface AttendanceMetadata {
    reason?: string | null;
    sessions?: AttendancePunchSession[];
    breaks?: AttendanceBreakSession[];
    totalProductiveMinutes?: number;
    totalBreakMinutes?: number;
    autoClosed?: boolean;
    source?: 'biometric' | 'mobile' | 'web' | string;
    deviceId?: string;
    deviceName?: string;
}
export declare class AttendanceService {
    /**
     * Safely parse regularizationReason which may contain JSON metadata for multi-punch / breaks
     */
    static parseMetadata(rawReason?: string | null): AttendanceMetadata;
    /**
     * Serialize metadata back into string format for database storage
     */
    static serializeMetadata(meta: AttendanceMetadata): string;
    /**
     * Normalize any Date object to Indian Standard Time (IST, UTC+05:30) midnight boundary
     */
    static getISTDate(date?: Date): Date;
    /**
     * Format current or given time as standard 12-hour IST string (e.g. "09:30 AM")
     */
    static getISTTimeString(date?: Date): string;
    /**
     * Parse a 12-hour or 24-hour formatted string (e.g. "09:30 AM", "09:00", "18:04") into total minutes from midnight
     */
    static parseTimeToMinutes(timeStr?: string | null): number;
    /**
     * Accurately calculate elapsed duration and overtime between punch in and punch out
     */
    static calculateWorkingDuration(punchInStr?: string | null, punchOutStr?: string | null): {
        durationStr: string;
        totalMinutes: number;
        overtimeMinutes: number;
    };
    /**
     * Determine arrival status based on shift 5-minute grace period (+ optional approved 1-hr permission).
     * Late arrivals automatically count as 'half_day'.
     */
    static determineStatusFromShift(punchInStr: string, shift?: any, graceMinutes?: number, approvedPermissions?: ApprovedPermissionForDay[]): 'present' | 'half_day';
    /**
     * Unified status evaluation helper for a specific employee & date,
     * automatically looking up approved 1-hr permissions (late_coming & early_going).
     */
    static evaluateEmployeeDayStatus(employee: {
        id: string;
        shiftRel?: any;
        shift?: string | null;
        alwaysPresent?: boolean | null;
        employeeCode?: string | null;
    }, date: Date, punchIn?: string | null, punchOut?: string | null, totalProductiveMinutes?: number | null): Promise<'present' | 'half_day'>;
    /**
     * Debounce check to prevent duplicate punches within N minutes
     */
    static isWithinMinutes(time1Str: string, time2Str: string, minutesThreshold?: number): boolean;
    /**
     * Helper to resolve month index (0-11) from string name or number
     */
    static parseMonthIndex(monthInput?: string | number): number | null;
    /**
     * Retrieve company-wide or employee-specific attendance logs with leave enrichment
     */
    static getAttendanceLogs(companyId: string, employeeId?: string, filters?: {
        startDate?: string;
        endDate?: string;
        month?: string | number;
        year?: number;
        take?: number;
        page?: number | string;
        limit?: number | string;
        paginated?: boolean | string;
        department?: string;
        status?: string;
        search?: string;
        source?: string;
        regularizationStatus?: string;
    }, scope?: AuthorizedScope): Promise<{
        id: string;
        date: string;
        punchIn: string;
        lunchOut: string | null;
        lunchIn: string | null;
        lunchMinutes: number | null;
        punchOut: string;
        workingHours: string;
        overtime: string;
        status: string;
        location: string;
        geofenceValid: boolean;
        regularizationStatus: string;
        regularizationReason: string | null;
        source: "web" | "biometric" | "mobile";
        sourceLabel: string;
        sourceDetails: {
            deviceId: string | null;
            deviceName: string | null;
            location: string;
        };
        employeeId: string;
        breaks: AttendanceBreakSession[];
        sessions: AttendancePunchSession[];
        employeeName: string;
        employeeCode: string;
        department: string;
        designation: string;
        branch: string;
        shift: string;
        avatar: string | null;
        isLeaveDay: boolean;
        isOutdoorDuty: boolean;
        leaveType: string | undefined;
        leaveReason: string | undefined;
        leaveApprovalStatus: any;
        permission: {
            id: any;
            type: any;
            durationMinutes: any;
            expectedTime: any;
            status: any;
            reason: any;
        } | null;
        punchState: import("../utils/pendingPunchOut.js").PunchStateValue;
        shiftEnd: string | null;
        missedPunchOut: any;
        missedPunchOutAt: any;
    }[] | {
        data: {
            id: string;
            date: string;
            punchIn: string;
            lunchOut: string | null;
            lunchIn: string | null;
            lunchMinutes: number | null;
            punchOut: string;
            workingHours: string;
            overtime: string;
            status: string;
            location: string;
            geofenceValid: boolean;
            regularizationStatus: string;
            regularizationReason: string | null;
            source: "web" | "biometric" | "mobile";
            sourceLabel: string;
            sourceDetails: {
                deviceId: string | null;
                deviceName: string | null;
                location: string;
            };
            employeeId: string;
            breaks: AttendanceBreakSession[];
            sessions: AttendancePunchSession[];
            employeeName: string;
            employeeCode: string;
            department: string;
            designation: string;
            branch: string;
            shift: string;
            avatar: string | null;
            isLeaveDay: boolean;
            isOutdoorDuty: boolean;
            leaveType: string | undefined;
            leaveReason: string | undefined;
            leaveApprovalStatus: any;
            permission: {
                id: any;
                type: any;
                durationMinutes: any;
                expectedTime: any;
                status: any;
                reason: any;
            } | null;
            punchState: import("../utils/pendingPunchOut.js").PunchStateValue;
            shiftEnd: string | null;
            missedPunchOut: any;
            missedPunchOutAt: any;
        }[];
        logs: {
            id: string;
            date: string;
            punchIn: string;
            lunchOut: string | null;
            lunchIn: string | null;
            lunchMinutes: number | null;
            punchOut: string;
            workingHours: string;
            overtime: string;
            status: string;
            location: string;
            geofenceValid: boolean;
            regularizationStatus: string;
            regularizationReason: string | null;
            source: "web" | "biometric" | "mobile";
            sourceLabel: string;
            sourceDetails: {
                deviceId: string | null;
                deviceName: string | null;
                location: string;
            };
            employeeId: string;
            breaks: AttendanceBreakSession[];
            sessions: AttendancePunchSession[];
            employeeName: string;
            employeeCode: string;
            department: string;
            designation: string;
            branch: string;
            shift: string;
            avatar: string | null;
            isLeaveDay: boolean;
            isOutdoorDuty: boolean;
            leaveType: string | undefined;
            leaveReason: string | undefined;
            leaveApprovalStatus: any;
            permission: {
                id: any;
                type: any;
                durationMinutes: any;
                expectedTime: any;
                status: any;
                reason: any;
            } | null;
            punchState: import("../utils/pendingPunchOut.js").PunchStateValue;
            shiftEnd: string | null;
            missedPunchOut: any;
            missedPunchOutAt: any;
        }[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }>;
    /**
     * Enterprise Monthly Attendance Matrix & Summary Register
     * Returns complete month-wise attendance history including leave days for all employees
     */
    static getMonthlySummary(companyId: string, filters?: {
        month?: string | number;
        year?: number;
        department?: string;
        employeeId?: string;
        search?: string;
    }, scope?: AuthorizedScope): Promise<{
        month: string;
        monthIndex: number;
        year: number;
        daysInMonth: number;
        calendarDays: {
            day: number;
            date: string;
            dayOfWeek: string;
            isWeeklyOff: boolean;
            isHoliday?: boolean;
            holidayName?: string;
        }[];
        companyMetrics: {
            totalEmployees: number;
            activeEmployees: number;
            avgAttendancePercentage: number;
            totalPresentDays: number;
            totalLateDays: number;
            totalHalfDays: number;
            totalLeaveDays: number;
            totalAbsentDays: number;
            totalWeeklyOffDays: number;
            totalBiometricPunches: number;
            totalMobilePunches: number;
            totalWebPunches: number;
            totalWorkingHours: string;
        };
        employees: {
            id: any;
            employeeCode: any;
            name: any;
            department: any;
            designation: any;
            payType: string;
            branch: any;
            shift: any;
            avatar: string | null;
            stats: {
                present: number;
                late: number;
                halfDay: number;
                leave: number;
                absent: number;
                weeklyOff: number;
                holiday: number;
                workedOnHoliday: number;
                workedOnWeeklyOff: number;
                missedPunchOut: number;
                biometricPunches: number;
                mobilePunches: number;
                webPunches: number;
                workingHours: string;
                payableDays: number;
                paidDays: number;
                unpaidDays: number;
                attendanceRate: number;
                earlyGoingUsed: number;
                lateComingUsed: number;
            };
            permissionsTaken: any[];
            leavesTaken: any;
            dailyStatus: Record<number, any>;
        }[];
    }>;
    /**
     * Deprecated: READ endpoints must never write or fabricate synthetic attendance data.
     */
    static ensureMonthAttendance(_companyId: string, _year: number, _monthIndex: number): Promise<void>;
    /**
     * Clock In or Clock Out with Multi-Punch (Breaks/Lunch) and Half-Day evaluation (Upgrades 3 & 4)
     */
    static punch(companyId: string, employeeId: string, type: 'in' | 'out', location?: string): Promise<{
        status: string;
        date: Date;
        id: string;
        createdAt: Date;
        source: string;
        companyId: string;
        updatedAt: Date;
        punchOut: string | null;
        regularizationReason: string | null;
        punchIn: string | null;
        workingHours: string | null;
        location: string;
        regularizationStatus: string;
        isManualOverride: boolean;
        employeeId: string;
        lunchOut: string | null;
        lunchIn: string | null;
        lunchMinutes: number | null;
        geofenceValid: boolean;
        missedPunchOut: boolean;
        missedPunchOutAt: Date | null;
        approvedById: string | null;
        manualModifiedAt: Date | null;
        manualModifiedById: string | null;
        manualRemarks: string | null;
    }>;
    /**
     * Request attendance regularization for missed punches
     */
    static regularize(companyId: string, employeeId: string, payload: {
        date: string;
        punchIn: string;
        punchOut: string;
        reason: string;
    }): Promise<{
        status: string;
        date: Date;
        id: string;
        createdAt: Date;
        source: string;
        companyId: string;
        updatedAt: Date;
        punchOut: string | null;
        regularizationReason: string | null;
        punchIn: string | null;
        workingHours: string | null;
        location: string;
        regularizationStatus: string;
        isManualOverride: boolean;
        employeeId: string;
        lunchOut: string | null;
        lunchIn: string | null;
        lunchMinutes: number | null;
        geofenceValid: boolean;
        missedPunchOut: boolean;
        missedPunchOutAt: Date | null;
        approvedById: string | null;
        manualModifiedAt: Date | null;
        manualModifiedById: string | null;
        manualRemarks: string | null;
    }>;
    /**
     * Approve or reject an attendance regularization request (Manager / HR only).
     * When approving a row that has missedPunchOut=true and carries a punchOut value,
     * clears the flag and recomputes workingHours + status using the existing calculation
     * functions so payroll is consistent.
     */
    static updateRegularizationStatus(companyId: string, recordId: string, status: 'approved' | 'rejected', actorUserId?: string): Promise<{
        status: string;
        date: Date;
        id: string;
        createdAt: Date;
        source: string;
        companyId: string;
        updatedAt: Date;
        punchOut: string | null;
        regularizationReason: string | null;
        punchIn: string | null;
        workingHours: string | null;
        location: string;
        regularizationStatus: string;
        isManualOverride: boolean;
        employeeId: string;
        lunchOut: string | null;
        lunchIn: string | null;
        lunchMinutes: number | null;
        geofenceValid: boolean;
        missedPunchOut: boolean;
        missedPunchOutAt: Date | null;
        approvedById: string | null;
        manualModifiedAt: Date | null;
        manualModifiedById: string | null;
        manualRemarks: string | null;
    }>;
    /**
     * Modify attendance record by HR or Admin with mandatory remarks and audit trail
     */
    static modifyAttendance(companyId: string, actorUserId: string, payload: {
        attendanceId?: string;
        employeeId?: string;
        date: string;
        status: string;
        punchIn?: string | null;
        punchOut?: string | null;
        workingHours?: string | null;
        remarks: string;
        location?: string;
        leaveType?: string;
        skipPayslipSync?: boolean;
    }): Promise<({
        employee: {
            user: {
                id: string;
                email: string;
                name: string;
                avatar: string | null;
            };
        } & {
            shift: string;
            status: string;
            id: string;
            createdAt: Date;
            department: string;
            branch: string;
            companyId: string;
            userId: string;
            phone: string | null;
            updatedAt: Date;
            employeeCode: string;
            departmentId: string | null;
            designationId: string | null;
            designation: string;
            branchId: string | null;
            workingSite: string;
            workingSiteId: string | null;
            weeklyOff: string;
            reportingManagerId: string | null;
            reportingManagerName: string | null;
            joiningDate: Date;
            shiftId: string | null;
            payType: string;
            payTypeSource: string;
            alwaysPresent: boolean;
            allowMobilePunch: boolean;
            panNumber: string | null;
            aadharNumber: string | null;
            uanNumber: string | null;
            esicNumber: string | null;
            drivingLicense: string | null;
            passportNumber: string | null;
            voterId: string | null;
            kycStatus: string;
            kycVerifiedAt: Date | null;
            kycVerifiedBy: string | null;
            probationMonths: number;
            probationStartDate: Date | null;
            probationEndDate: Date | null;
            confirmationStatus: string;
            confirmedAt: Date | null;
            sourceCandidateId: string | null;
        };
    } & {
        status: string;
        date: Date;
        id: string;
        createdAt: Date;
        source: string;
        companyId: string;
        updatedAt: Date;
        punchOut: string | null;
        regularizationReason: string | null;
        punchIn: string | null;
        workingHours: string | null;
        location: string;
        regularizationStatus: string;
        isManualOverride: boolean;
        employeeId: string;
        lunchOut: string | null;
        lunchIn: string | null;
        lunchMinutes: number | null;
        geofenceValid: boolean;
        missedPunchOut: boolean;
        missedPunchOutAt: Date | null;
        approvedById: string | null;
        manualModifiedAt: Date | null;
        manualModifiedById: string | null;
        manualRemarks: string | null;
    }) | {
        id: string;
        companyId: string;
        employeeId: string;
        date: Date;
        status: string;
    }>;
    /**
     * Batch-modify multiple attendance dates for an employee in one operation.
     */
    static modifyAttendanceBatch(companyId: string, actorUserId: string, payload: {
        employeeId: string;
        dates: string[];
        status: string;
        punchIn?: string | null;
        punchOut?: string | null;
        workingHours?: string | null;
        remarks: string;
        location?: string;
        leaveType?: string;
    }): Promise<any[]>;
    /**
     * Current daily clock status for self-service dashboard (Supports Break & Multi-Punch Tracking)
     * Enriched with: punchState, shiftEnd, missedPunchOut for the frontend punch state display.
     */
    static getTodayStatus(companyId: string, employeeId: string): Promise<{
        isCheckedIn: boolean;
        isOnBreak: boolean;
        punchIn: string | null;
        punchOut: string | null;
        workingHours: string;
        status: string;
        shift: string;
        shiftName: string;
        shiftTiming: string;
        shiftIn: string;
        shiftOut: string;
        shiftStart: string;
        shiftEnd: string;
        shiftDetails: {
            name: string;
            inTime: string;
            outTime: string;
        };
        quotaSeconds: number;
        elapsedSeconds: number;
        station: string;
        breaks: AttendanceBreakSession[];
        sessions: AttendancePunchSession[];
        punchState: import("../utils/pendingPunchOut.js").PunchStateValue;
        missedPunchOut: any;
        missedPunchOutAt: any;
        allowMobilePunch: boolean;
        canMobilePunch: boolean;
    }>;
    /**
     * Personal attendance statistics & live salary accrual for self-service employee portal
     */
    static getMyStats(companyId: string, employeeId: string, customYear?: number, customMonth?: number): Promise<{
        currentMonthName: string;
        payType: string;
        dailyWageRate: number | null;
        wageMissing: boolean;
        dailyWageBreakdown: import("../utils/workerPolicy.js").DailyWageBreakdown;
        totalMonthDays: number;
        daysInMonth: number;
        daysElapsed: number;
        daysPresent: number;
        lateDays: number;
        halfDays: number;
        totalWorkingDays: number;
        weeklyOffDays: number;
        leaveDays: number;
        offDays: number;
        absentDays: number;
        payableDays: number;
        paidDays: number;
        workingHoursThisMonth: number;
        pendingRegularizations: number;
        liveAccruedDays: number;
        liveAccruedGross: number;
        liveAccruedNet: number;
        shift: any;
        attendanceLogs: {
            id: string;
            date: string;
            punchIn: string;
            punchOut: string;
            workingHours: string;
            status: string;
            location: string;
            regularizationStatus: string;
            regularizationReason: string | null;
        }[];
        salary: {
            payType: string;
            dailyWageRate: number | null;
            wageMissing: boolean;
            grossSalary: number;
            basicSalary: number;
            hra: number;
            conveyance: number;
            specialAllowance: number;
            dailyWage: number;
            payableDays: number;
            paidDays: number;
            unpaidDays: number;
            lopDeduction: number;
            earnedGross: number;
            pfDeduction: number;
            employerPfDeduction: number;
            esicDeduction: number;
            employerEsicDeduction: number;
            ptDeduction: number;
            tdsMonthly: number;
            diwaliBonusDeduction: number;
            otherDeductions: number;
            totalDeductions: number;
            netSalary: number;
            liveAccruedDays: number;
            liveAccruedGross: number;
            liveAccruedNet: number;
            bankName: any;
            accountNumber: string | null;
            ifscCode: any;
            currency: string;
            currencySymbol: string;
        };
    } | {
        currentMonthName: string;
        totalMonthDays: number;
        daysInMonth: number;
        daysElapsed: number;
        daysPresent: number;
        lateDays: number;
        halfDays: number;
        totalWorkingDays: number;
        weeklyOffDays: number;
        leaveDays: number;
        offDays: number;
        absentDays: number;
        payableDays: number;
        workingHoursThisMonth: number;
        pendingRegularizations: number;
        liveAccruedDays: number;
        liveAccruedGross: number;
        liveAccruedNet: number;
        shift: any;
        attendanceLogs: {
            id: string;
            date: string;
            punchIn: string;
            punchOut: string;
            workingHours: string;
            status: string;
            location: string;
            regularizationStatus: string;
            regularizationReason: string | null;
        }[];
        salary: {
            grossSalary: any;
            basicSalary: any;
            hra: any;
            conveyance: any;
            specialAllowance: any;
            dailyWage: number;
            payableDays: number;
            unpaidDays: number;
            lopDeduction: number;
            earnedGross: number;
            pfDeduction: number;
            employerPfDeduction: number;
            esicDeduction: number;
            employerEsicDeduction: number;
            ptDeduction: number;
            tdsMonthly: any;
            diwaliBonusDeduction: number;
            otherDeductions: any;
            totalDeductions: any;
            netSalary: number;
            liveAccruedDays: number;
            liveAccruedGross: number;
            liveAccruedNet: number;
            bankName: any;
            accountNumber: string | null;
            ifscCode: any;
            currency: string;
            currencySymbol: string;
            payType?: undefined;
            dailyWageRate?: undefined;
            wageMissing?: undefined;
            paidDays?: undefined;
        };
        payType?: undefined;
        dailyWageRate?: undefined;
        wageMissing?: undefined;
        dailyWageBreakdown?: undefined;
        paidDays?: undefined;
    }>;
    /**
     * Determine daily wage for an employee (grossSalary / 30)
     */
    static getEmployeeDailyWage(emp: {
        designation: string;
        salaryStructure?: {
            grossSalary: number;
        } | null;
    }): number;
    /**
     * Deprecated: READ endpoints must never write or fabricate synthetic attendance data.
     */
    static ensureTodayAttendance(_companyId: string): Promise<void>;
    /**
     * Real-time executive attendance statistics & working payroll computed from real punches and shifts.
     */
    static getStats(companyId: string, nowClock?: Date | string, scope?: AuthorizedScope): Promise<import("../utils/attendanceResolver.js").AttendanceSnapshot>;
    /**
     * Broadcast real-time attendance stats update across websocket connections
     */
    static broadcastStatsUpdate(companyId: string): Promise<void>;
    /**
     * Automated End-of-Day (EOD) Absent & Weekly-Off Cron / On-Demand Service (Upgrade 2)
     * 1. Marks unpunched active staff as 'absent', 'weekly_off' (Sundays), or 'on_leave' (approved leaves).
     * 2. Auto-closes unclosed punches (punched in but missed punch out) and applies half-day/absent rules.
     */
    static autoCloseDay(companyId?: string, targetDate?: Date): Promise<{
        companyId: string;
        date: string;
        totalEmployees: number;
        markedAbsentCount: number;
        markedWeeklyOffCount: number;
        markedOnLeaveCount: number;
        autoClosedPunchesCount: number;
    } | {
        companyId: string;
        date: string;
        totalEmployees: number;
        markedAbsentCount: number;
        markedWeeklyOffCount: number;
        markedOnLeaveCount: number;
        autoClosedPunchesCount: number;
    }[]>;
    /**
     * Catch-up job: flag any past-date open attendance rows with missedPunchOut=true.
     * Run on server boot (after 30s delay) and hourly to cover missed midnight runs.
     * Safe to call multiple times (idempotent — skips already-flagged rows).
     */
    static flagStaleOpenPunches(companyId?: string): Promise<{
        flaggedCount: number;
    }>;
    /**
     * HR / Manager endpoint: list all unresolved missed punch-outs.
     * Department managers are scoped to their department.
     * Filters: startDate, endDate, department, employeeId.
     */
    static getMissedPunchOuts(companyId: string, filters?: {
        startDate?: string;
        endDate?: string;
        department?: string;
        employeeId?: string;
        departmentManagerDept?: string;
    }): Promise<{
        id: string;
        date: string;
        employeeId: string;
        employeeName: string;
        employeeCode: string;
        department: string;
        designation: string;
        punchIn: string;
        shiftEnd: string | null;
        missedPunchOutAt: any;
        regularizationStatus: string;
        avatar: string | null;
    }[]>;
    /**
     * Idempotent batch recalculation of attendance statuses across past and current records.
     * Applies the strict rule:
     * - Late punch-in (past shift start + 5m grace) -> 'half_day'
     * - Early punch-out (before shift end) -> 'half_day'
     * - Approved 1-hr permission ('late_coming' or 'early_going') grants +1 hr extra grace ONLY when approved,
     *   and still enforces the 1-hr boundary (punching beyond 1 hr still counts as 'half_day').
     * Preserves manual HR overrides, always-present employees, outdoor duty, leaves, holidays, and weekly offs.
     */
    static recalculateAttendanceStatuses(companyId?: string): Promise<{
        scanned: number;
        updated: number;
        toHalfDay: number;
        toPresent: number;
        skipped: number;
    }>;
}
