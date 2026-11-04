import { AuthenticatedUser } from '../middleware/auth.middleware.js';
export interface AuthorizedScope {
    role: string;
    companyId: string;
    userId: string;
    employeeId: string | null;
    /** True for super_admin and hr_manager (company-wide permitted access) */
    isCompanyWide: boolean;
    /** True for department_manager */
    isManager: boolean;
    /** True for regular employee */
    isEmployee: boolean;
    /** Direct reporting team employee IDs (excluding self) */
    teamEmployeeIds: string[];
    /**
     * List of employee IDs authorized for this user:
     * - null for super_admin / hr_manager (no filter needed, all permitted)
     * - string[] for department_manager (their direct reporting team members' employee IDs)
     * - string[] for employee ([selfEmployeeId])
     */
    authorizedEmployeeIds: string[] | null;
    /**
     * Helper to verify if a target employee ID is accessible by this caller.
     */
    isEmployeeAuthorized: (targetEmployeeId: string, options?: {
        allowSelf?: boolean;
    }) => boolean;
    /**
     * Constructs Prisma `where` clause for `prisma.employee`:
     * e.g. for a manager: `{ companyId, reportingManagerId: managerEmployeeId, ...additionalFilters }`
     */
    employeeWhere: (baseWhere?: Record<string, any>, options?: {
        includeSelf?: boolean;
    }) => Record<string, any>;
    /**
     * Constructs Prisma `where` clause for records that link via an employee foreign key (default `employeeId`):
     * e.g. for Attendance, Leave, Expense, Task, etc.:
     * for manager: `{ companyId, employeeId: { in: teamEmployeeIds }, ...baseWhere }`
     */
    scopedWhere: (baseWhere?: Record<string, any>, options?: {
        field?: string;
        includeSelf?: boolean;
    }) => Record<string, any>;
}
/**
 * Centralized authorization helper to resolve team and employee scoping.
 *
 * Access rules:
 * - SUPER ADMIN / HR ADMIN: full organization-wide access.
 * - MANAGER / DEPARTMENT MANAGER: strictly limited to employees who report directly to them
 *   (Employee.reportingManagerId === manager.employeeId).
 * - EMPLOYEE: self only.
 */
export declare function getAuthorizedEmployeeScope(user: AuthenticatedUser): Promise<AuthorizedScope>;
