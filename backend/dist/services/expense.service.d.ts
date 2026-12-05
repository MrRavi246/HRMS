export declare class ExpenseService {
    static getClaims(companyId: string, employeeId?: string | string[], filters?: {
        status?: string;
        category?: string;
        search?: string;
        page?: number | string;
        limit?: number | string;
        paginated?: boolean | string;
    }): Promise<{
        id: string;
        title: string;
        category: string;
        amount: number;
        date: string;
        status: string;
        receiptUrl: string | null;
        submittedBy: string;
        avatar: string | null;
    }[] | {
        data: {
            id: string;
            title: string;
            category: string;
            amount: number;
            date: string;
            status: string;
            receiptUrl: string | null;
            submittedBy: string;
            avatar: string | null;
        }[];
        claims: {
            id: string;
            title: string;
            category: string;
            amount: number;
            date: string;
            status: string;
            receiptUrl: string | null;
            submittedBy: string;
            avatar: string | null;
        }[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }>;
    static submitClaim(companyId: string, employeeId: string, payload: {
        title: string;
        category: string;
        amount: number;
        date: string;
        receiptUrl?: string;
    }, actorUser?: {
        id?: string;
        email?: string;
        role?: string;
    }): Promise<{
        status: string;
        date: Date;
        id: string;
        createdAt: Date;
        category: string;
        companyId: string;
        updatedAt: Date;
        employeeId: string;
        amount: number;
        approvedById: string | null;
        title: string;
        receiptUrl: string | null;
    }>;
    static updateClaimStatus(companyId: string, claimId: string, status: 'approved' | 'rejected' | 'paid', actorUser?: {
        id?: string;
        email?: string;
        role?: string;
    }): Promise<{
        status: string;
        date: Date;
        id: string;
        createdAt: Date;
        category: string;
        companyId: string;
        updatedAt: Date;
        employeeId: string;
        amount: number;
        approvedById: string | null;
        title: string;
        receiptUrl: string | null;
    }>;
}
