export declare class LeaveService {
    /**
     * Get leave balance using stored counters as the single source of truth.
     * Invariant: remaining = allocated - used - pending.
     * Also computes usedThisMonth (limit: 3) and nextCredit info.
     */
    static getBalances(companyId: string, employeeId: string): Promise<{
        type: string;
        name: string;
        allocated: number;
        accruedYTD: number;
        monthlyAccrual: number;
        used: number;
        pending: number;
        remaining: number;
        isProbation: boolean;
        probationEndDate: string | null;
        usedThisMonth: number;
        pendingThisMonth: number;
        monthlyLimit: number;
        nextCreditDate: string;
        nextCreditAmount: number;
        rolloverNotice: string;
    }[] | {
        type: string;
        name: string;
        allocated: number;
        accruedYTD: number;
        monthlyAccrual: number;
        used: number;
        pending: number;
        remaining: number;
        isProbation: boolean;
        confirmedAt: string | null;
        usedThisMonth: number;
        pendingThisMonth: number;
        monthlyLimit: number;
        nextCreditDate: string;
        nextCreditAmount: number;
        rolloverNotice: string;
    }[]>;
    /**
     * Dry-run validate leave request without persisting anything.
     */
    static validateLeave(companyId: string, employeeId: string, payload: {
        type: string;
        startDate: string;
        endDate: string;
        session?: string;
        reason?: string;
    }): Promise<import("../utils/leaveValidator.js").ValidateLeaveResult>;
    static getRequests(companyId: string, employeeIds?: string[], filters?: {
        status?: string;
        search?: string;
        startDate?: string;
        endDate?: string;
        page?: number | string;
        limit?: number | string;
        paginated?: boolean | string;
    }): Promise<{
        id: string;
        employeeId: string;
        employeeName: string;
        avatar: string;
        phone: string | null;
        department: string;
        reportingManager: string;
        reportingManagerId: string | null;
        reporting_manager: string;
        reporting_manager_id: string | null;
        type: string;
        startDate: string;
        endDate: string;
        days: number;
        session: string;
        reason: string;
        status: string;
        managerApprovalStatus: string;
        managerApprovedAt: string | null;
        managerApprovedById: string | null;
        hrApprovalStatus: string;
        hrApprovedAt: string | null;
        hrApprovedById: string | null;
        stage: string;
        appliedOn: string;
        rejectionReason: string | null;
    }[] | {
        data: {
            id: string;
            employeeId: string;
            employeeName: string;
            avatar: string;
            phone: string | null;
            department: string;
            reportingManager: string;
            reportingManagerId: string | null;
            reporting_manager: string;
            reporting_manager_id: string | null;
            type: string;
            startDate: string;
            endDate: string;
            days: number;
            session: string;
            reason: string;
            status: string;
            managerApprovalStatus: string;
            managerApprovedAt: string | null;
            managerApprovedById: string | null;
            hrApprovalStatus: string;
            hrApprovedAt: string | null;
            hrApprovedById: string | null;
            stage: string;
            appliedOn: string;
            rejectionReason: string | null;
        }[];
        requests: {
            id: string;
            employeeId: string;
            employeeName: string;
            avatar: string;
            phone: string | null;
            department: string;
            reportingManager: string;
            reportingManagerId: string | null;
            reporting_manager: string;
            reporting_manager_id: string | null;
            type: string;
            startDate: string;
            endDate: string;
            days: number;
            session: string;
            reason: string;
            status: string;
            managerApprovalStatus: string;
            managerApprovedAt: string | null;
            managerApprovedById: string | null;
            hrApprovalStatus: string;
            hrApprovedAt: string | null;
            hrApprovedById: string | null;
            stage: string;
            appliedOn: string;
            rejectionReason: string | null;
        }[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }>;
    /**
     * Apply leave with complete server-side validation against client policy.
     * Atomic deduction from remaining balance to pending balance.
     */
    static applyLeave(companyId: string, employeeId: string, payload: {
        type: string;
        startDate: string;
        endDate: string;
        days?: number;
        session?: string;
        reason: string;
    }): Promise<{
        type: string;
        status: string;
        days: number;
        createdAt: Date;
        id: string;
        reason: string;
        startDate: Date;
        endDate: Date;
        companyId: string;
        updatedAt: Date;
        employeeId: string;
        rejectionReason: string | null;
        approvedById: string | null;
        session: string | null;
        appliedOn: Date;
        managerApprovalStatus: string | null;
        managerApprovedAt: Date | null;
        managerApprovedById: string | null;
        hrApprovalStatus: string | null;
        hrApprovedAt: Date | null;
        hrApprovedById: string | null;
    }>;
    /**
     * Two-stage workflow:
     * 1. Manager approval: status -> 'pending_hr', managerApprovalStatus -> 'approved'
     * 2. HR approval: status -> 'approved', hrApprovalStatus -> 'approved', final balance deducted
     * 3. Rejection / Cancellation: pending released back to remaining
     * 4. Revocation of approved leave: used restored to remaining
     */
    static updateStatus(companyId: string, leaveId: string, status: 'pending_manager' | 'pending_hr' | 'approved' | 'rejected' | 'pending' | 'cancelled', approverId: string, approverRole?: string, rejectionReason?: string): Promise<{
        type: string;
        status: string;
        days: number;
        createdAt: Date;
        id: string;
        reason: string;
        startDate: Date;
        endDate: Date;
        companyId: string;
        updatedAt: Date;
        employeeId: string;
        rejectionReason: string | null;
        approvedById: string | null;
        session: string | null;
        appliedOn: Date;
        managerApprovalStatus: string | null;
        managerApprovedAt: Date | null;
        managerApprovedById: string | null;
        hrApprovalStatus: string | null;
        hrApprovedAt: Date | null;
        hrApprovedById: string | null;
    }>;
}
