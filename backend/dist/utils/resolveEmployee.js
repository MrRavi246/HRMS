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
    const emp = await prisma.employee.findFirst({
        where: {
            companyId,
            OR: [
                { id: trimmed },
                { employeeCode: trimmed },
                { id: `emp-cmk-${trimmed}` },
                { userId: trimmed },
                { user: { email: trimmed } },
                { user: { name: trimmed } },
            ],
        },
        select: { id: true },
    });
    return emp?.id || null;
}
