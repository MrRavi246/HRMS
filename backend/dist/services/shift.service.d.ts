export interface CreateShiftInput {
    code: string;
    name?: string;
    inTime: string;
    outTime: string;
    cutoffTime?: string;
    workingHours?: string;
}
export interface UpdateShiftInput {
    code?: string;
    name?: string;
    inTime?: string;
    outTime?: string;
    cutoffTime?: string;
    workingHours?: string;
    status?: string;
}
export declare const DEFAULT_OFFICIAL_SHIFTS: CreateShiftInput[];
export declare class ShiftService {
    /**
     * Helper to compute duration string from 12-hour AM/PM times
     */
    static computeWorkingHours(inTime: string, outTime: string): string;
    /**
     * Retrieve all shifts for a company. Auto-seeds default 7 shifts if table is empty.
     */
    static getShifts(companyId: string): Promise<{
        assignedCount: number;
        _count: {
            employees: number;
        };
        code: string;
        status: string;
        id: string;
        companyId: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        workingHours: string | null;
        inTime: string;
        outTime: string;
        cutoffTime: string | null;
    }[]>;
    /**
     * Create a new shift timing
     */
    static createShift(companyId: string, input: CreateShiftInput): Promise<{
        code: string;
        status: string;
        id: string;
        companyId: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        workingHours: string | null;
        inTime: string;
        outTime: string;
        cutoffTime: string | null;
    }>;
    /**
     * Update an existing shift timing
     */
    static updateShift(companyId: string, id: string, input: UpdateShiftInput): Promise<{
        code: string;
        status: string;
        id: string;
        companyId: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        workingHours: string | null;
        inTime: string;
        outTime: string;
        cutoffTime: string | null;
    }>;
    /**
     * Delete or deactivate shift
     */
    static deleteShift(companyId: string, id: string): Promise<{
        code: string;
        status: string;
        id: string;
        companyId: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        workingHours: string | null;
        inTime: string;
        outTime: string;
        cutoffTime: string | null;
    }>;
    /**
     * Seed the 7 official shifts from the user's uploaded reference
     */
    static seedDefaultShifts(companyId: string): Promise<void>;
}
