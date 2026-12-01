export interface EmployeeAttendanceDetail {
    code: string;
    name: string;
    department: string;
    branch: string;
    shift: string;
    shiftStart: string;
    shiftEnd: string;
    status: string;
    punchIn: string;
    punchOut: string;
    lateMinutes: number;
    sourceLocation: string;
    leaveType?: string;
    leaveReason?: string;
    notPunchedReason?: 'yet_to_start' | 'past_grace';
}
export interface DepartmentSummaryItem {
    department: string;
    expected: number;
    present: number;
    late: number;
    notPunched: number;
    onLeave: number;
    weeklyOff: number;
    holiday: number;
}
export interface BranchSummaryItem {
    branch: string;
    expected: number;
    present: number;
    late: number;
    notPunched: number;
    onLeave: number;
    weeklyOff: number;
    holiday: number;
}
export interface DailyAttendanceSnapshotData {
    companyId: string;
    companyName: string;
    dateStr: string;
    dayOfWeek: string;
    asOfTime: string;
    generatedAt: string;
    isWorkingDayToday: boolean;
    todayBanner: string | null;
    expected: number;
    present: number;
    late: number;
    halfDay: number;
    onLeave: number;
    outdoorDuty: number;
    holiday: number;
    weeklyOff: number;
    notPunchedYetToStart: number;
    notPunchedPastGrace: number;
    noShiftAssigned: number;
    dataQualityWarnings: string[];
    isHolidayToday: boolean;
    holidayName: string | null;
    todaySummary: {
        expected: number;
        present: number;
        late: number;
        halfDay: number;
        onLeave: number;
        outdoorDuty: number;
        holiday: number;
        weeklyOff: number;
        notPunched: number;
        notPunchedYetToStart: number;
        notPunchedPastGrace: number;
        totalEmployees: number;
    };
    byDepartment: DepartmentSummaryItem[];
    byBranch: BranchSummaryItem[];
    lateList: EmployeeAttendanceDetail[];
    notPunchedList: EmployeeAttendanceDetail[];
    leaveList: EmployeeAttendanceDetail[];
    todayAllEmployees: EmployeeAttendanceDetail[];
    yesterdayDateStr: string;
    yesterdayDayOfWeek: string;
    yesterdayExpected: number;
    yesterdayPresent: number;
    yesterdayLate: number;
    yesterdayHalfDay: number;
    yesterdayOnLeave: number;
    yesterdayOutdoorDuty: number;
    yesterdayHoliday: number;
    yesterdayWeeklyOff: number;
    yesterdayAbsent: number;
    yesterdayMissedPunchOut: number;
    yesterdayWorkedOnOffDay: number;
    yesterdayAbsentList: EmployeeAttendanceDetail[];
    yesterdayMissedPunchOutList: EmployeeAttendanceDetail[];
    yesterdayHalfDayList: EmployeeAttendanceDetail[];
}
/**
 * Pure calculation function that produces the unified attendance snapshot data
 * from raw in-memory arrays. Injectable clock allows deterministic unit tests.
 */
export declare function buildAttendanceSnapshotData(input: {
    companyId: string;
    companyName: string;
    clock: Date;
    employees: any[];
    todayPunches: any[];
    yesterdayPunches: any[];
    todayLeaves: any[];
    yesterdayLeaves: any[];
    holidays: any[];
    todayPermissions?: any[];
    yesterdayPermissions?: any[];
}): DailyAttendanceSnapshotData;
/**
 * Loads read-only data from the database scoped by companyId
 * and produces the unified snapshot object.
 * DOES NOT write, update, or fabricate any attendance row.
 */
export declare function getDailyAttendanceSnapshot(param: string | {
    companyId: string;
    dateStr?: string;
    now?: Date | string;
}, options?: {
    now?: Date | string;
}): Promise<DailyAttendanceSnapshotData>;
/**
 * Builds the comprehensive 7-sheet Excel workbook using the `xlsx` library.
 * Freeze headers, format column widths, dates and times appropriately.
 */
export declare function generateAttendanceExcelWorkbook(data: DailyAttendanceSnapshotData): Buffer;
/**
 * Builds HTML and plain text email content with inline CSS.
 * Compatible across Outlook, Gmail, and mobile mail clients.
 */
export declare function buildAttendanceEmailContent(data: DailyAttendanceSnapshotData): {
    subject: string;
    html: string;
    text: string;
};
