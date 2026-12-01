export interface LeaveApproversResult {
    directManagerUserIds: string[];
    departmentManagerUserIds: string[];
    allManagerUserIds: string[];
    approverNames: string[];
    skipManagerStage: boolean;
    skipToSuperAdmin: boolean;
    skipReason?: string;
}
/**
 * Normalizes department string across punctuation/spacing variations
 * (e.g. 'HR _ADMIN' & 'HR & Admin' -> 'hradmin', 'QC_QA' & 'QC / QA' -> 'qcqa')
 */
export declare function normalizeDepartment(dept?: string | null): string;
/**
 * Derives eligible manager approvers for an employee's leave request.
 *
 * Rules:
 * 1. Direct reporting manager:
 *    - Employee.reportingManagerId -> Employee.userId
 *    - Fallback: Employee.reportingManagerName exact or fuzzy match against User.name
 * 2. Department managers:
 *    - All active employees in the same company having role 'department_manager' whose
 *      department matches (case-insensitive, trimmed) employee.department.
 *    - Also checks `departments.hodName` where department matches and resolves to User.
 * 3. Strict No Self-Approval:
 *    - The applicant's own userId is ALWAYS excluded from approver lists.
 * 4. Skip Rules:
 *    - If applicant is a 'department_manager': skips manager stage -> forwards directly to HR.
 *    - If applicant is an 'hr_manager': skips to super_admin.
 */
export declare function getLeaveApproversFor(companyId: string, employeeId: string): Promise<LeaveApproversResult>;
