/**
 * Pure state machine transition function governing all leave status changes.
 */
export function transitionLeaveWorkflow(input) {
    const { currentStatus, actor, approvers, request, remarks } = input;
    const normalizedRole = (actor.role || '').toLowerCase().trim();
    const isSuperAdmin = normalizedRole === 'super_admin';
    const isHR = normalizedRole === 'hr_manager';
    const rawAction = (input.action || input.status || '').toLowerCase().trim();
    // Normalize action name
    let action = rawAction;
    if (rawAction === 'cancel' || input.status === 'cancelled')
        action = 'cancel';
    else if (rawAction === 'reject' || input.status === 'rejected')
        action = 'reject';
    else if (rawAction === 'pending_hr' &&
        (currentStatus === 'pending_manager' || currentStatus === 'pending')) {
        action = 'manager_approve';
    }
    else if (rawAction === 'approved' &&
        (currentStatus === 'pending_manager' || currentStatus === 'pending')) {
        action = 'manager_approve';
    }
    else if (rawAction === 'approved' && currentStatus === 'pending_hr') {
        action = 'hr_approve';
    }
    // 1. Employee Self-Cancel (Permitted from any non-final state by applicant or super admin)
    if (action === 'cancel') {
        const isApplicant = actor.employeeId && actor.employeeId === request.employeeId;
        if (!isApplicant && !isSuperAdmin) {
            return {
                allowed: false,
                errorCode: 'FORBIDDEN_CANCEL',
                errorMessage: 'Only the applicant or a super administrator can cancel this leave request.',
                statusCode: 403,
                nextStatus: currentStatus,
                currentStage: currentStatus,
                balanceAction: 'none',
            };
        }
        if (currentStatus === 'approved' || currentStatus === 'rejected' || currentStatus === 'cancelled') {
            return {
                allowed: false,
                errorCode: 'INVALID_STATE_FOR_CANCEL',
                errorMessage: `Cannot cancel a leave request that is already ${currentStatus}.`,
                statusCode: 400,
                nextStatus: currentStatus,
                currentStage: currentStatus,
                balanceAction: 'none',
            };
        }
        return {
            allowed: true,
            nextStatus: 'cancelled',
            currentStage: 'cancelled',
            balanceAction: 'release',
            step: {
                stage: 'applied',
                action: 'cancelled',
                actorUserId: actor.userId || null,
                actorEmployeeId: actor.employeeId || null,
                actorName: actor.name,
                actorRole: actor.role,
                remarks: remarks || 'Withdrawn by employee',
                fromStatus: currentStatus,
                toStatus: 'cancelled',
            },
        };
    }
    // 2. Strict No Self-Approval Rule:
    // An applicant cannot approve or decline their own leave at substitute, manager, or HR stages
    const isApplicant = Boolean(actor.employeeId && actor.employeeId === request.employeeId);
    if (isApplicant && ['substitute_approve', 'manager_approve', 'hr_approve'].includes(action)) {
        return {
            allowed: false,
            errorCode: 'NO_SELF_APPROVAL',
            errorMessage: 'You cannot approve your own leave request.',
            statusCode: 403,
            nextStatus: currentStatus,
            currentStage: currentStatus,
            balanceAction: 'none',
        };
    }
    // =========================================================================
    // Stage A: PENDING_SUBSTITUTE
    // =========================================================================
    if (currentStatus === 'pending_substitute') {
        // A1. HR / Super Admin Overrides: bypass_substitute or reassign_substitute
        if (action === 'bypass_substitute' || action === 'override_bypass') {
            if (!isHR && !isSuperAdmin) {
                return {
                    allowed: false,
                    errorCode: 'FORBIDDEN_OVERRIDE',
                    errorMessage: 'Only HR Manager or Super Admin can bypass the substitute approval stage.',
                    statusCode: 403,
                    nextStatus: currentStatus,
                    currentStage: 'substitute',
                    balanceAction: 'none',
                };
            }
            if (!remarks || !remarks.trim()) {
                return {
                    allowed: false,
                    errorCode: 'REMARKS_REQUIRED',
                    errorMessage: 'A reason/remarks is required when bypassing substitute approval.',
                    statusCode: 400,
                    nextStatus: currentStatus,
                    currentStage: 'substitute',
                    balanceAction: 'none',
                };
            }
            // Next status depends on whether applicant skips manager stage
            const nextStatus = approvers.skipManagerStage ? 'pending_hr' : 'pending_manager';
            const nextStage = approvers.skipManagerStage ? 'hr' : 'manager';
            return {
                allowed: true,
                nextStatus,
                currentStage: nextStage,
                substituteApprovalStatus: 'approved',
                balanceAction: 'none',
                step: {
                    stage: 'override',
                    action: 'bypassed',
                    actorUserId: actor.userId || null,
                    actorEmployeeId: actor.employeeId || null,
                    actorName: actor.name,
                    actorRole: actor.role,
                    remarks,
                    fromStatus: currentStatus,
                    toStatus: nextStatus,
                },
            };
        }
        if (action === 'reassign_substitute') {
            const isOwnerOrHR = isApplicant || isHR || isSuperAdmin;
            if (!isOwnerOrHR) {
                return {
                    allowed: false,
                    errorCode: 'FORBIDDEN_REASSIGN',
                    errorMessage: 'Only the applicant or HR/Admin can reassign the covering substitute.',
                    statusCode: 403,
                    nextStatus: currentStatus,
                    currentStage: 'substitute',
                    balanceAction: 'none',
                };
            }
            return {
                allowed: true,
                nextStatus: 'pending_substitute',
                currentStage: 'substitute',
                substituteApprovalStatus: 'pending',
                balanceAction: 'none',
                step: {
                    stage: 'substitute',
                    action: 'reassigned',
                    actorUserId: actor.userId || null,
                    actorEmployeeId: actor.employeeId || null,
                    actorName: actor.name,
                    actorRole: actor.role,
                    remarks: remarks || 'Covering substitute reassigned',
                    fromStatus: currentStatus,
                    toStatus: 'pending_substitute',
                },
            };
        }
        // A2. Substitute Decisions: substitute_approve or substitute_decline
        const cleanActorEmpId = actor.employeeId?.replace(/^emp-cmk-|^emp-/, '') || '';
        const cleanSubEmpId = request.substituteEmployeeId?.replace(/^emp-cmk-|^emp-/, '') || '';
        const isNamedSubstitute = Boolean((actor.employeeId && request.substituteEmployeeId && actor.employeeId === request.substituteEmployeeId) ||
            (cleanActorEmpId && cleanSubEmpId && cleanActorEmpId === cleanSubEmpId) ||
            (actor.employeeCode && request.substituteEmployeeId && actor.employeeCode === request.substituteEmployeeId) ||
            (actor.userId && request.substituteUserId && actor.userId === request.substituteUserId) ||
            (actor.userId && request.substituteEmployeeId && actor.userId === request.substituteEmployeeId));
        if (!isNamedSubstitute && !isSuperAdmin) {
            return {
                allowed: false,
                errorCode: 'FORBIDDEN_SUBSTITUTE_ACTION',
                errorMessage: 'Access denied: Only the named substitute employee can approve or decline coverage.',
                statusCode: 403,
                nextStatus: currentStatus,
                currentStage: 'substitute',
                balanceAction: 'none',
            };
        }
        if (action === 'substitute_decline' || action === 'decline') {
            return {
                allowed: true,
                nextStatus: 'substitute_declined',
                currentStage: 'substitute_declined',
                substituteApprovalStatus: 'rejected',
                balanceAction: 'none',
                step: {
                    stage: 'substitute',
                    action: 'declined',
                    actorUserId: actor.userId || null,
                    actorEmployeeId: actor.employeeId || null,
                    actorName: actor.name,
                    actorRole: actor.role,
                    remarks: remarks || 'Coverage declined by substitute colleague',
                    fromStatus: currentStatus,
                    toStatus: 'substitute_declined',
                },
            };
        }
        if (action === 'substitute_approve' || action === 'approve') {
            const nextStatus = approvers.skipManagerStage ? 'pending_hr' : 'pending_manager';
            const nextStage = approvers.skipManagerStage ? 'hr' : 'manager';
            return {
                allowed: true,
                nextStatus,
                currentStage: nextStage,
                substituteApprovalStatus: 'approved',
                balanceAction: 'none',
                step: {
                    stage: 'substitute',
                    action: 'approved',
                    actorUserId: actor.userId || null,
                    actorEmployeeId: actor.employeeId || null,
                    actorName: actor.name,
                    actorRole: actor.role,
                    remarks: remarks || 'Coverage confirmed by substitute colleague',
                    fromStatus: currentStatus,
                    toStatus: nextStatus,
                },
            };
        }
        if (action === 'reject') {
            if (!isHR && !isSuperAdmin) {
                return {
                    allowed: false,
                    errorCode: 'FORBIDDEN_REJECT',
                    errorMessage: 'Substitute colleagues can decline coverage, but only management can reject the application.',
                    statusCode: 403,
                    nextStatus: currentStatus,
                    currentStage: 'substitute',
                    balanceAction: 'none',
                };
            }
            return {
                allowed: true,
                nextStatus: 'rejected',
                currentStage: 'rejected',
                rejectedStage: 'substitute',
                balanceAction: 'release',
                step: {
                    stage: 'substitute',
                    action: 'rejected',
                    actorUserId: actor.userId || null,
                    actorEmployeeId: actor.employeeId || null,
                    actorName: actor.name,
                    actorRole: actor.role,
                    remarks: remarks || 'Rejected during substitute coverage stage',
                    fromStatus: currentStatus,
                    toStatus: 'rejected',
                },
            };
        }
        return {
            allowed: false,
            errorCode: 'INVALID_ACTION',
            errorMessage: `Action '${action}' is not valid for leave in 'pending_substitute' state.`,
            statusCode: 400,
            nextStatus: currentStatus,
            currentStage: 'substitute',
            balanceAction: 'none',
        };
    }
    // =========================================================================
    // Stage B: SUBSTITUTE_DECLINED
    // =========================================================================
    if (currentStatus === 'substitute_declined') {
        if (action === 'reassign_substitute') {
            const isOwnerOrHR = isApplicant || isHR || isSuperAdmin;
            if (!isOwnerOrHR) {
                return {
                    allowed: false,
                    errorCode: 'FORBIDDEN_REASSIGN',
                    errorMessage: 'Only the applicant or HR/Admin can reassign the substitute colleague.',
                    statusCode: 403,
                    nextStatus: currentStatus,
                    currentStage: 'substitute_declined',
                    balanceAction: 'none',
                };
            }
            return {
                allowed: true,
                nextStatus: 'pending_substitute',
                currentStage: 'substitute',
                substituteApprovalStatus: 'pending',
                balanceAction: 'none',
                step: {
                    stage: 'substitute',
                    action: 'reassigned',
                    actorUserId: actor.userId || null,
                    actorEmployeeId: actor.employeeId || null,
                    actorName: actor.name,
                    actorRole: actor.role,
                    remarks: remarks || 'New substitute selected following previous decline',
                    fromStatus: currentStatus,
                    toStatus: 'pending_substitute',
                },
            };
        }
        return {
            allowed: false,
            errorCode: 'SUBSTITUTE_DECLINED_LOCKED',
            errorMessage: 'The chosen substitute declined. Please choose another substitute colleague or cancel the request.',
            statusCode: 400,
            nextStatus: currentStatus,
            currentStage: 'substitute_declined',
            balanceAction: 'none',
        };
    }
    // =========================================================================
    // Stage C: PENDING_MANAGER (or legacy 'pending')
    // =========================================================================
    if (currentStatus === 'pending_manager' || currentStatus === 'pending') {
        // Check if caller is authorized at manager stage
        const isEligibleManager = approvers.allManagerUserIds.includes(actor.userId) || isSuperAdmin;
        if (!isEligibleManager) {
            if (isHR) {
                return {
                    allowed: false,
                    errorCode: 'WAITING_FOR_MANAGER',
                    errorMessage: 'This leave request must first be approved by the applicant\'s reporting manager or department manager before HR can act.',
                    statusCode: 400,
                    nextStatus: currentStatus,
                    currentStage: 'manager',
                    balanceAction: 'none',
                };
            }
            return {
                allowed: false,
                errorCode: 'FORBIDDEN_MANAGER_APPROVAL',
                errorMessage: 'Access denied: You are not authorized to approve stage 1 for this employee. Only their reporting manager, department manager, or super admin can approve.',
                statusCode: 403,
                nextStatus: currentStatus,
                currentStage: 'manager',
                balanceAction: 'none',
            };
        }
        if (action === 'reject') {
            if (!remarks || !remarks.trim()) {
                return {
                    allowed: false,
                    errorCode: 'REJECTION_REASON_REQUIRED',
                    errorMessage: 'Rejection reason is required when declining a leave request.',
                    statusCode: 400,
                    nextStatus: currentStatus,
                    currentStage: 'manager',
                    balanceAction: 'none',
                };
            }
            return {
                allowed: true,
                nextStatus: 'rejected',
                currentStage: 'rejected',
                rejectedStage: 'manager',
                balanceAction: 'release',
                step: {
                    stage: 'manager',
                    action: 'rejected',
                    actorUserId: actor.userId || null,
                    actorEmployeeId: actor.employeeId || null,
                    actorName: actor.name,
                    actorRole: actor.role,
                    remarks,
                    fromStatus: currentStatus,
                    toStatus: 'rejected',
                },
            };
        }
        if (isSuperAdmin && action === 'hr_approve') {
            return {
                allowed: true,
                nextStatus: 'approved',
                currentStage: 'completed',
                balanceAction: 'finalize',
                step: {
                    stage: 'override',
                    action: 'approved',
                    actorUserId: actor.userId || null,
                    actorEmployeeId: actor.employeeId || null,
                    actorName: actor.name,
                    actorRole: actor.role,
                    remarks: remarks || 'Direct final authorization by Super Admin',
                    fromStatus: currentStatus,
                    toStatus: 'approved',
                },
            };
        }
        if (action === 'manager_approve' || action === 'approve') {
            return {
                allowed: true,
                nextStatus: 'pending_hr',
                currentStage: 'hr',
                balanceAction: 'none',
                step: {
                    stage: 'manager',
                    action: 'approved',
                    actorUserId: actor.userId || null,
                    actorEmployeeId: actor.employeeId || null,
                    actorName: actor.name,
                    actorRole: actor.role,
                    remarks: remarks || 'Recommended and forwarded to HR',
                    fromStatus: currentStatus,
                    toStatus: 'pending_hr',
                },
            };
        }
        return {
            allowed: false,
            errorCode: 'INVALID_ACTION',
            errorMessage: `Action '${action}' is not valid for leave in 'pending_manager' state.`,
            statusCode: 400,
            nextStatus: currentStatus,
            currentStage: 'manager',
            balanceAction: 'none',
        };
    }
    // =========================================================================
    // Stage D: PENDING_HR
    // =========================================================================
    if (currentStatus === 'pending_hr') {
        if (approvers.skipToSuperAdmin && !isSuperAdmin) {
            return {
                allowed: false,
                errorCode: 'REQUIRES_SUPER_ADMIN_APPROVAL',
                errorMessage: 'Applicant is an HR Manager; final leave approval must be performed by a Super Admin.',
                statusCode: 403,
                nextStatus: currentStatus,
                currentStage: 'hr',
                balanceAction: 'none',
            };
        }
        const isAuthorizedHR = isHR || isSuperAdmin;
        if (!isAuthorizedHR) {
            return {
                allowed: false,
                errorCode: 'FORBIDDEN_HR_APPROVAL',
                errorMessage: 'Access denied: Final leave approval requires HR Manager or Super Admin authorization.',
                statusCode: 403,
                nextStatus: currentStatus,
                currentStage: 'hr',
                balanceAction: 'none',
            };
        }
        if (action === 'reject') {
            if (!remarks || !remarks.trim()) {
                return {
                    allowed: false,
                    errorCode: 'REJECTION_REASON_REQUIRED',
                    errorMessage: 'Rejection reason is required when declining a leave request.',
                    statusCode: 400,
                    nextStatus: currentStatus,
                    currentStage: 'hr',
                    balanceAction: 'none',
                };
            }
            return {
                allowed: true,
                nextStatus: 'rejected',
                currentStage: 'rejected',
                rejectedStage: 'hr',
                balanceAction: 'release',
                step: {
                    stage: 'hr',
                    action: 'rejected',
                    actorUserId: actor.userId || null,
                    actorEmployeeId: actor.employeeId || null,
                    actorName: actor.name,
                    actorRole: actor.role,
                    remarks,
                    fromStatus: currentStatus,
                    toStatus: 'rejected',
                },
            };
        }
        if (action === 'hr_approve' || action === 'approve') {
            return {
                allowed: true,
                nextStatus: 'approved',
                currentStage: 'completed',
                balanceAction: 'finalize',
                step: {
                    stage: 'hr',
                    action: 'approved',
                    actorUserId: actor.userId || null,
                    actorEmployeeId: actor.employeeId || null,
                    actorName: actor.name,
                    actorRole: actor.role,
                    remarks: remarks || 'Authorized and finalized by HR',
                    fromStatus: currentStatus,
                    toStatus: 'approved',
                },
            };
        }
        return {
            allowed: false,
            errorCode: 'INVALID_ACTION',
            errorMessage: `Action '${action}' is not valid for leave in 'pending_hr' state.`,
            statusCode: 400,
            nextStatus: currentStatus,
            currentStage: 'hr',
            balanceAction: 'none',
        };
    }
    // Already Finalized
    return {
        allowed: false,
        errorCode: 'LEAVE_ALREADY_FINALIZED',
        errorMessage: `This leave request is already '${currentStatus}' and cannot be modified.`,
        statusCode: 400,
        nextStatus: currentStatus,
        currentStage: currentStatus,
        balanceAction: 'none',
    };
}
