export type LeaveWorkflowStatus = 'pending_substitute' | 'substitute_declined' | 'pending_manager' | 'pending_hr' | 'approved' | 'rejected' | 'cancelled';
export type LeaveWorkflowAction = 'substitute_approve' | 'substitute_decline' | 'manager_approve' | 'hr_approve' | 'reject' | 'cancel' | 'reassign_substitute' | 'bypass_substitute' | (string & {});
export type LeaveStepStage = 'applied' | 'substitute' | 'manager' | 'hr' | 'override';
export type LeaveStepAction = 'submitted' | 'approved' | 'rejected' | 'declined' | 'reassigned' | 'bypassed' | 'cancelled' | 'reminded';
export interface WorkflowActor {
    userId: string;
    employeeId?: string | null;
    employeeCode?: string | null;
    name: string;
    role: string;
}
export interface WorkflowApprovers {
    directManagerUserIds: string[];
    departmentManagerUserIds: string[];
    allManagerUserIds: string[];
    skipManagerStage?: boolean;
    skipToSuperAdmin?: boolean;
    skipReason?: string;
}
export interface WorkflowRequestTarget {
    id: string;
    employeeId: string;
    substituteEmployeeId?: string | null;
    substituteApprovalStatus?: string | null;
    status: string;
    type?: string;
    days?: number;
    startDate?: string | Date;
    endDate?: string | Date;
}
export interface WorkflowTransitionResult {
    allowed: boolean;
    errorCode?: string;
    errorMessage?: string;
    statusCode?: number;
    nextStatus: LeaveWorkflowStatus;
    currentStage: string;
    rejectedStage?: string | null;
    substituteApprovalStatus?: string;
    balanceAction: 'hold' | 'finalize' | 'release' | 'none';
    step?: {
        stage: LeaveStepStage;
        action: LeaveStepAction;
        actorUserId: string | null;
        actorEmployeeId: string | null;
        actorName: string;
        actorRole: string;
        remarks: string | null;
        fromStatus: string;
        toStatus: string;
    };
}
/**
 * Pure state machine transition function governing all leave status changes.
 */
export declare function transitionLeaveWorkflow(input: {
    currentStatus: string;
    action?: string;
    status?: string;
    actor: WorkflowActor;
    approvers: WorkflowApprovers;
    request: WorkflowRequestTarget;
    remarks?: string;
    newSubstituteEmployeeId?: string;
}): WorkflowTransitionResult;
