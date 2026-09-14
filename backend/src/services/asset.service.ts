import { prisma } from '../config/prisma.js';

export interface CreateAssetInput {
  name: string;
  category: string; // Laptop, Desktop, Mobile, SIM, Tool, Machine
  serialNumber: string;
  assetCode?: string;
  employeeId?: string;
  warrantyExpiry?: string;
  status?: string;
}

export class AssetService {
  static async getAssets(companyId: string, filters?: { employeeId?: string; category?: string; status?: string }) {
    const where: any = { companyId };
    if (filters?.employeeId) where.employeeId = filters.employeeId;
    if (filters?.category && filters.category !== 'all') where.category = filters.category;
    if (filters?.status && filters.status !== 'all') where.status = filters.status;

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

  static async createAsset(companyId: string, input: CreateAssetInput) {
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

    return asset;
  }

  static async assignAsset(companyId: string, assetId: string, employeeId: string | null) {
    const asset = await prisma.asset.findFirst({
      where: { id: assetId, companyId },
    });

    if (!asset) throw new Error('ASSET_NOT_FOUND');

    const updated = await prisma.asset.update({
      where: { id: assetId },
      data: {
        employeeId: employeeId || null,
        assignedDate: employeeId ? new Date() : null,
        status: employeeId ? 'in_use' : 'available',
      },
    });

    return updated;
  }

  static async updateStatus(companyId: string, assetId: string, status: string) {
    return await prisma.asset.update({
      where: { id: assetId },
      data: { status },
    });
  }

  static async deleteAsset(companyId: string, assetId: string) {
    return await prisma.asset.delete({
      where: { id: assetId },
    });
  }
}
