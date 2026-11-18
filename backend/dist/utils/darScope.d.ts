import { AuthenticatedUser } from '../middleware/auth.middleware.js';
export interface DarScope {
    /** 'all' for super_admin & hr_manager, 'team' for department_manager and reporting managers, 'self' for employee */
    kind: 'self' | 'team' | 'all';
    /** Caller's own employee ID */
    selfEmployeeId: string | null;
    /** Employee IDs allowed to be viewed/queried. null means company-wide ('all') */
    allowedEmployeeIds: string[] | null;
    /** Employees that this user can review/reject/remind (active team members EXCLUDING self for manager, empty for employee, null for HR/Admin) */
    teamMemberEmployeeIds: string[] | null;
    managerDepartment?: string;
    isManager: boolean;
    isAdminOrHr: boolean;
}
/**
 * Resolve DAR access and review scoping for the authenticated user.
 *
 * Rules:
 * 1. Every employee (employee, department_manager, hr_manager, super_admin) submits their OWN DAR individually.
 * 2. Regular employees see ONLY their own DARs.
 * 3. Department managers & Reporting Managers see their team's DARs + their own DAR.
 *    A manager can NEVER review or reject their own DAR.
 *    Team definition: active/probation employees where reportingManagerId = manager.id (or clean code / user ID) OR
 *    reportingManagerName = manager.name OR department = manager.department.
 * 4. HR managers and super admins have full company visibility and review rights.
 */
export declare function getDarScope(user: AuthenticatedUser): Promise<DarScope>;
