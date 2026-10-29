import { prisma } from '../config/prisma.js';
export class WorkingSiteService {
    /**
     * Get all active working sites for a company.
     * Synchronizes with branches in the system so working sites represent active campus locations.
     */
    static async getWorkingSites(companyId) {
        // 1. Ensure all active system branches exist as working sites
        const branches = await prisma.branch.findMany({
            where: { companyId, status: 'active' },
            orderBy: { name: 'asc' },
        });
        for (const b of branches) {
            const existing = await prisma.workingSite.findFirst({
                where: { companyId, name: b.name },
            });
            if (!existing) {
                await prisma.workingSite.create({
                    data: {
                        companyId,
                        name: b.name,
                        code: b.code,
                        type: b.name.toLowerCase().includes('plant') ? 'plant' : 'office',
                        address: b.address || (b.city ? `${b.city}, ${b.state || ''}` : null),
                        status: 'active',
                    },
                }).catch(() => { });
            }
        }
        let sites = await prisma.workingSite.findMany({
            where: { companyId, status: 'active' },
            orderBy: { name: 'asc' },
        });
        return sites;
    }
    /**
     * Add / create a new working site
     */
    static async createWorkingSite(companyId, data) {
        const trimmedName = data.name.trim();
        if (!trimmedName) {
            throw new Error('Working site name is required');
        }
        const existing = await prisma.workingSite.findFirst({
            where: {
                companyId,
                name: { equals: trimmedName },
            },
        });
        if (existing) {
            if (existing.status !== 'active') {
                return await prisma.workingSite.update({
                    where: { id: existing.id },
                    data: { status: 'active' },
                });
            }
            return existing;
        }
        const code = data.code?.trim() || trimmedName.toUpperCase().replace(/\s+/g, '-').slice(0, 20);
        return await prisma.workingSite.create({
            data: {
                companyId,
                name: trimmedName,
                code,
                type: data.type || (trimmedName.toLowerCase().includes('plant') || trimmedName.toLowerCase().includes('factory') ? 'plant' : 'office'),
                address: data.address || null,
                status: 'active',
            },
        });
    }
}
