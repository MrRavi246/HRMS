import { WorkflowActor } from '../utils/leaveWorkflow.js';
export declare function computePendingWithLabel(status: string, substituteName?: string | null, managerName?: string | null, rejectedStage?: string | null): string;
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
        startSession?: string;
        endSession?: string;
        reason?: string;
        substituteEmployeeId?: string;
    }): Promise<{
        substituteRequired: boolean;
        substituteValidation: any;
        approvers: {
            names: string[];
            skipManagerStage: boolean;
            skipToSuperAdmin: boolean;
            skipReason: string | undefined;
        };
        valid: boolean;
        errorCode?: "PROBATION_NO_LEAVE" | "PAST_LEAVE_WINDOW_EXCEEDED" | "INVALID_DATE_RANGE" | "NO_WORKING_DAYS_IN_RANGE" | "OVERLAPPING_LEAVE" | "SUBSTITUTE_COMMITMENT_CONFLICT" | "MAX_CONSECUTIVE_DAYS_EXCEEDED" | "MONTHLY_LEAVE_LIMIT_EXCEEDED" | "SANDWICH_LEAVE_NOT_ALLOWED" | "INSUFFICIENT_LEAVE_BALANCE";
        errorMessage?: string;
        isOutdoorDuty: boolean;
        isLwp: boolean;
        calendarDays?: number;
        computedDays: number;
        sandwichedOffDaysCount: number;
        sandwichedOffDays: string[];
        workingDates: string[];
        offDates: Array<{
            date: string;
            reason: "weekly_off" | "holiday";
            name?: string;
        }>;
        monthBreakdown: Record<string, import("../utils/leaveValidator.js").MonthBreakdownItem>;
        isAdvanceLeave?: boolean;
        monthsAhead?: number;
        projectedAccrual?: number;
        effectiveRemaining?: number;
    }>;
    /**
     * Search and list substitute candidates eligible to cover for an applicant
     */
    static getCandidates(companyId: string, applicantEmployeeId: string, query: {
        startDate: string;
        endDate: string;
        session?: string;
    }): Promise<{
        id: string;
        name: string;
        employeeCode: string;
        department: string;
        designation: string;
        avatar: string | null;
        isSameDepartment: boolean;
        available: boolean;
        reason: string | undefined;
    }[]>;
    static getRequests(companyId: string, employeeIds?: string[], filters?: {
        status?: string;
        search?: string;
        startDate?: string;
        endDate?: string;
        role?: 'applicant' | 'substitute' | 'approver';
        substituteEmployeeId?: string;
        includeCoveringForEmpId?: string;
        page?: number | string;
        limit?: number | string;
        paginated?: boolean | string;
    }): Promise<{
        id: string;
        employeeId: string;
        rawEmployeeId: string;
        employeeName: string;
        avatar: string | null;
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
        substituteEmployeeId: string | null;
        substituteName: string | null;
        substituteCode: string | null;
        substituteDepartment: string | null;
        substituteAvatar: string | null;
        substituteApprovalStatus: string;
        substituteRequestedAt: string | null;
        substituteRespondedAt: string | null;
        substituteRemarks: string | null;
        handoverNotes: string | null;
        currentStage: string;
        rejectedStage: string | null;
        pendingWith: string;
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
            rawEmployeeId: string;
            employeeName: string;
            avatar: string | null;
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
            substituteEmployeeId: string | null;
            substituteName: string | null;
            substituteCode: string | null;
            substituteDepartment: string | null;
            substituteAvatar: string | null;
            substituteApprovalStatus: string;
            substituteRequestedAt: string | null;
            substituteRespondedAt: string | null;
            substituteRemarks: string | null;
            handoverNotes: string | null;
            currentStage: string;
            rejectedStage: string | null;
            pendingWith: string;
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
            rawEmployeeId: string;
            employeeName: string;
            avatar: string | null;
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
            substituteEmployeeId: string | null;
            substituteName: string | null;
            substituteCode: string | null;
            substituteDepartment: string | null;
            substituteAvatar: string | null;
            substituteApprovalStatus: string;
            substituteRequestedAt: string | null;
            substituteRespondedAt: string | null;
            substituteRemarks: string | null;
            handoverNotes: string | null;
            currentStage: string;
            rejectedStage: string | null;
            pendingWith: string;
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
     * Apply leave with substitute employee assignment & server-side validation.
     */
    static applyLeave(companyId: string, employeeId: string, payload: {
        type: string;
        startDate: string;
        endDate: string;
        days?: number;
        session?: string;
        startSession?: string;
        endSession?: string;
        reason: string;
        substituteEmployeeId?: string | null;
        handoverNotes?: string | null;
    }): Promise<{
        type: string;
        status: string;
        days: number;
        id: string;
        createdAt: Date;
        reason: string;
        startDate: Date;
        endDate: Date;
        companyId: string;
        updatedAt: Date;
        session: string | null;
        employeeId: string;
        approvedById: string | null;
        substituteEmployeeId: string | null;
        substituteApprovalStatus: string;
        substituteRequestedAt: Date | null;
        substituteRespondedAt: Date | null;
        substituteRemarks: string | null;
        handoverNotes: string | null;
        currentStage: string | null;
        rejectedStage: string | null;
        appliedOn: Date;
        managerApprovalStatus: string | null;
        managerApprovedAt: Date | null;
        managerApprovedById: string | null;
        hrApprovalStatus: string | null;
        hrApprovedAt: Date | null;
        hrApprovedById: string | null;
        rejectionReason: string | null;
    }>;
    /**
     * Reassign a new substitute employee for a pending or declined leave request.
     */
    static reassignSubstitute(companyId: string, leaveId: string, newSubstituteEmployeeId: string, actor: WorkflowActor, handoverNotes?: string, remarks?: string): Promise<{
        type: string;
        status: string;
        days: number;
        id: string;
        createdAt: Date;
        reason: string;
        startDate: Date;
        endDate: Date;
        companyId: string;
        updatedAt: Date;
        session: string | null;
        employeeId: string;
        approvedById: string | null;
        substituteEmployeeId: string | null;
        substituteApprovalStatus: string;
        substituteRequestedAt: Date | null;
        substituteRespondedAt: Date | null;
        substituteRemarks: string | null;
        handoverNotes: string | null;
        currentStage: string | null;
        rejectedStage: string | null;
        appliedOn: Date;
        managerApprovalStatus: string | null;
        managerApprovedAt: Date | null;
        managerApprovedById: string | null;
        hrApprovalStatus: string | null;
        hrApprovedAt: Date | null;
        hrApprovedById: string | null;
        rejectionReason: string | null;
    }>;
    /**
     * Multi-stage leave approval, decline, rejection, and cancellation with atomic concurrency guard.
     */
    static updateStatus(companyId: string, leaveId: string, status?: string, approverId?: string, approverRole?: string, rejectionReason?: string, action?: string, remarks?: string, actorName?: string, newSubstituteEmployeeId?: string): Promise<{
        stage: string;
        pendingWith: string;
        type: string;
        status: string;
        days: number;
        id: string;
        createdAt: Date;
        reason: string;
        startDate: Date;
        endDate: Date;
        companyId: string;
        updatedAt: Date;
        session: string | null;
        employeeId: string;
        approvedById: string | null;
        substituteEmployeeId: string | null;
        substituteApprovalStatus: string;
        substituteRequestedAt: Date | null;
        substituteRespondedAt: Date | null;
        substituteRemarks: string | null;
        handoverNotes: string | null;
        currentStage: string | null;
        rejectedStage: string | null;
        appliedOn: Date;
        managerApprovalStatus: string | null;
        managerApprovedAt: Date | null;
        managerApprovedById: string | null;
        hrApprovalStatus: string | null;
        hrApprovedAt: Date | null;
        hrApprovedById: string | null;
        rejectionReason: string | null;
    }>;
    /**
     * Retrieves the ordered audit timeline steps for a leave request.
     */
    static getTimeline(companyId: string, leaveId: string, viewerUserId: string): Promise<{
        leaveRequestId: string;
        status: string;
        currentStage: string;
        pendingWith: string;
        applicant: {
            id: string;
            name: string;
            avatar: string | null;
            department: string;
        };
        substitute: {
            id: string;
            name: string;
            avatar: string | null;
            status: string;
        } | null;
        steps: any[];
    }>;
    /**
     * Pending inbox grouped by authorization stage for the current caller.
     */
    static getPendingApprovals(companyId: string, viewerUserId: string): Promise<{
        cover_requests: {
            id: any;
            employeeId: any;
            employeeName: any;
            avatar: string | null;
            department: any;
            type: any;
            startDate: any;
            endDate: any;
            days: any;
            session: any;
            reason: any;
            status: any;
            currentStage: any;
            substituteName: any;
            handoverNotes: any;
            appliedOn: any;
        }[];
        manager: {
            id: any;
            employeeId: any;
            employeeName: any;
            avatar: string | null;
            department: any;
            type: any;
            startDate: any;
            endDate: any;
            days: any;
            session: any;
            reason: any;
            status: any;
            currentStage: any;
            substituteName: any;
            handoverNotes: any;
            appliedOn: any;
        }[];
        hr: {
            id: any;
            employeeId: any;
            employeeName: any;
            avatar: string | null;
            department: any;
            type: any;
            startDate: any;
            endDate: any;
            days: any;
            session: any;
            reason: any;
            status: any;
            currentStage: any;
            substituteName: any;
            handoverNotes: any;
            appliedOn: any;
        }[];
        counts: {
            cover_requests: number;
            manager: number;
            hr: number;
            total: number;
        };
    }>;
    /**
     * 15-minute Housekeeping scanner (idempotent, IST):
     * 1. Remind pending substitute after 24 hours (once, logged to timeline).
     * 2. Auto-cancel substitute_declined requests whose start date has passed & release balance hold.
     * 3. Flag requests whose start date has passed while still pending.
     */
    static runLeaveHousekeeping(companyId?: string): Promise<{
        remindedCount: number;
        autoCancelledCount: number;
        flaggedCount: number;
    }>;
}
