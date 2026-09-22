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
    static getAttendanceLogs(companyId: string, employeeId?: string): Promise<{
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
     * Personal attendance statistics for self-service employee portal
     * Strictly returns only personal data and never leaks company payroll or financials
     */
    static getMyStats(companyId: string, employeeId: string): Promise<{
        daysPresent: number;
        lateDays: number;
        absentDays: number;
        workingHoursThisMonth: number;
        pendingRegularizations: number;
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
