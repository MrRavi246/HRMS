export declare class ExpenseService {
    static getClaims(companyId: string, employeeId?: string): Promise<{
        id: string;
        title: string;
        category: string;
        amount: number;
        date: string;
        status: string;
        receiptUrl: string | null;
        submittedBy: string;
        avatar: string;
    }[]>;
    static submitClaim(companyId: string, employeeId: string, payload: {
        title: string;
        category: string;
        amount: number;
        date: string;
        receiptUrl?: string;
    }): Promise<{
        status: string;
        date: Date;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string;
        approvedById: string | null;
        amount: number;
        category: string;
        title: string;
        receiptUrl: string | null;
    }>;
    static updateClaimStatus(companyId: string, claimId: string, status: 'approved' | 'rejected' | 'paid'): Promise<{
        status: string;
        date: Date;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string;
        approvedById: string | null;
        amount: number;
        category: string;
        title: string;
        receiptUrl: string | null;
    }>;
}
