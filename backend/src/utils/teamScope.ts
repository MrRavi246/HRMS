import { prisma } from '../config/prisma.js';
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
  isEmployeeAuthorized: (targetEmployeeId: string, options?: { allowSelf?: boolean }) => boolean;
  /**
   * Constructs Prisma `where` clause for `prisma.employee`:
   * e.g. for a manager: `{ companyId, reportingManagerId: managerEmployeeId, ...additionalFilters }`
   */
  employeeWhere: (baseWhere?: Record<string, any>, options?: { includeSelf?: boolean }) => Record<string, any>;
  /**
   * Constructs Prisma `where` clause for records that link via an employee foreign key (default `employeeId`):
   * e.g. for Attendance, Leave, Expense, Task, etc.:
   * for manager: `{ companyId, employeeId: { in: teamEmployeeIds }, ...baseWhere }`
   */
  scopedWhere: (baseWhere?: Record<string, any>, options?: { field?: string; includeSelf?: boolean }) => Record<string, any>;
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
export async function getAuthorizedEmployeeScope(user: AuthenticatedUser): Promise<AuthorizedScope> {
  const role = user.role;
  const companyId = user.companyId;

  // Resolve self employee info
  let selfEmployeeId = user.employee?.id || null;
  let selfEmployeeCode = (user.employee as any)?.employeeCode || null;
  let selfUserName = user.name || null;

  if (user.id && (!selfEmployeeId || !selfEmployeeCode || !selfUserName)) {
    const emp = await prisma.employee.findFirst({
      where: { companyId, OR: [{ userId: user.id }, ...(selfEmployeeId ? [{ id: selfEmployeeId }] : [])] },
      select: { id: true, employeeCode: true, user: { select: { name: true } } },
    });
    if (emp) {
      if (!selfEmployeeId) selfEmployeeId = emp.id;
      if (!selfEmployeeCode) selfEmployeeCode = emp.employeeCode;
      if (!selfUserName && emp.user?.name) selfUserName = emp.user.name;
    }
  }

  // 1. Super Admin and HR Manager: Full organization-wide access
  if (role === 'super_admin' || role === 'hr_manager') {
    return {
      role,
      companyId,
      userId: user.id,
      employeeId: selfEmployeeId,
      isCompanyWide: true,
      isManager: true,
      isEmployee: false,
      teamEmployeeIds: [],
      authorizedEmployeeIds: null, // null means no employee-level restriction within companyId
      isEmployeeAuthorized: () => true,
      employeeWhere: (baseWhere = {}) => ({ companyId, ...baseWhere }),
      scopedWhere: (baseWhere = {}) => ({ companyId, ...baseWhere }),
    };
  }

  // Find direct reportees for this manager/employee
  let teamEmployeeIds: string[] = [];
  const orConditions: any[] = [];
  if (selfEmployeeId) {
    const cleanEmpId = selfEmployeeId.replace(/^emp-cmk-|^emp-/, '');
    orConditions.push({ reportingManagerId: selfEmployeeId });
    orConditions.push({ reportingManagerId: cleanEmpId });
    orConditions.push({ reportingManagerId: `emp-cmk-${cleanEmpId}` });
    orConditions.push({ reportingManagerId: `emp-${cleanEmpId}` });
  }
  if (user.id) {
    const cleanUserId = user.id.replace(/^usr-cmk-|^usr-/, '');
    orConditions.push({ reportingManagerId: user.id });
    orConditions.push({ reportingManagerId: cleanUserId });
  }
  if (selfEmployeeCode) {
    orConditions.push({ reportingManagerId: selfEmployeeCode });
  }
  if (selfUserName) {
    orConditions.push({ reportingManagerName: selfUserName });
    orConditions.push({ reportingManagerName: { contains: selfUserName } });
  }

  if (orConditions.length > 0) {
    const reports = await prisma.employee.findMany({
      where: {
        companyId,
        status: { notIn: ['terminated', 'resigned'] },
        OR: orConditions,
      },
      select: { id: true },
    });
    teamEmployeeIds = Array.from(new Set(reports.map((r) => r.id).filter((id) => id !== selfEmployeeId)));
  }

  const hasReports = teamEmployeeIds.length > 0;

  // 2. Department Manager or Employee with Direct Reportees:
  if (role === 'department_manager' || hasReports) {
    const teamSet = new Set(teamEmployeeIds);

    return {
      role,
      companyId,
      userId: user.id,
      employeeId: selfEmployeeId,
      isCompanyWide: false,
      isManager: true,
      isEmployee: !hasReports,
      teamEmployeeIds,
      authorizedEmployeeIds: teamEmployeeIds,
      isEmployeeAuthorized: (targetId: string, options = {}) => {
        if (!targetId) return false;
        if (options.allowSelf && selfEmployeeId && targetId === selfEmployeeId) return true;
        return teamSet.has(targetId);
      },
      employeeWhere: (baseWhere = {}, options = {}) => {
        if (options.includeSelf && selfEmployeeId) {
          return {
            companyId,
            OR: [
              ...orConditions,
              { id: selfEmployeeId },
            ],
            ...baseWhere,
          };
        }
        return {
          companyId,
          OR: orConditions.length > 0 ? orConditions : [{ id: 'unmatched-manager-never' }],
          ...baseWhere,
        };
      },
      scopedWhere: (baseWhere = {}, options = {}) => {
        const field = options.field || 'employeeId';
        const targetIds = options.includeSelf && selfEmployeeId
          ? [...teamEmployeeIds, selfEmployeeId]
          : teamEmployeeIds;
        return {
          companyId,
          [field]: { in: targetIds.length > 0 ? targetIds : ['unmatched-scope-never'] },
          ...baseWhere,
        };
      },
    };
  }

  // 3. Regular Employee: Strictly limited to self
  const selfList = selfEmployeeId ? [selfEmployeeId] : [];
  return {
    role,
    companyId,
    userId: user.id,
    employeeId: selfEmployeeId,
    isCompanyWide: false,
    isManager: false,
    isEmployee: true,
    teamEmployeeIds: [],
    authorizedEmployeeIds: selfList,
    isEmployeeAuthorized: (targetId: string) => Boolean(selfEmployeeId && targetId === selfEmployeeId),
    employeeWhere: (baseWhere = {}) => ({
      companyId,
      id: selfEmployeeId || 'unmatched-employee-never',
      ...baseWhere,
    }),
    scopedWhere: (baseWhere = {}, options = {}) => {
      const field = options.field || 'employeeId';
      return {
        companyId,
        [field]: selfEmployeeId || 'unmatched-employee-never',
        ...baseWhere,
      };
    },
  };
}

