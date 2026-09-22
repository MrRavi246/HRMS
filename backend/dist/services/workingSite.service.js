import { prisma } from '../config/prisma.js';
export class WorkingSiteService {
    /**
     * Get all active working sites for a company.
     * Auto-seeds standard 'Office' and 'Plant' sites if none exist.
     */
    static async getWorkingSites(companyId) {
        let sites = await prisma.workingSite.findMany({
            where: { companyId, status: 'active' },
            orderBy: { createdAt: 'asc' },
        });
        if (sites.length === 0) {
            // Auto-seed defaults: Office and Plant
            await prisma.workingSite.createMany({
                data: [
                    {
                        companyId,
                        name: 'Office',
                        code: 'OFFICE-HQ',
                        type: 'office',
                        status: 'active',
                    },
                    {
                        companyId,
                        name: 'Plant',
                        code: 'PLANT-MAIN',
                        type: 'plant',
                        status: 'active',
                    },
                ],
                skipDuplicates: true,
            });
            sites = await prisma.workingSite.findMany({
                where: { companyId, status: 'active' },
                orderBy: { createdAt: 'asc' },
            });
        }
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
