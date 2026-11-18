import { prisma } from '../config/prisma.js';
/**
 * Centralized authorization helper to resolve team and employee scoping.
 *
 * Access rules:
 * - SUPER ADMIN / HR ADMIN: full organization-wide access.
 * - MANAGER / DEPARTMENT MANAGER: strictly limited to employees who report directly to them
 *   (Employee.reportingManagerId === manager.employeeId).
 * - EMPLOYEE: self only.
 */
export async function getAuthorizedEmployeeScope(user) {
    const role = user.role;
    const companyId = user.companyId;
    // Resolve self employee info
    let selfEmployeeId = user.employee?.id || null;
    let selfEmployeeCode = user.employee?.employeeCode || null;
    let selfUserName = user.name || null;
    if (user.id && (!selfEmployeeId || !selfEmployeeCode || !selfUserName)) {
        const emp = await prisma.employee.findFirst({
            where: { companyId, OR: [{ userId: user.id }, ...(selfEmployeeId ? [{ id: selfEmployeeId }] : [])] },
            select: { id: true, employeeCode: true, user: { select: { name: true } } },
        });
        if (emp) {
            if (!selfEmployeeId)
                selfEmployeeId = emp.id;
            if (!selfEmployeeCode)
                selfEmployeeCode = emp.employeeCode;
            if (!selfUserName && emp.user?.name)
                selfUserName = emp.user.name;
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
    let teamEmployeeIds = [];
    const orConditions = [];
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
            isEmployeeAuthorized: (targetId, options = {}) => {
                if (!targetId)
                    return false;
                if (options.allowSelf && selfEmployeeId && targetId === selfEmployeeId)
                    return true;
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
        isEmployeeAuthorized: (targetId) => Boolean(selfEmployeeId && targetId === selfEmployeeId),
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
