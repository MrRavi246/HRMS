import { prisma } from '../config/prisma.js';
import { AuditService } from './audit.service.js';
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
    static async submitClaim(companyId, employeeId, payload, actorUser) {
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
        await AuditService.record({
            companyId,
            actor: actorUser || { id: employeeId },
            event: 'EXPENSE_SUBMITTED',
            category: 'expense',
            action: 'create',
            targetType: 'expense_claim',
            targetId: claim.id,
            targetName: `${claim.category} - ${claim.title}`,
            summary: `Expense claim submitted: ${claim.title} (${claim.category}) for ₹${claim.amount}`,
            result: 'success',
            source: 'ui',
            payload: {
                claimId: claim.id,
                employeeId,
                title: claim.title,
                category: claim.category,
                amount: claim.amount,
            },
        }).catch(() => { });
        return claim;
    }
    static async updateClaimStatus(companyId, claimId, status, actorUser) {
        const existing = await prisma.expenseClaim.findUnique({
            where: { id: claimId },
        });
        const updated = await prisma.expenseClaim.update({
            where: { id: claimId },
            data: { status },
        });
        await AuditService.record({
            companyId,
            actor: actorUser,
            event: `EXPENSE_${status.toUpperCase()}`,
            category: 'expense',
            action: status === 'approved' ? 'approve' : (status === 'rejected' ? 'reject' : 'disburse'),
            targetType: 'expense_claim',
            targetId: updated.id,
            targetName: updated.title,
            summary: `Expense claim '${updated.title}' updated to '${status}'`,
            previousState: existing ? { status: existing.status } : undefined,
            newState: { status: updated.status },
            result: 'success',
            source: 'ui',
            payload: {
                claimId: updated.id,
                status: updated.status,
            },
        }).catch(() => { });
        return updated;
    }
}
