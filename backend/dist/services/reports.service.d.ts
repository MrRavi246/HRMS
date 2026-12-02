import { AuthorizedScope } from '../utils/teamScope.js';
export interface ReportDefinition {
    key: string;
    title: string;
    category: 'employee' | 'attendance' | 'leave' | 'payroll' | 'expense' | 'asset';
    description: string;
    icon: string;
    columns: {
        key: string;
        label: string;
        type?: 'text' | 'number' | 'currency' | 'date' | 'badge';
    }[];
    filters: ('dateRange' | 'monthYear' | 'department' | 'designation' | 'branch' | 'status' | 'attendance' | 'employee')[];
}
export declare const REPORT_CATALOG: ReportDefinition[];
export interface ReportFilterParams {
    startDate?: string;
    endDate?: string;
    month?: string;
    year?: number;
    department?: string | string[];
    branch?: string | string[];
    designation?: string | string[];
    status?: string | string[];
    attendance?: string | string[];
    groupBy?: 'employee' | 'designation';
    employeeId?: string;
    search?: string;
}
export declare const MONTH_NAMES: string[];
/**
 * Format any Date/timestamp to YYYY-MM-DD in Asia/Kolkata timezone
 */
export declare function formatDateIST(date: Date | string | null | undefined): string;
/**
 * Returns UTC Date object representing UTC midnight of an IST calendar date YYYY-MM-DD
 */
export declare function parseISTDate(dateStr: string): Date;
/**
 * Parses date range into start and end Date objects in IST
 */
export declare function parseISTDateRange(startDateStr?: string, endDateStr?: string): {
    startDate?: Date;
    endDate?: Date;
};
/**
 * Resolves month and year parameters to IST boundaries
 */
export declare function resolveMonthYear(monthParam?: string, yearParam?: number): {
    monthName: string;
    monthIndex: number;
    year: number;
    startDate: Date;
    endDate: Date;
};
/**
 * Parses a single, comma-separated, or array query parameter into distinct selected values.
 * Empty strings and 'all' are ignored (meaning no filter restriction).
 */
export declare function parseMultiFilterValues(val?: string | string[] | null): string[];
export declare function resolveMultiPrismaFilter(val?: string | string[] | null): any;
export declare function matchesMultiFilter(actual: string | null | undefined, selected: string[]): boolean;
/**
 * Helper to determine department filter taking into account role scoping
 */
export declare function resolveDepartmentFilter(_userRole: string, _userDept?: string, filterDept?: string | string[]): any;
export declare class ReportsService {
    /**
     * Returns list of all report definitions with category counts and dynamic department/branch filters
     */
    static getCatalog(companyId?: string, userRole?: string): Promise<{
        totalReports: number;
        categories: {
            id: string;
            label: string;
            count: number;
        }[];
        reports: ReportDefinition[];
        departments: string[];
        branches: string[];
        designations: string[];
    }>;
    /**
     * Resolves current IST month salary map using SalaryStructureMonth overrides/revisions + base SalaryStructure
     */
    private static resolveEmployeeMonthlySalaryMap;
    /**
     * Unified monthly payroll resolver shared across all payroll reports and CSV/NEFT exports.
     * Reconciles stored Payslips with live SalaryStructure/SalaryStructureMonth updates, active Loans, and Attendance LOP
     * using the exact same rules as Salary Processing (PayrollView) and PayrollService.
     */
    static resolveCyclePayrollRows(companyId: string, filters?: ReportFilterParams, userRole?: string, userDept?: string, scope?: AuthorizedScope): Promise<{
        monthName: string;
        monthIndex: number;
        year: number;
        formattedMonth: string;
        periodKey: string;
        rows: any[];
    }>;
    /**
     * Generates dynamic real data for any of the 42 reports
     */
    static generateReport(companyId: string, reportKey: string, filters?: ReportFilterParams, userRole?: string, userDept?: string, scope?: AuthorizedScope): Promise<{
        definition: ReportDefinition;
        filters: ReportFilterParams;
        summary: Record<string, any>;
        totalRows: number;
        data: any[];
    }>;
    /**
     * Generates downloadable spreadsheet buffer (.xlsx or .csv) for any report
     */
    static exportReport(companyId: string, reportKey: string, filters?: ReportFilterParams, userRole?: string, userDept?: string, format?: 'xlsx' | 'csv', scope?: AuthorizedScope): Promise<{
        buffer: Buffer;
        filename: string;
        mimeType: string;
    }>;
}
