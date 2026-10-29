import { prisma } from '../config/prisma.js';
import { AuditService } from './audit.service.js';
export class AssetService {
    static async getAssets(companyId, filters) {
        const where = { companyId };
        if (filters?.employeeId)
            where.employeeId = filters.employeeId;
        if (filters?.category && filters.category !== 'all')
            where.category = filters.category;
        if (filters?.status && filters.status !== 'all')
            where.status = filters.status;
        const assets = await prisma.asset.findMany({
            where,
            include: {
                employee: {
                    include: {
                        user: { select: { name: true, email: true, avatar: true } },
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
        return assets.map((a) => ({
            id: a.id,
            assetCode: a.assetCode,
            name: a.name,
            category: a.category,
            serialNumber: a.serialNumber,
            status: a.status,
            assignedDate: a.assignedDate ? a.assignedDate.toISOString().split('T')[0] : null,
            warrantyExpiry: a.warrantyExpiry ? a.warrantyExpiry.toISOString().split('T')[0] : 'Corporate Lifetime',
            assignedToId: a.employeeId,
            assignedTo: a.employee?.user?.name || 'Unassigned / Inventory',
            employeeCode: a.employee?.employeeCode,
            department: a.employee?.department,
            avatar: a.employee?.user?.avatar,
        }));
    }
    static async createAsset(companyId, input, actorUser) {
        const assetCode = input.assetCode || `AST-${Date.now().toString().slice(-6)}`;
        const asset = await prisma.asset.create({
            data: {
                companyId,
                assetCode,
                name: input.name,
                category: input.category,
                serialNumber: input.serialNumber,
                employeeId: input.employeeId || null,
                assignedDate: input.employeeId ? new Date() : null,
                warrantyExpiry: input.warrantyExpiry ? new Date(input.warrantyExpiry) : null,
                status: input.employeeId ? 'in_use' : (input.status || 'available'),
            },
            include: {
                employee: {
                    include: { user: { select: { name: true } } },
                },
            },
        });
        await AuditService.record({
            companyId,
            actor: actorUser,
            event: 'ASSET_CREATED',
            category: 'asset',
            action: 'create',
            targetType: 'asset',
            targetId: asset.id,
            targetName: `${asset.name} (${asset.assetCode})`,
            summary: `Registered enterprise asset '${asset.name}' [${asset.assetCode}] (${asset.category})`,
            result: 'success',
            source: 'ui',
            payload: {
                assetId: asset.id,
                assetCode: asset.assetCode,
                name: asset.name,
                category: asset.category,
            },
        }).catch(() => { });
        return asset;
    }
    static async assignAsset(companyId, assetId, employeeId, actorUser) {
        const asset = await prisma.asset.findFirst({
            where: { id: assetId, companyId },
            include: { employee: { include: { user: true } } },
        });
        if (!asset)
            throw new Error('ASSET_NOT_FOUND');
        const updated = await prisma.asset.update({
            where: { id: assetId },
            data: {
                employeeId: employeeId || null,
                assignedDate: employeeId ? new Date() : null,
                status: employeeId ? 'in_use' : 'available',
            },
            include: { employee: { include: { user: true } } },
        });
        await AuditService.record({
            companyId,
            actor: actorUser,
            event: employeeId ? 'ASSET_ASSIGNED' : 'ASSET_UNASSIGNED',
            category: 'asset',
            action: 'assign',
            targetType: 'asset',
            targetId: asset.id,
            targetName: `${asset.name} (${asset.assetCode})`,
            summary: employeeId
                ? `Asset '${asset.name}' [${asset.assetCode}] assigned to ${updated.employee?.user?.name || employeeId}`
                : `Asset '${asset.name}' [${asset.assetCode}] unassigned / returned`,
            previousState: { employeeId: asset.employeeId, status: asset.status },
            newState: { employeeId: updated.employeeId, status: updated.status },
            result: 'success',
            source: 'ui',
            payload: {
                assetId: asset.id,
                assignedToEmployeeId: employeeId,
            },
        }).catch(() => { });
        return updated;
    }
    static async updateStatus(companyId, assetId, status, actorUser) {
        const asset = await prisma.asset.findFirst({ where: { id: assetId, companyId } });
        const updated = await prisma.asset.update({
            where: { id: assetId },
            data: { status },
        });
        await AuditService.record({
            companyId,
            actor: actorUser,
            event: 'ASSET_STATUS_UPDATED',
            category: 'asset',
            action: 'status_change',
            targetType: 'asset',
            targetId: assetId,
            targetName: asset?.name,
            summary: `Asset '${asset?.name || assetId}' status updated to '${status}'`,
            previousState: asset ? { status: asset.status } : undefined,
            newState: { status: updated.status },
            result: 'success',
            source: 'ui',
        }).catch(() => { });
        return updated;
    }
    static async deleteAsset(companyId, assetId, actorUser) {
        const asset = await prisma.asset.findFirst({ where: { id: assetId, companyId } });
        const result = await prisma.asset.delete({
            where: { id: assetId },
        });
        await AuditService.record({
            companyId,
            actor: actorUser,
            event: 'ASSET_DELETED',
            category: 'asset',
            action: 'delete',
            targetType: 'asset',
            targetId: assetId,
            targetName: asset?.name,
            summary: `Asset '${asset?.name || assetId}' [${asset?.assetCode}] deleted`,
            result: 'success',
            source: 'ui',
        }).catch(() => { });
        return result;
    }
}
