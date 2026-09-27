export interface HolidayItem {
    id: string;
    name: string;
    date: string;
    dayOfWeek: string;
    type: string;
    description?: string | null;
    year: number;
    branchId?: string | null;
    branchName?: string | null;
    status: string;
    createdAt: string;
}
export interface ParsedHolidayRow {
    date: string;
    name: string;
    type?: string;
    description?: string;
    branch?: string;
}
export declare class HolidayService {
    /**
     * Helper to ensure standard default holidays exist if database is fresh
     */
    static ensureDefaultHolidays(companyId: string): Promise<void>;
    /**
     * Get holidays for an employee or an admin
     */
    static getHolidays(companyId: string, options?: {
        branchId?: string;
        year?: number;
        userRole?: string;
        userBranchId?: string;
        userBranchName?: string;
    }): Promise<HolidayItem[]>;
    /**
     * Create a single holiday
     */
    static createHoliday(companyId: string, data: {
        name: string;
        date: string;
        type?: string;
        description?: string;
        branchId?: string | null;
        branchName?: string;
        year?: number;
    }): Promise<{
        type: string;
        status: string;
        date: Date;
        description: string | null;
        year: number;
        id: string;
        companyId: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        branchId: string | null;
        branchName: string | null;
        dayOfWeek: string | null;
    }>;
    /**
     * Delete a holiday
     */
    static deleteHoliday(companyId: string, id: string): Promise<{
        success: boolean;
    }>;
    /**
     * Bulk import holidays from uploaded Excel / CSV rows
     */
    static bulkImportHolidays(companyId: string, rows: ParsedHolidayRow[], defaultBranchId?: string): Promise<{
        success: boolean;
        createdCount: number;
    }>;
}
