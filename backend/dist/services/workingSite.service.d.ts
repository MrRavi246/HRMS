export declare class WorkingSiteService {
    /**
     * Get all active working sites for a company.
     * Synchronizes with branches in the system so working sites represent active campus locations.
     */
    static getWorkingSites(companyId: string): Promise<{
        code: string | null;
        type: string;
        status: string;
        createdAt: Date;
        id: string;
        name: string;
        companyId: string;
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
        createdAt: Date;
        id: string;
        name: string;
        companyId: string;
        updatedAt: Date;
        address: string | null;
    }>;
}
