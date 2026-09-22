export declare class ExportService {
    /**
     * Export all employees master data as RFC-4180 compliant CSV
     */
    static exportEmployeesCsv(companyId: string): Promise<string>;
    /**
     * Export monthly payroll register as CSV
     */
    static exportPayrollRegisterCsv(companyId: string, month: string, year: number): Promise<string>;
    /**
     * Export bank-ready NEFT / RTGS Salary Batch file
     * Standard Indian Corporate Banking format
     */
    static exportNeftBatch(companyId: string, month: string, year: number): Promise<string>;
    /**
     * Export monthly attendance summary register as CSV
     */
    static exportAttendanceRegisterCsv(companyId: string, month: string, year: number): Promise<string>;
}
