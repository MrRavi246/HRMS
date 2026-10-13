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
    filters: ('dateRange' | 'monthYear' | 'department' | 'branch' | 'status' | 'employee')[];
}
export declare const REPORT_CATALOG: ReportDefinition[];
export interface ReportFilterParams {
    startDate?: string;
    endDate?: string;
    month?: string;
    year?: number;
    department?: string;
    branch?: string;
    status?: string;
    employeeId?: string;
    search?: string;
}
export declare class ReportsService {
    /**
     * Returns list of all report definitions with category counts
     */
    static getCatalog(): {
        totalReports: number;
        categories: {
            id: string;
            label: string;
            count: number;
        }[];
        reports: ReportDefinition[];
    };
    /**
     * Generates dynamic data for any of the 42 reports
     */
    static generateReport(companyId: string, reportKey: string, filters?: ReportFilterParams, userRole?: string, userDept?: string): Promise<{
        definition: ReportDefinition;
        filters: ReportFilterParams;
        summary: Record<string, any>;
        totalRows: number;
        data: any[];
    }>;
    /**
     * Generates downloadable spreadsheet buffer (.xlsx or .csv) for any report
     */
    static exportReport(companyId: string, reportKey: string, filters?: ReportFilterParams, userRole?: string, userDept?: string, format?: 'xlsx' | 'csv'): Promise<{
        buffer: Buffer;
        filename: string;
        mimeType: string;
    }>;
}
