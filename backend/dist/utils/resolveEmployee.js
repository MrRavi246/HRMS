import { prisma } from '../config/prisma.js';
/**
 * Robust utility to resolve an employee's primary ID (e.g. emp-cmk-12)
 * regardless of whether the caller supplied an employeeCode ('12'),
 * direct ID ('emp-cmk-12'), userId, email, or user name.
 */
export async function resolveEmployeeId(companyId, targetId) {
    if (!targetId)
        return null;
    const trimmed = targetId.trim();
    if (!trimmed)
        return null;
    const cleanCode = trimmed.replace(/^emp[-_](cmk[-_])?/i, '').replace(/^cmk[-_]/i, '');
    const emp = await prisma.employee.findFirst({
        where: {
            companyId,
            OR: [
                { id: trimmed },
                { employeeCode: trimmed },
                { employeeCode: cleanCode },
                { id: `emp-cmk-${trimmed}` },
                { id: `emp-cmk-${cleanCode}` },
                { userId: trimmed },
                { user: { email: trimmed } },
                { user: { name: trimmed } },
            ],
        },
        select: { id: true },
    });
    return emp?.id || null;
}
