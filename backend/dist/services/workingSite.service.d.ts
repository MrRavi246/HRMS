export declare class WorkingSiteService {
    /**
     * Get all active working sites for a company.
     * Auto-seeds standard 'Office' and 'Plant' sites if none exist.
     */
    static getWorkingSites(companyId: string): Promise<{
        code: string | null;
        type: string;
        status: string;
        companyId: string;
        name: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        address: string | null;
    }[]>;
    /**
     * Add / create a new working site
     */
    static createWorkingSite(companyId: string, data: {
        name: string;
        code?: string;
        type?: string;
        address?: string;
    }): Promise<{
        code: string | null;
        type: string;
        status: string;
        companyId: string;
        name: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        address: string | null;
    }>;
}
