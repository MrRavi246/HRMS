import { prisma } from '../config/prisma.js';
export class ExpenseService {
    static async getClaims(companyId, employeeId) {
        const where = { companyId };
        if (employeeId) {
            where.employeeId = employeeId;
        }
        const claims = await prisma.expenseClaim.findMany({
            where,
            include: {
                employee: {
                    include: { user: true },
                },
            },
            orderBy: { date: 'desc' },
        });
        return claims.map((c) => ({
            id: c.id,
            title: c.title,
            category: c.category,
            amount: c.amount,
            date: c.date.toISOString().split('T')[0],
            status: c.status,
            receiptUrl: c.receiptUrl,
            submittedBy: c.employee.user.name,
            avatar: c.employee.user.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        }));
    }
    static async submitClaim(companyId, employeeId, payload) {
        const claim = await prisma.expenseClaim.create({
            data: {
                companyId,
                employeeId,
                title: payload.title,
                category: payload.category,
                amount: payload.amount,
                date: new Date(payload.date),
                receiptUrl: payload.receiptUrl || null,
                status: 'pending',
            },
        });
        return claim;
    }
    static async updateClaimStatus(companyId, claimId, status) {
        return await prisma.expenseClaim.update({
            where: { id: claimId },
            data: { status },
        });
    }
}
