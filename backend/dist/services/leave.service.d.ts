export declare class LeaveService {
    /**
     * Calculate leave balance with 1.5 days/month accrual for confirmed employees.
     * Probation employees receive 0 leave until confirmation.
     * If confirmed, accrual begins from the confirmedAt month in the current calendar year.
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
        rolloverNotice: string;
    }[]>;
    static getRequests(companyId: string, employeeIds?: string[]): Promise<{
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
    }[]>;
    static applyLeave(companyId: string, employeeId: string, payload: {
        type: string;
        startDate: string;
        endDate: string;
        days: number;
        session?: string;
        reason: string;
    }): Promise<{
        type: string;
        status: string;
        days: number;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string;
        reason: string;
        approvedById: string | null;
        rejectionReason: string | null;
        startDate: Date;
        endDate: Date;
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
     * 2. HR approval: status -> 'approved', hrApprovalStatus -> 'approved', final balance deducted (unless Outdoor Duty)
     * 3. Rejection at any stage: status -> 'rejected'
     */
    static updateStatus(companyId: string, leaveId: string, status: 'pending_manager' | 'pending_hr' | 'approved' | 'rejected' | 'pending' | 'cancelled', approverId: string, approverRole?: string, rejectionReason?: string): Promise<{
        type: string;
        status: string;
        days: number;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string;
        reason: string;
        approvedById: string | null;
        rejectionReason: string | null;
        startDate: Date;
        endDate: Date;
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
