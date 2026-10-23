export interface ApplyLoanInput {
    employeeId: string;
    loanType?: string;
    amount: number;
    tenureMonths: number;
    monthlyEmi?: number;
    status?: string;
    reason?: string;
}
export declare class LoanService {
    /**
     * Get all loans with filtering
     */
    static getLoans(companyId: string, filters?: {
        employeeId?: string;
        status?: string;
    }): Promise<{
        id: string;
        employeeId: string;
        employeeName: string;
        employeeCode: string;
        department: string;
        avatar: string | null;
        loanType: string;
        amount: number;
        monthlyEmi: number;
        tenureMonths: number;
        paidMonths: number;
        totalPaid: number;
        balanceAmount: number;
        status: string;
        disbursedDate: string | null;
        reason: string;
        createdAt: string;
        repaymentsCount: number;
        recentRepayments: {
            id: string;
            createdAt: Date;
            amount: number;
            loanId: string;
            payslipId: string | null;
            deductedMonth: string;
        }[];
    }[]>;
    /**
     * Apply for a new loan or salary advance (Issued by HR)
     */
    static applyLoan(companyId: string, input: ApplyLoanInput): Promise<{
        employee: {
            user: {
                name: string;
                email: string;
            };
        } & {
            shift: string;
            status: string;
            workingSite: string;
            id: string;
            companyId: string;
            createdAt: Date;
            updatedAt: Date;
            employeeCode: string;
            designation: string;
            department: string;
            userId: string;
            departmentId: string | null;
            designationId: string | null;
            branchId: string | null;
            branch: string;
            workingSiteId: string | null;
            reportingManagerId: string | null;
            reportingManagerName: string | null;
            joiningDate: Date;
            phone: string | null;
            shiftId: string | null;
            allowMobilePunch: boolean;
            panNumber: string | null;
            aadharNumber: string | null;
            uanNumber: string | null;
            esicNumber: string | null;
            drivingLicense: string | null;
            passportNumber: string | null;
            voterId: string | null;
            kycStatus: string;
            kycVerifiedAt: Date | null;
            kycVerifiedBy: string | null;
            probationMonths: number;
            probationStartDate: Date | null;
            probationEndDate: Date | null;
            confirmationStatus: string;
            confirmedAt: Date | null;
            sourceCandidateId: string | null;
        };
    } & {
        status: string;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string;
        reason: string | null;
        loanType: string;
        amount: number;
        monthlyEmi: number;
        tenureMonths: number;
        paidMonths: number;
        totalPaid: number;
        balanceAmount: number;
        disbursedDate: Date | null;
    }>;
    /**
     * Update monthly EMI deduction for an active loan
     */
    static updateLoanEmi(companyId: string, loanId: string, monthlyEmi: number): Promise<{
        status: string;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string;
        reason: string | null;
        loanType: string;
        amount: number;
        monthlyEmi: number;
        tenureMonths: number;
        paidMonths: number;
        totalPaid: number;
        balanceAmount: number;
        disbursedDate: Date | null;
    }>;
    /**
     * Approve or reject a loan application (HR / Admin)
     */
    static updateLoanStatus(companyId: string, loanId: string, status: 'active' | 'rejected' | 'completed'): Promise<{
        status: string;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string;
        reason: string | null;
        loanType: string;
        amount: number;
        monthlyEmi: number;
        tenureMonths: number;
        paidMonths: number;
        totalPaid: number;
        balanceAmount: number;
        disbursedDate: Date | null;
    }>;
    /**
     * Get active loan for an employee to deduct in monthly payroll
     */
    static getActiveLoanForEmployee(companyId: string, employeeId: string): Promise<{
        status: string;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string;
        reason: string | null;
        loanType: string;
        amount: number;
        monthlyEmi: number;
        tenureMonths: number;
        paidMonths: number;
        totalPaid: number;
        balanceAmount: number;
        disbursedDate: Date | null;
    } | null>;
    /**
     * Record monthly EMI repayment from payroll execution
     */
    static recordRepayment(loanId: string, amount: number, payslipId: string, deductedMonth: string): Promise<{
        id: string;
        createdAt: Date;
        amount: number;
        loanId: string;
        payslipId: string | null;
        deductedMonth: string;
    } | null>;
    /**
     * Get employee loans summary
     */
    static getSummary(companyId: string): Promise<{
        totalDisbursed: number;
        totalRecovered: number;
        activeBalance: number;
        activeLoansCount: number;
        pendingLoansCount: number;
    }>;
}
