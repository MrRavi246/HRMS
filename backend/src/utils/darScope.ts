import { prisma } from '../config/prisma.js';
import { AuthenticatedUser } from '../middleware/auth.middleware.js';

export interface DarScope {
  /** 'all' for super_admin & hr_manager, 'team' for department_manager, 'self' for employee */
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
 * 3. Department managers see ONLY their team's DARs + their own DAR.
 *    A manager can NEVER review or reject their own DAR.
 *    Team definition: active employees where reportingManagerId = manager.id OR
 *    reportingManagerName = manager.name OR department = manager.department.
 * 4. HR managers and super admins have full company visibility and review rights.
 */
export async function getDarScope(user: AuthenticatedUser): Promise<DarScope> {
  const role = user.role;
  const companyId = user.companyId;

  // Resolve self employee ID
  let selfEmployeeId = user.employee?.id || null;
  let employeeDept = user.employee?.department || null;

  if (!selfEmployeeId) {
    const emp = await prisma.employee.findUnique({
      where: { userId: user.id },
      select: {
        id: true,
        department: true,
      },
    });
    if (emp) {
      selfEmployeeId = emp.id;
      employeeDept = emp.department;
    }
  }

  // 1. Super Admin and HR Manager: Company-wide scope
  if (role === 'super_admin' || role === 'hr_manager') {
    return {
      kind: 'all',
      selfEmployeeId,
      allowedEmployeeIds: null,
      teamMemberEmployeeIds: null, // can review any DAR
      isManager: true,
      isAdminOrHr: true,
    };
  }

  // 2. Department Manager: Scoped to their team
  if (role === 'department_manager') {
    if (!selfEmployeeId) {
      return {
        kind: 'team',
        selfEmployeeId: null,
        allowedEmployeeIds: [],
        teamMemberEmployeeIds: [],
        isManager: true,
        isAdminOrHr: false,
      };
    }

    const dept = employeeDept ? employeeDept.trim() : undefined;
    const managerName = user.name ? user.name.trim() : undefined;

    // Conditions to match team members:
    // 1) Direct reporting by ID
    // 2) Direct reporting by name
    // 3) Same department (if manager has a department assigned)
    const orConditions: any[] = [{ reportingManagerId: selfEmployeeId }];
    if (managerName) {
      orConditions.push({ reportingManagerName: managerName });
    }
    if (dept) {
      orConditions.push({ department: dept });
    }

    const teamEmployees = await prisma.employee.findMany({
      where: {
        companyId,
        id: { not: selfEmployeeId }, // Strictly exclude the manager themselves from the team review list
        status: 'active',
        OR: orConditions,
      },
      select: { id: true },
    });

    const teamIds = teamEmployees.map((e) => e.id);

    return {
      kind: 'team',
      selfEmployeeId,
      // Allowed to view: manager's own report + team members
      allowedEmployeeIds: [selfEmployeeId, ...teamIds],
      // Allowed to review/reject: team members ONLY (cannot review self)
      teamMemberEmployeeIds: teamIds,
      managerDepartment: dept,
      isManager: true,
      isAdminOrHr: false,
    };
  }

  // 3. Regular employee (or any other role): Self-only scope
  return {
    kind: 'self',
    selfEmployeeId,
    allowedEmployeeIds: selfEmployeeId ? [selfEmployeeId] : [],
    teamMemberEmployeeIds: [],
    isManager: false,
    isAdminOrHr: false,
  };
}

