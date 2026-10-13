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
     * Parse a 12-hour formatted string like "09:30 AM" into total minutes from midnight
     */
    static parseTimeToMinutes(timeStr: string): number;
    /**
     * Accurately calculate elapsed duration and overtime between punch in and punch out
     */
    static calculateWorkingDuration(punchInStr?: string | null, punchOutStr?: string | null): {
        durationStr: string;
        totalMinutes: number;
        overtimeMinutes: number;
    };
    /**
     * Determine whether an arrival is Late based on shift grace period
     */
    static determineStatusFromShift(punchInStr: string, shift?: string): string;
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
        department?: string;
        status?: string;
        search?: string;
        source?: string;
    }): Promise<{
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
        source: "biometric" | "mobile" | "web";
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
        avatar: string;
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
    }[]>;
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
    }): Promise<{
        month: string;
        monthIndex: number;
        year: number;
        daysInMonth: number;
        calendarDays: {
            day: number;
            date: string;
            dayOfWeek: string;
            isWeeklyOff: boolean;
        }[];
        companyMetrics: {
            totalEmployees: number;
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
            id: string;
            employeeCode: string;
            name: string;
            department: string;
            designation: string;
            branch: string;
            shift: string;
            avatar: string;
            stats: {
                present: number;
                late: number;
                halfDay: number;
                leave: number;
                absent: number;
                weeklyOff: number;
                biometricPunches: number;
                mobilePunches: number;
                webPunches: number;
                workingHours: string;
                payableDays: number;
                attendanceRate: number;
                earlyGoingUsed: number;
                lateComingUsed: number;
            };
            permissionsTaken: any[];
            leavesTaken: {
                id: string;
                type: string;
                startDate: string;
                endDate: string;
                days: number;
                reason: string;
                status: string;
                appliedOn: string;
            }[];
            dailyStatus: Record<number, any>;
        }[];
    }>;
    /**
     * On-demand attendance populator for historical months
     * Disabled synthetic mock generation so only genuine Mobile and Biometric punches appear
     */
    static ensureMonthAttendance(_companyId: string, _year: number, _monthIndex: number): Promise<void>;
    /**
     * Clock In or Clock Out with Multi-Punch (Breaks/Lunch) and Half-Day evaluation (Upgrades 3 & 4)
     */
    static punch(companyId: string, employeeId: string, type: 'in' | 'out', location?: string): Promise<{
        status: string;
        date: Date;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string;
        punchIn: string | null;
        lunchOut: string | null;
        lunchIn: string | null;
        lunchMinutes: number | null;
        punchOut: string | null;
        workingHours: string | null;
        location: string;
        geofenceValid: boolean;
        regularizationStatus: string;
        regularizationReason: string | null;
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
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string;
        punchIn: string | null;
        lunchOut: string | null;
        lunchIn: string | null;
        lunchMinutes: number | null;
        punchOut: string | null;
        workingHours: string | null;
        location: string;
        geofenceValid: boolean;
        regularizationStatus: string;
        regularizationReason: string | null;
    }>;
    /**
     * Approve or reject an attendance regularization request (Manager / HR only)
     */
    static updateRegularizationStatus(companyId: string, recordId: string, status: 'approved' | 'rejected'): Promise<{
        status: string;
        date: Date;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string;
        punchIn: string | null;
        lunchOut: string | null;
        lunchIn: string | null;
        lunchMinutes: number | null;
        punchOut: string | null;
        workingHours: string | null;
        location: string;
        geofenceValid: boolean;
        regularizationStatus: string;
        regularizationReason: string | null;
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
    }): Promise<{
        employee: {
            user: {
                id: string;
                name: string;
                email: string;
                avatar: string | null;
            };
        } & {
            shift: string;
            status: string;
            id: string;
            companyId: string;
            phone: string | null;
            createdAt: Date;
            updatedAt: Date;
            userId: string;
            employeeCode: string;
            departmentId: string | null;
            department: string;
            designationId: string | null;
            designation: string;
            branchId: string | null;
            branch: string;
            workingSite: string;
            workingSiteId: string | null;
            reportingManagerId: string | null;
            reportingManagerName: string | null;
            joiningDate: Date;
            shiftId: string | null;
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
        };
    } & {
        status: string;
        date: Date;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string;
        punchIn: string | null;
        lunchOut: string | null;
        lunchIn: string | null;
        lunchMinutes: number | null;
        punchOut: string | null;
        workingHours: string | null;
        location: string;
        geofenceValid: boolean;
        regularizationStatus: string;
        regularizationReason: string | null;
    }>;
    /**
     * Current daily clock status for self-service dashboard (Supports Break & Multi-Punch Tracking)
     */
    static getTodayStatus(companyId: string, employeeId: string): Promise<{
        isCheckedIn: boolean;
        isOnBreak: boolean;
        punchIn: string | null;
        punchOut: string | null;
        workingHours: string;
        status: string;
        shift: string;
        quotaSeconds: number;
        elapsedSeconds: number;
        station: string;
        breaks: AttendanceBreakSession[];
        sessions: AttendancePunchSession[];
    }>;
    /**
     * Personal attendance statistics & live salary accrual for self-service employee portal
     */
    static getMyStats(companyId: string, employeeId: string, customYear?: number, customMonth?: number): Promise<{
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
        shift: string;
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
            grossSalary: number;
            basicSalary: number;
            hra: number;
            conveyance: number;
            specialAllowance: number;
            dailyWage: number;
            payableDays: number;
            unpaidDays: number;
            lopDeduction: number;
            earnedGross: number;
            pfDeduction: number;
            esicDeduction: number;
            ptDeduction: number;
            tdsMonthly: number;
            diwaliBonusDeduction: number;
            totalDeductions: number;
            netSalary: number;
            liveAccruedDays: number;
            liveAccruedGross: number;
            liveAccruedNet: number;
            bankName: string | null;
            accountNumber: string | null;
            ifscCode: string | null;
            currency: string;
            currencySymbol: string;
        };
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
     * Ensure today has real-time attendance seeded if unpunched
     * Disabled synthetic mock generation so only genuine Mobile and Biometric punches appear
     */
    static ensureTodayAttendance(_companyId: string): Promise<void>;
    /**
     * Real-time executive attendance statistics & that day's working payroll (Upgraded for Half-Day tracking)
     */
    static getStats(companyId: string): Promise<{
        totalEmployees: number;
        presentCount: number;
        lateCount: number;
        halfDayCount: number;
        absentCount: number;
        onLeaveCount: number;
        workingEmployeesCount: number;
        dailyWorkingPayroll: number;
        dailyWorkingPayrollFormatted: string;
        totalDailyPayrollBudget: number;
        totalDailyPayrollBudgetFormatted: string;
        pendingRegularizations: number;
    }>;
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
}
