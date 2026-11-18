import { prisma } from '../config/prisma.js';
import { AuthenticatedUser } from '../middleware/auth.middleware.js';
import { getAuthorizedEmployeeScope } from './teamScope.js';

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
export async function getDarScope(user: AuthenticatedUser): Promise<DarScope> {
  // Use centralized team scoping to resolve manager reportees across ID formats and employee statuses
  const authScope = await getAuthorizedEmployeeScope(user);
  const companyId = user.companyId;
  const selfEmployeeId = authScope.employeeId;

  // 1. Super Admin and HR Manager: Full company-wide scope
  if (authScope.isCompanyWide) {
    return {
      kind: 'all',
      selfEmployeeId,
      allowedEmployeeIds: null,
      teamMemberEmployeeIds: null, // can review any DAR
      isManager: true,
      isAdminOrHr: true,
    };
  }

  // 2. Department Manager or Employee with Direct Reportees (Reporting Manager):
  if (authScope.isManager && (authScope.teamEmployeeIds.length > 0 || user.role === 'department_manager')) {
    const teamIds = authScope.teamEmployeeIds;

    // Also include same department members if manager has department assigned
    let deptEmployeeIds: string[] = [];
    const dept = user.employee?.department?.trim();
    if (dept) {
      const deptEmployees = await prisma.employee.findMany({
        where: {
          companyId,
          department: dept,
          status: { notIn: ['terminated', 'resigned'] },
        },
        select: { id: true },
      });
      deptEmployeeIds = deptEmployees.map((e) => e.id);
    }

    const allAllowedIds = Array.from(new Set([
      ...(selfEmployeeId ? [selfEmployeeId] : []),
      ...teamIds,
      ...deptEmployeeIds,
    ]));

    const allReviewableIds = Array.from(new Set([
      ...teamIds,
      ...deptEmployeeIds,
    ])).filter((id) => id !== selfEmployeeId);

    return {
      kind: 'team',
      selfEmployeeId,
      // Allowed to view: manager's own report + team members (+ department members if dept manager)
      allowedEmployeeIds: allAllowedIds,
      // Allowed to review/reject: team members ONLY (cannot review self)
      teamMemberEmployeeIds: allReviewableIds,
      managerDepartment: dept,
      isManager: true,
      isAdminOrHr: false,
    };
  }

  // 3. Regular employee with no reportees: Self-only scope
  return {
    kind: 'self',
    selfEmployeeId,
    allowedEmployeeIds: selfEmployeeId ? [selfEmployeeId] : [],
    teamMemberEmployeeIds: [],
    isManager: false,
    isAdminOrHr: false,
  };
}

