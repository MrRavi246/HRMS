import { prisma } from '../config/prisma.js';
/**
 * Normalizes department string across punctuation/spacing variations
 * (e.g. 'HR _ADMIN' & 'HR & Admin' -> 'hradmin', 'QC_QA' & 'QC / QA' -> 'qcqa')
 */
export function normalizeDepartment(dept) {
    return (dept || '')
        .toLowerCase()
        .replace(/&/g, 'and')
        .replace(/[^a-z0-9]/g, '')
        .trim();
}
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
export async function getLeaveApproversFor(companyId, employeeId) {
    const employee = await prisma.employee.findFirst({
        where: {
            companyId,
            OR: [{ id: employeeId }, { employeeCode: employeeId }],
        },
        include: {
            user: {
                include: { role: true },
            },
        },
    });
    if (!employee) {
        return {
            directManagerUserIds: [],
            departmentManagerUserIds: [],
            allManagerUserIds: [],
            approverNames: [],
            skipManagerStage: false,
            skipToSuperAdmin: false,
        };
    }
    const applicantUserId = employee.userId;
    const applicantRole = typeof employee.user?.role === 'string'
        ? employee.user.role
        : employee.user?.role?.name || 'employee';
    // 1. Skip Rules Check
    if (applicantRole === 'hr_manager') {
        return {
            directManagerUserIds: [],
            departmentManagerUserIds: [],
            allManagerUserIds: [],
            approverNames: ['Super Administrator'],
            skipManagerStage: true,
            skipToSuperAdmin: true,
            skipReason: 'HR Manager leave automatically routes to Super Administrator for final sign-off.',
        };
    }
    if (applicantRole === 'department_manager') {
        return {
            directManagerUserIds: [],
            departmentManagerUserIds: [],
            allManagerUserIds: [],
            approverNames: ['HR Management'],
            skipManagerStage: true,
            skipToSuperAdmin: false,
            skipReason: 'Department Manager leave skips department review and proceeds directly to HR.',
        };
    }
    const directManagerUserIds = new Set();
    const departmentManagerUserIds = new Set();
    const approverNames = new Set();
    // 2. Direct Reporting Manager Resolution
    if (employee.reportingManagerId) {
        const rawId = employee.reportingManagerId.trim();
        const cleanId = rawId.replace(/^emp-cmk-|^emp-|^usr-cmk-|^usr-/, '');
        const mgrEmp = await prisma.employee.findFirst({
            where: {
                companyId,
                status: { notIn: ['terminated', 'resigned'] },
                OR: [
                    { id: rawId },
                    { id: cleanId },
                    { id: `emp-cmk-${cleanId}` },
                    { id: `emp-${cleanId}` },
                    { userId: rawId },
                    { userId: cleanId },
                    { userId: `usr-cmk-${cleanId}` },
                    { userId: `usr-${cleanId}` },
                    { employeeCode: rawId },
                    { employeeCode: cleanId },
                ],
            },
            include: { user: true },
        });
        if (mgrEmp?.userId && mgrEmp.userId !== applicantUserId) {
            directManagerUserIds.add(mgrEmp.userId);
            if (mgrEmp.user?.name)
                approverNames.add(mgrEmp.user.name);
        }
    }
    // Fallback to reportingManagerName if no direct manager resolved yet
    if (directManagerUserIds.size === 0 && employee.reportingManagerName && employee.reportingManagerName.trim()) {
        const mgrNameTrim = employee.reportingManagerName.trim();
        const mgrByName = await prisma.employee.findFirst({
            where: {
                companyId,
                status: { notIn: ['terminated', 'resigned'] },
                user: { status: 'active', name: { contains: mgrNameTrim } },
            },
            include: { user: true },
        });
        if (mgrByName?.userId && mgrByName.userId !== applicantUserId) {
            directManagerUserIds.add(mgrByName.userId);
            if (mgrByName.user?.name)
                approverNames.add(mgrByName.user.name);
        }
        else {
            const matchedUsers = await prisma.user.findMany({
                where: {
                    companyId,
                    status: 'active',
                    name: { contains: mgrNameTrim },
                },
                select: { id: true, name: true },
            });
            for (const u of matchedUsers) {
                if (u.id !== applicantUserId) {
                    directManagerUserIds.add(u.id);
                    approverNames.add(u.name);
                }
            }
            // Token-overlap fallback when middle names or word order differ (e.g. "Riddhi Puranik" vs "Riddhi Yogesh Puranik")
            if (directManagerUserIds.size === 0) {
                const mgrParts = mgrNameTrim
                    .toLowerCase()
                    .split(/\s+/)
                    .filter((p) => p.length > 2);
                if (mgrParts.length > 0) {
                    const activeUsers = await prisma.user.findMany({
                        where: { companyId, status: 'active' },
                        select: { id: true, name: true },
                    });
                    for (const u of activeUsers) {
                        if (u.id === applicantUserId || !u.name)
                            continue;
                        const userParts = u.name
                            .toLowerCase()
                            .trim()
                            .split(/\s+/)
                            .filter((p) => p.length > 2);
                        const matchCount = mgrParts.filter((p) => userParts.includes(p)).length;
                        if (matchCount >= 2 || (mgrParts.length === 1 && matchCount === 1)) {
                            directManagerUserIds.add(u.id);
                            approverNames.add(u.name);
                        }
                    }
                }
            }
        }
    }
    // 3. Department Managers Resolution (Applicant's Department)
    const normDept = normalizeDepartment(employee.department);
    if (normDept) {
        // A. Query active employees in the same company & department with department_manager role
        const deptManagers = await prisma.employee.findMany({
            where: {
                companyId,
                status: 'active',
                user: {
                    status: 'active',
                    role: { name: 'department_manager' },
                },
            },
            include: { user: true },
        });
        for (const dm of deptManagers) {
            if (normalizeDepartment(dm.department) === normDept && dm.userId !== applicantUserId) {
                departmentManagerUserIds.add(dm.userId);
                if (dm.user?.name)
                    approverNames.add(dm.user.name);
            }
        }
        // B. Check `departments` table HOD
        const deptRecord = await prisma.department.findFirst({
            where: {
                companyId,
                status: 'active',
            },
        });
        const allDepts = await prisma.department.findMany({
            where: { companyId, status: 'active' },
            select: { name: true, hodName: true },
        });
        for (const d of allDepts) {
            if (normalizeDepartment(d.name) === normDept && d.hodName && d.hodName.trim()) {
                const hodUsers = await prisma.user.findMany({
                    where: {
                        companyId,
                        status: 'active',
                        name: { contains: d.hodName.trim() },
                        role: { name: { in: ['department_manager', 'hr_manager', 'super_admin'] } },
                    },
                    select: { id: true, name: true },
                });
                for (const hu of hodUsers) {
                    if (hu.id !== applicantUserId) {
                        departmentManagerUserIds.add(hu.id);
                        approverNames.add(hu.name);
                    }
                }
            }
        }
    }
    // Combine unique manager user IDs
    const allManagerUserIds = Array.from(new Set([...directManagerUserIds, ...departmentManagerUserIds]));
    return {
        directManagerUserIds: Array.from(directManagerUserIds),
        departmentManagerUserIds: Array.from(departmentManagerUserIds),
        allManagerUserIds,
        approverNames: Array.from(approverNames),
        skipManagerStage: false,
        skipToSuperAdmin: false,
    };
}
