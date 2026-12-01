import assert from 'node:assert';
import {
  transitionLeaveWorkflow,
  WorkflowActor,
  WorkflowApprovers,
  WorkflowRequestTarget,
} from '../utils/leaveWorkflow.js';
import { isLeaveTypeExemptFromSubstitute, getLeaveSettings } from '../utils/leaveSettings.js';

export async function runWorkflowTests() {
  console.log('=== RUNNING PURE LEAVE WORKFLOW & SUBSTITUTE STATE MACHINE TESTS ===\n');

  // Test setup fixtures
  const applicantEmployeeId = 'emp-applicant-01';
  const applicantUserId = 'usr-applicant-01';
  const substituteEmployeeId = 'emp-substitute-02';
  const substituteUserId = 'usr-substitute-02';
  const reportingManagerUserId = 'usr-rep-manager-03';
  const deptManagerUserId = 'usr-dept-manager-04';
  const randomManagerUserId = 'usr-other-manager-05';
  const hrManagerUserId = 'usr-hr-06';
  const superAdminUserId = 'usr-admin-07';

  const defaultApprovers: WorkflowApprovers = {
    directManagerUserIds: [reportingManagerUserId],
    departmentManagerUserIds: [deptManagerUserId],
    allManagerUserIds: [reportingManagerUserId, deptManagerUserId],
    skipManagerStage: false,
    skipToSuperAdmin: false,
  };

  const defaultRequest: WorkflowRequestTarget = {
    id: 'leave-req-100',
    employeeId: applicantEmployeeId,
    substituteEmployeeId,
    substituteApprovalStatus: 'pending',
    status: 'pending_substitute',
    type: 'Casual Leave',
    days: 2,
    startDate: '2026-12-01',
    endDate: '2026-12-02',
  };

  const substituteActor: WorkflowActor = {
    userId: substituteUserId,
    employeeId: substituteEmployeeId,
    name: 'Jane Colleague',
    role: 'employee',
  };

  const applicantActor: WorkflowActor = {
    userId: applicantUserId,
    employeeId: applicantEmployeeId,
    name: 'John Applicant',
    role: 'employee',
  };

  const repManagerActor: WorkflowActor = {
    userId: reportingManagerUserId,
    employeeId: 'emp-rep-manager-03',
    name: 'Robert Boss',
    role: 'department_manager',
  };

  const hrActor: WorkflowActor = {
    userId: hrManagerUserId,
    employeeId: 'emp-hr-06',
    name: 'Helen Resource',
    role: 'hr_manager',
  };

  const superAdminActor: WorkflowActor = {
    userId: superAdminUserId,
    employeeId: null,
    name: 'Admin Master',
    role: 'super_admin',
  };

  // -------------------------------------------------------------------------
  // 1. HAPPY PATH: substitute -> manager -> HR -> approved
  // -------------------------------------------------------------------------
  console.log('Test 1: Happy path progression from pending_substitute to approved');

  // Stage 1: Substitute approves
  const step1 = transitionLeaveWorkflow({
    currentStatus: 'pending_substitute',
    action: 'substitute_approve',
    actor: substituteActor,
    approvers: defaultApprovers,
    request: defaultRequest,
    remarks: 'Happy to cover duties.',
  });
  assert.strictEqual(step1.allowed, true, 'Substitute approval must succeed');
  assert.strictEqual(step1.nextStatus, 'pending_manager', 'Next status must be pending_manager');
  assert.strictEqual(step1.substituteApprovalStatus, 'approved');
  assert.strictEqual(step1.step?.stage, 'substitute');
  assert.strictEqual(step1.step?.action, 'approved');
  assert.strictEqual(step1.step?.actorName, 'Jane Colleague');
  assert.strictEqual(step1.balanceAction, 'none');

  // Stage 2: Reporting manager approves
  const step2 = transitionLeaveWorkflow({
    currentStatus: 'pending_manager',
    action: 'manager_approve',
    actor: repManagerActor,
    approvers: defaultApprovers,
    request: { ...defaultRequest, status: 'pending_manager' },
    remarks: 'Manager approval granted.',
  });
  assert.strictEqual(step2.allowed, true, 'Reporting manager approval must succeed');
  assert.strictEqual(step2.nextStatus, 'pending_hr', 'Next status must be pending_hr');
  assert.strictEqual(step2.step?.stage, 'manager');
  assert.strictEqual(step2.step?.action, 'approved');
  assert.strictEqual(step2.step?.actorName, 'Robert Boss');
  assert.strictEqual(step2.balanceAction, 'none');

  // Stage 3: HR approves
  const step3 = transitionLeaveWorkflow({
    currentStatus: 'pending_hr',
    action: 'hr_approve',
    actor: hrActor,
    approvers: defaultApprovers,
    request: { ...defaultRequest, status: 'pending_hr' },
    remarks: 'All documents in order. Approved.',
  });
  assert.strictEqual(step3.allowed, true, 'HR approval must succeed');
  assert.strictEqual(step3.nextStatus, 'approved', 'Final status must be approved');
  assert.strictEqual(step3.step?.stage, 'hr');
  assert.strictEqual(step3.step?.action, 'approved');
  assert.strictEqual(step3.step?.actorName, 'Helen Resource');
  assert.strictEqual(step3.balanceAction, 'finalize', 'Final approval must finalize balance deduction');
  console.log('✓ Happy path passed');

  // -------------------------------------------------------------------------
  // 2. SUBSTITUTE DECLINE & REASSIGN FLOW
  // -------------------------------------------------------------------------
  console.log('Test 2: Substitute decline, reassign, and cancellation');

  // Substitute declines
  const declineStep = transitionLeaveWorkflow({
    currentStatus: 'pending_substitute',
    action: 'substitute_decline',
    actor: substituteActor,
    approvers: defaultApprovers,
    request: defaultRequest,
    remarks: 'Too busy with project deadlines.',
  });
  assert.strictEqual(declineStep.allowed, true);
  assert.strictEqual(declineStep.nextStatus, 'substitute_declined');
  assert.strictEqual(declineStep.substituteApprovalStatus, 'rejected');
  assert.strictEqual(declineStep.step?.stage, 'substitute');
  assert.strictEqual(declineStep.step?.action, 'declined');

  // Applicant reassigns to new substitute
  const reassignStep = transitionLeaveWorkflow({
    currentStatus: 'substitute_declined',
    action: 'reassign_substitute',
    actor: applicantActor,
    approvers: defaultApprovers,
    request: { ...defaultRequest, status: 'substitute_declined' },
    remarks: 'Picked alternative colleague',
    newSubstituteEmployeeId: 'emp-substitute-08',
  });
  assert.strictEqual(reassignStep.allowed, true);
  assert.strictEqual(reassignStep.nextStatus, 'pending_substitute');
  assert.strictEqual(reassignStep.substituteApprovalStatus, 'pending');
  assert.strictEqual(reassignStep.step?.stage, 'substitute');
  assert.strictEqual(reassignStep.step?.action, 'reassigned');

  // Applicant cancels from substitute_declined state
  const cancelFromDeclined = transitionLeaveWorkflow({
    currentStatus: 'substitute_declined',
    action: 'cancel',
    actor: applicantActor,
    approvers: defaultApprovers,
    request: { ...defaultRequest, status: 'substitute_declined' },
    remarks: 'No longer taking leave',
  });
  assert.strictEqual(cancelFromDeclined.allowed, true);
  assert.strictEqual(cancelFromDeclined.nextStatus, 'cancelled');
  assert.strictEqual(cancelFromDeclined.balanceAction, 'release', 'Cancellation must release balance hold');
  console.log('✓ Substitute decline & reassign flow passed');

  // -------------------------------------------------------------------------
  // 3. REJECTION AT EVERY STAGE
  // -------------------------------------------------------------------------
  console.log('Test 3: Rejections require reasons and release balance holds');

  // Rejection without reason at manager stage must fail
  const rejectNoReason = transitionLeaveWorkflow({
    currentStatus: 'pending_manager',
    action: 'reject',
    actor: repManagerActor,
    approvers: defaultApprovers,
    request: { ...defaultRequest, status: 'pending_manager' },
    remarks: '',
  });
  assert.strictEqual(rejectNoReason.allowed, false);
  assert.strictEqual(rejectNoReason.errorCode, 'REJECTION_REASON_REQUIRED');

  // Manager rejects with reason
  const managerReject = transitionLeaveWorkflow({
    currentStatus: 'pending_manager',
    action: 'reject',
    actor: repManagerActor,
    approvers: defaultApprovers,
    request: { ...defaultRequest, status: 'pending_manager' },
    remarks: 'Critical client milestone during this period',
  });
  assert.strictEqual(managerReject.allowed, true);
  assert.strictEqual(managerReject.nextStatus, 'rejected');
  assert.strictEqual(managerReject.rejectedStage, 'manager');
  assert.strictEqual(managerReject.balanceAction, 'release');
  assert.strictEqual(managerReject.step?.action, 'rejected');

  // HR rejects with reason
  const hrReject = transitionLeaveWorkflow({
    currentStatus: 'pending_hr',
    action: 'reject',
    actor: hrActor,
    approvers: defaultApprovers,
    request: { ...defaultRequest, status: 'pending_hr' },
    remarks: 'Exceeds department consecutive leave limit',
  });
  assert.strictEqual(hrReject.allowed, true);
  assert.strictEqual(hrReject.nextStatus, 'rejected');
  assert.strictEqual(hrReject.rejectedStage, 'hr');
  assert.strictEqual(hrReject.balanceAction, 'release');
  console.log('✓ Stage rejection validations passed');

  // -------------------------------------------------------------------------
  // 4. SELF-APPROVAL PREVENTION
  // -------------------------------------------------------------------------
  console.log('Test 4: Strict no-self-approval rule');

  // Applicant attempting to approve their own request as substitute
  const selfSubstituteApprove = transitionLeaveWorkflow({
    currentStatus: 'pending_substitute',
    action: 'substitute_approve',
    actor: applicantActor,
    approvers: defaultApprovers,
    request: defaultRequest,
  });
  assert.strictEqual(selfSubstituteApprove.allowed, false);
  assert.strictEqual(selfSubstituteApprove.errorCode, 'NO_SELF_APPROVAL');

  // Applicant (even if having manager role) cannot manager-approve own request
  const applicantWithManagerRole: WorkflowActor = {
    ...applicantActor,
    role: 'department_manager',
  };
  const selfManagerApprove = transitionLeaveWorkflow({
    currentStatus: 'pending_manager',
    action: 'manager_approve',
    actor: applicantWithManagerRole,
    approvers: {
      ...defaultApprovers,
      allManagerUserIds: [applicantActor.userId],
    },
    request: { ...defaultRequest, status: 'pending_manager' },
  });
  assert.strictEqual(selfManagerApprove.allowed, false);
  assert.strictEqual(selfManagerApprove.errorCode, 'NO_SELF_APPROVAL');

  // Applicant (even if having HR role) cannot HR-approve own request
  const applicantWithHrRole: WorkflowActor = {
    ...applicantActor,
    role: 'hr_manager',
  };
  const selfHrApprove = transitionLeaveWorkflow({
    currentStatus: 'pending_hr',
    action: 'hr_approve',
    actor: applicantWithHrRole,
    approvers: defaultApprovers,
    request: { ...defaultRequest, status: 'pending_hr' },
  });
  assert.strictEqual(selfHrApprove.allowed, false);
  assert.strictEqual(selfHrApprove.errorCode, 'NO_SELF_APPROVAL');
  console.log('✓ Self-approval prevention passed');

  // -------------------------------------------------------------------------
  // 5. SKIP RULES
  // -------------------------------------------------------------------------
  console.log('Test 5: Skip rules for Department Managers and HR Managers');

  // Dept Manager applicant: Substitute approve routes directly to pending_hr (skips manager stage)
  const deptManagerApprovers: WorkflowApprovers = {
    directManagerUserIds: [],
    departmentManagerUserIds: [],
    allManagerUserIds: [],
    skipManagerStage: true,
    skipReason: 'Applicant is a Department Manager; manager approval stage skipped directly to HR.',
  };

  const subApproveForDeptManager = transitionLeaveWorkflow({
    currentStatus: 'pending_substitute',
    action: 'substitute_approve',
    actor: substituteActor,
    approvers: deptManagerApprovers,
    request: defaultRequest,
    remarks: 'Approved coverage for department head.',
  });
  assert.strictEqual(subApproveForDeptManager.allowed, true);
  assert.strictEqual(subApproveForDeptManager.nextStatus, 'pending_hr', 'Must skip directly to pending_hr');
  assert.strictEqual(subApproveForDeptManager.currentStage, 'hr');

  // HR Manager applicant: Final approval requires super_admin
  const hrApplicantApprovers: WorkflowApprovers = {
    ...defaultApprovers,
    skipToSuperAdmin: true,
    skipReason: 'Applicant is an HR Manager; final approval must be performed by Super Admin.',
  };

  // Peer HR cannot approve
  const peerHrActor: WorkflowActor = {
    userId: 'usr-peer-hr-09',
    name: 'Peer HR',
    role: 'hr_manager',
  };
  const peerHrAttempt = transitionLeaveWorkflow({
    currentStatus: 'pending_hr',
    action: 'hr_approve',
    actor: peerHrActor,
    approvers: hrApplicantApprovers,
    request: { ...defaultRequest, status: 'pending_hr' },
  });
  assert.strictEqual(peerHrAttempt.allowed, false);
  assert.strictEqual(peerHrAttempt.errorCode, 'REQUIRES_SUPER_ADMIN_APPROVAL');

  // Super Admin can approve
  const superAdminFinalApprove = transitionLeaveWorkflow({
    currentStatus: 'pending_hr',
    action: 'hr_approve',
    actor: superAdminActor,
    approvers: hrApplicantApprovers,
    request: { ...defaultRequest, status: 'pending_hr' },
    remarks: 'Super Admin executive signoff',
  });
  assert.strictEqual(superAdminFinalApprove.allowed, true);
  assert.strictEqual(superAdminFinalApprove.nextStatus, 'approved');
  // Super Admin direct approval from pending_manager finalizes leave
  const superAdminDirectApprove = transitionLeaveWorkflow({
    currentStatus: 'pending_manager',
    action: 'hr_approve',
    status: 'approved',
    actor: superAdminActor,
    approvers: defaultApprovers,
    request: { ...defaultRequest, status: 'pending_manager' },
    remarks: 'One-click executive approval',
  });
  assert.strictEqual(superAdminDirectApprove.allowed, true);
  assert.strictEqual(superAdminDirectApprove.nextStatus, 'approved');
  assert.strictEqual(superAdminDirectApprove.balanceAction, 'finalize');

  // Mobile client sending status='pending_hr' without explicit action normalizes to manager_approve
  const mobileForwardStep = transitionLeaveWorkflow({
    currentStatus: 'pending_manager',
    status: 'pending_hr',
    actor: repManagerActor,
    approvers: defaultApprovers,
    request: { ...defaultRequest, status: 'pending_manager' },
  });
  assert.strictEqual(mobileForwardStep.allowed, true);
  assert.strictEqual(mobileForwardStep.nextStatus, 'pending_hr');

  // Legacy 'pending' status with status='approved' or status='pending_hr' also normalizes to manager_approve
  const legacyPendingApprove = transitionLeaveWorkflow({
    currentStatus: 'pending',
    status: 'approved',
    actor: repManagerActor,
    approvers: defaultApprovers,
    request: { ...defaultRequest, status: 'pending' },
  });
  assert.strictEqual(legacyPendingApprove.allowed, true);
  assert.strictEqual(legacyPendingApprove.nextStatus, 'pending_hr');

  console.log('✓ Skip rules passed');

  // -------------------------------------------------------------------------
  // 6. HR ADMINISTRATIVE OVERRIDE
  // -------------------------------------------------------------------------
  console.log('Test 6: Administrative overrides by HR / Super Admin');

  // HR bypass substitute without remarks should fail
  const hrBypassNoRemarks = transitionLeaveWorkflow({
    currentStatus: 'pending_substitute',
    action: 'bypass_substitute',
    actor: hrActor,
    approvers: defaultApprovers,
    request: defaultRequest,
    remarks: '',
  });
  assert.strictEqual(hrBypassNoRemarks.allowed, false);
  assert.strictEqual(hrBypassNoRemarks.errorCode, 'REMARKS_REQUIRED');

  // HR bypass substitute with remarks succeeds and logs override stage
  const hrBypassValid = transitionLeaveWorkflow({
    currentStatus: 'pending_substitute',
    action: 'bypass_substitute',
    actor: hrActor,
    approvers: defaultApprovers,
    request: defaultRequest,
    remarks: 'Substitute on emergency sick leave; manual bypass granted by HR Head.',
  });
  assert.strictEqual(hrBypassValid.allowed, true);
  assert.strictEqual(hrBypassValid.nextStatus, 'pending_manager');
  assert.strictEqual(hrBypassValid.step?.stage, 'override');
  assert.strictEqual(hrBypassValid.step?.action, 'bypassed');
  assert.strictEqual(hrBypassValid.step?.actorName, 'Helen Resource');

  // Regular employee attempting bypass must fail
  const empAttemptBypass = transitionLeaveWorkflow({
    currentStatus: 'pending_substitute',
    action: 'bypass_substitute',
    actor: applicantActor,
    approvers: defaultApprovers,
    request: defaultRequest,
    remarks: 'Trying to bypass',
  });
  assert.strictEqual(empAttemptBypass.allowed, false);
  assert.strictEqual(empAttemptBypass.errorCode, 'FORBIDDEN_OVERRIDE');
  console.log('✓ Administrative override validations passed');

  // -------------------------------------------------------------------------
  // 7. ENFORCEMENT SETTINGS VALIDATION
  // -------------------------------------------------------------------------
  console.log('Test 7: Substitute enforcement policy settings');

  // isLeaveTypeExemptFromSubstitute checks
  assert.strictEqual(isLeaveTypeExemptFromSubstitute('Casual Leave', ['Outdoor Duty']), false);
  assert.strictEqual(isLeaveTypeExemptFromSubstitute('Sick Leave', ['Outdoor Duty']), false);
  assert.strictEqual(isLeaveTypeExemptFromSubstitute('Outdoor Duty', ['Outdoor Duty']), true);
  assert.strictEqual(isLeaveTypeExemptFromSubstitute('outdoor duty', ['Outdoor Duty']), true, 'Case-insensitive exempt match');
  assert.strictEqual(isLeaveTypeExemptFromSubstitute('OD', ['Outdoor Duty', 'OD']), true);

  console.log('✓ Enforcement policy settings passed');

  console.log('\n=== ALL LEAVE WORKFLOW UNIT TESTS PASSED SUCCESSFULLY! ===\n');
}

// Execute tests if run directly
runWorkflowTests().catch((err) => {
  console.error('Workflow unit test failed:', err);
  process.exit(1);
});
