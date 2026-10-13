export declare const MAX_EARLY_GOING_PER_MONTH = 2;
export declare const MAX_LATE_COMING_PER_MONTH = 3;
export declare const MAX_PERMISSION_DURATION_MINUTES = 60;
export interface ApplyPermissionPayload {
    type: 'late_coming' | 'early_going';
    date: string;
    durationMinutes?: number;
    expectedTime?: string;
    reason: string;
}
export declare class AttendancePermissionService {
    /**
     * Calculate monthly permission balance for an employee
     */
    static getMyBalance(companyId: string, employeeId: string, year?: number, month?: number): Promise<{
        month: number;
        year: number;
        shiftTiming: string;
        earlyGoing: {
            totalAllowed: number;
            maxHoursPerPermission: number;
            approved: number;
            pending: number;
            used: number;
            remaining: number;
            remainingHours: number;
        };
        lateComing: {
            totalAllowed: number;
            maxHoursPerPermission: number;
            approved: number;
            pending: number;
            used: number;
            remaining: number;
            remainingHours: number;
        };
        recentRequests: {
            type: string;
            status: string;
            date: Date;
            id: string;
            companyId: string;
            createdAt: Date;
            updatedAt: Date;
            employeeId: string;
            reason: string;
            approvedById: string | null;
            rejectionReason: string | null;
            durationMinutes: number;
            expectedTime: string | null;
            shiftTiming: string | null;
            approvedAt: Date | null;
        }[];
    }>;
    /**
     * Apply for Early Going or Late Coming permission
     */
    static applyPermission(companyId: string, employeeId: string, payload: ApplyPermissionPayload): Promise<{
        type: string;
        status: string;
        date: Date;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string;
        reason: string;
        approvedById: string | null;
        rejectionReason: string | null;
        durationMinutes: number;
        expectedTime: string | null;
        shiftTiming: string | null;
        approvedAt: Date | null;
    }>;
    /**
     * List permission requests across company with filters
     */
    static listPermissions(companyId: string, filters?: {
        employeeId?: string;
        month?: number;
        year?: number;
        status?: string;
        type?: string;
    }): Promise<({
        employee: {
            shift: string;
            user: {
                name: string;
                email: string;
            };
            id: string;
            employeeCode: string;
            department: string;
            designation: string;
        };
    } & {
        type: string;
        status: string;
        date: Date;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string;
        reason: string;
        approvedById: string | null;
        rejectionReason: string | null;
        durationMinutes: number;
        expectedTime: string | null;
        shiftTiming: string | null;
        approvedAt: Date | null;
    })[]>;
    /**
     * Approve or reject a permission request
     */
    static updatePermissionStatus(companyId: string, permissionId: string, status: 'approved' | 'rejected', reviewerId?: string, rejectionReason?: string): Promise<{
        type: string;
        status: string;
        date: Date;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string;
        reason: string;
        approvedById: string | null;
        rejectionReason: string | null;
        durationMinutes: number;
        expectedTime: string | null;
        shiftTiming: string | null;
        approvedAt: Date | null;
    }>;
    /**
     * Cancel or delete a pending permission request
     */
    static deletePermission(companyId: string, permissionId: string, employeeId?: string): Promise<{
        success: boolean;
    }>;
}
