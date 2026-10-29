export declare class WorkingSiteService {
    /**
     * Get all active working sites for a company.
     * Synchronizes with branches in the system so working sites represent active campus locations.
     */
    static getWorkingSites(companyId: string): Promise<{
        code: string | null;
        type: string;
        status: string;
        id: string;
        companyId: string;
        name: string;
        address: string | null;
        createdAt: Date;
        updatedAt: Date;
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
        id: string;
        companyId: string;
        name: string;
        address: string | null;
        createdAt: Date;
        updatedAt: Date;
    }>;
}
