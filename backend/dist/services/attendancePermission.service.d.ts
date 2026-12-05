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
export interface PermissionActor {
    userId: string;
    name: string;
    role: string;
    employeeId?: string | null;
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
        recentRequests: any[];
    }>;
    /**
     * Apply for Early Going or Late Coming permission
     * Multi-stage: routes to dept manager (pending_manager) then HR (pending_hr)
     */
    static applyPermission(companyId: string, employeeId: string, payload: ApplyPermissionPayload): Promise<{
        type: string;
        status: string;
        date: Date;
        id: string;
        createdAt: Date;
        reason: string;
        companyId: string;
        updatedAt: Date;
        employeeId: string;
        approvedById: string | null;
        currentStage: string | null;
        rejectedStage: string | null;
        managerApprovalStatus: string | null;
        managerApprovedAt: Date | null;
        managerApprovedById: string | null;
        hrApprovalStatus: string | null;
        hrApprovedAt: Date | null;
        hrApprovedById: string | null;
        rejectionReason: string | null;
        durationMinutes: number;
        expectedTime: string | null;
        shiftTiming: string | null;
        approvedByName: string | null;
        approvedAt: Date | null;
        managerApprovedByName: string | null;
        hrApprovedByName: string | null;
        rejectedByName: string | null;
    }>;
    /**
     * List permission requests across company with filters
     */
    static listPermissions(companyId: string, filters?: {
        employeeId?: string;
        employeeIds?: string[];
        month?: number;
        year?: number;
        status?: string;
        type?: string;
    }): Promise<({
        employee: {
            shift: string;
            id: string;
            user: {
                email: string;
                name: string;
                avatar: string | null;
            };
            department: string;
            employeeCode: string;
            designation: string;
        };
    } & {
        type: string;
        status: string;
        date: Date;
        id: string;
        createdAt: Date;
        reason: string;
        companyId: string;
        updatedAt: Date;
        employeeId: string;
        approvedById: string | null;
        currentStage: string | null;
        rejectedStage: string | null;
        managerApprovalStatus: string | null;
        managerApprovedAt: Date | null;
        managerApprovedById: string | null;
        hrApprovalStatus: string | null;
        hrApprovedAt: Date | null;
        hrApprovedById: string | null;
        rejectionReason: string | null;
        durationMinutes: number;
        expectedTime: string | null;
        shiftTiming: string | null;
        approvedByName: string | null;
        approvedAt: Date | null;
        managerApprovedByName: string | null;
        hrApprovedByName: string | null;
        rejectedByName: string | null;
    })[]>;
    /**
     * Multi-stage Reviewer Approval / Rejection:
     * Stage 1: Department Manager / Line Manager -> status becomes 'pending_hr'
     * Stage 2: HR Manager / Super Admin -> status becomes 'approved' (syncs with Attendance)
     * Rejection at any stage -> status becomes 'rejected' with actor name and remarks
     */
    static updatePermissionStatus(companyId: string, permissionId: string, requestedStatus: 'approved' | 'rejected' | 'pending_hr', actor: PermissionActor, rejectionReason?: string, action?: string, remarks?: string): Promise<{
        type: string;
        status: string;
        date: Date;
        id: string;
        createdAt: Date;
        reason: string;
        companyId: string;
        updatedAt: Date;
        employeeId: string;
        approvedById: string | null;
        currentStage: string | null;
        rejectedStage: string | null;
        managerApprovalStatus: string | null;
        managerApprovedAt: Date | null;
        managerApprovedById: string | null;
        hrApprovalStatus: string | null;
        hrApprovedAt: Date | null;
        hrApprovedById: string | null;
        rejectionReason: string | null;
        durationMinutes: number;
        expectedTime: string | null;
        shiftTiming: string | null;
        approvedByName: string | null;
        approvedAt: Date | null;
        managerApprovedByName: string | null;
        hrApprovedByName: string | null;
        rejectedByName: string | null;
    }>;
    /**
     * Cancel or delete a pending permission request
     */
    static deletePermission(companyId: string, permissionId: string, employeeId?: string): Promise<{
        success: boolean;
    }>;
}
