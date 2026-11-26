import { prisma } from '../config/prisma.js';
import { AuditService } from './audit.service.js';
import { NotificationService } from './notification.service.js';
import { sanitizeAvatarUrl } from '../utils/avatar.js';
export class ExpenseService {
    static async getClaims(companyId, employeeId, filters) {
        const where = { companyId };
        if (Array.isArray(employeeId)) {
            where.employeeId = { in: employeeId };
        }
        else if (employeeId) {
            where.employeeId = employeeId;
        }
        if (filters?.status && filters.status !== 'all') {
            where.status = filters.status;
        }
        if (filters?.category && filters.category !== 'all') {
            where.category = filters.category;
        }
        if (filters?.search && filters.search.trim()) {
            const q = filters.search.trim();
            where.OR = [
                { title: { contains: q } },
                { category: { contains: q } },
                { employee: { employeeCode: { contains: q } } },
                { employee: { user: { name: { contains: q } } } },
            ];
        }
        const isPaginated = filters?.paginated === true || filters?.paginated === 'true' || filters?.page !== undefined;
        const pageNum = isPaginated ? Math.max(Number(filters?.page) || 1, 1) : 1;
        const take = isPaginated ? Math.min(Math.max(Number(filters?.limit) || 20, 1), 200) : undefined;
        const skip = isPaginated ? (pageNum - 1) * take : undefined;
        const [claims, total] = await Promise.all([
            prisma.expenseClaim.findMany({
                where,
                include: {
                    employee: {
                        select: {
                            id: true,
                            employeeCode: true,
                            department: true,
                            user: {
                                select: {
                                    id: true,
                                    name: true,
                                    avatar: true,
                                },
                            },
                        },
                    },
                },
                orderBy: { date: 'desc' },
                ...(isPaginated ? { skip, take } : {}),
            }),
            isPaginated ? prisma.expenseClaim.count({ where }) : Promise.resolve(0),
        ]);
        const formattedClaims = claims.map((c) => ({
            id: c.id,
            title: c.title,
            category: c.category,
            amount: c.amount,
            date: c.date.toISOString().split('T')[0],
            status: c.status,
            receiptUrl: c.receiptUrl,
            submittedBy: c.employee.user.name,
            avatar: sanitizeAvatarUrl(c.employee.user.avatar, c.employee.id, 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'),
        }));
        if (isPaginated) {
            return {
                data: formattedClaims,
                claims: formattedClaims,
                total,
                page: pageNum,
                limit: take,
                totalPages: Math.ceil(total / take) || 1,
            };
        }
        return formattedClaims;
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
        NotificationService.markEntityResolved(companyId, 'expense', claimId).catch(() => { });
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
