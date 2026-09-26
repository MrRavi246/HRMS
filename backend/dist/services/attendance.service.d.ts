export declare class AttendanceService {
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
     * Retrieve company-wide or employee-specific attendance logs
     */
    static getAttendanceLogs(companyId: string, employeeId?: string, filters?: {
        startDate?: string;
        endDate?: string;
        month?: string;
        year?: number;
        take?: number;
    }): Promise<{
        id: string;
        date: string;
        punchIn: string;
        punchOut: string;
        workingHours: string;
        overtime: string;
        status: string;
        location: string;
        geofenceValid: boolean;
        regularizationStatus: string;
        regularizationReason: string | null;
        employeeName: string;
        employeeCode: string;
        department: string;
        avatar: string;
    }[]>;
    /**
     * Clock In or Clock Out with IST normalization & dynamic duration calculation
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
        punchOut: string | null;
        workingHours: string | null;
        location: string;
        geofenceValid: boolean;
        regularizationStatus: string;
        regularizationReason: string | null;
    }>;
    /**
     * Current daily clock status for self-service dashboard
     */
    static getTodayStatus(companyId: string, employeeId: string): Promise<{
        isCheckedIn: boolean;
        punchIn: string | null;
        punchOut: string | null;
        workingHours: string;
        status: string;
        shift: string;
        quotaSeconds: number;
        elapsedSeconds: number;
        station: string;
    }>;
    /**
     * Personal attendance statistics & live salary accrual for self-service employee portal
     * Returns current month present days, late days, off days, and attendance-calculated salary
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
     */
    static ensureTodayAttendance(companyId: string): Promise<void>;
    /**
     * Real-time executive attendance statistics & that day's working payroll
     */
    static getStats(companyId: string): Promise<{
        totalEmployees: number;
        presentCount: number;
        lateCount: number;
        absentCount: number;
        onLeaveCount: number;
        workingEmployeesCount: number;
        dailyWorkingPayroll: number;
        dailyWorkingPayrollFormatted: string;
        totalDailyPayrollBudget: number;
        totalDailyPayrollBudgetFormatted: string;
        pendingRegularizations: number;
    }>;
}
