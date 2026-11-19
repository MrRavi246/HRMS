export interface ApplyLoanInput {
    employeeId: string;
    loanType?: string;
    amount: number;
    tenureMonths: number;
    monthlyEmi?: number;
    status?: string;
    reason?: string;
    disbursedDate?: string | Date;
}
export declare class LoanService {
    /**
     * Get all loans with robust filtering and search
     */
    static getLoans(companyId: string, filters?: {
        employeeId?: string;
        status?: string;
        search?: string;
        loanType?: string;
    }): Promise<{
        id: string;
        employeeId: string;
        employeeName: string;
        employeeCode: string;
        department: string;
        designation: string;
        employeeStatus: string;
        isEmployeeActive: boolean;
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
            createdAt: Date;
            id: string;
            amount: number;
            loanId: string;
            payslipId: string | null;
            deductedMonth: string;
        }[];
    }[]>;
    /**
     * Get single loan details with complete repayment schedule
     */
    static getLoanById(companyId: string, loanId: string): Promise<{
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
        reason: string | null;
        createdAt: string;
        repayments: {
            id: string;
            amount: number;
            deductedMonth: string;
            payslipId: string | null;
            createdAt: string;
        }[];
    } | null>;
    /**
     * Apply for a new loan or salary advance (Issued by HR / Admin)
     */
    static applyLoan(companyId: string, input: ApplyLoanInput): Promise<{
        employee: ({
            user: {
                email: string;
                name: string;
            };
        } & {
            shift: string;
            status: string;
            createdAt: Date;
            id: string;
            department: string;
            branch: string;
            companyId: string;
            userId: string;
            phone: string | null;
            updatedAt: Date;
            weeklyOff: string;
            workingSite: string;
            employeeCode: string;
            departmentId: string | null;
            designationId: string | null;
            designation: string;
            branchId: string | null;
            workingSiteId: string | null;
            reportingManagerId: string | null;
            reportingManagerName: string | null;
            joiningDate: Date;
            shiftId: string | null;
            alwaysPresent: boolean;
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
        }) | null;
    } & {
        status: string;
        createdAt: Date;
        id: string;
        reason: string | null;
        companyId: string;
        updatedAt: Date;
        employeeId: string;
        amount: number;
        loanType: string;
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
        createdAt: Date;
        id: string;
        reason: string | null;
        companyId: string;
        updatedAt: Date;
        employeeId: string;
        amount: number;
        loanType: string;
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
    static updateLoanStatus(companyId: string, loanId: string, status: 'active' | 'rejected' | 'completed' | 'pending'): Promise<{
        status: string;
        createdAt: Date;
        id: string;
        reason: string | null;
        companyId: string;
        updatedAt: Date;
        employeeId: string;
        amount: number;
        loanType: string;
        monthlyEmi: number;
        tenureMonths: number;
        paidMonths: number;
        totalPaid: number;
        balanceAmount: number;
        disbursedDate: Date | null;
    }>;
    /**
     * Delete / Cancel a loan record
     */
    static deleteLoan(companyId: string, loanId: string): Promise<{
        success: boolean;
    }>;
    /**
     * Record manual repayment / lump sum settlement outside payroll
     */
    static recordManualRepayment(companyId: string, loanId: string, amount: number, note?: string): Promise<{
        repayment: {
            createdAt: Date;
            id: string;
            amount: number;
            loanId: string;
            payslipId: string | null;
            deductedMonth: string;
        };
        loan: {
            status: string;
            createdAt: Date;
            id: string;
            reason: string | null;
            companyId: string;
            updatedAt: Date;
            employeeId: string;
            amount: number;
            loanType: string;
            monthlyEmi: number;
            tenureMonths: number;
            paidMonths: number;
            totalPaid: number;
            balanceAmount: number;
            disbursedDate: Date | null;
        };
    }>;
    /**
     * Get active loans for an employee
     */
    static getActiveLoansForEmployee(companyId: string, employeeId: string): Promise<{
        status: string;
        createdAt: Date;
        id: string;
        reason: string | null;
        companyId: string;
        updatedAt: Date;
        employeeId: string;
        amount: number;
        loanType: string;
        monthlyEmi: number;
        tenureMonths: number;
        paidMonths: number;
        totalPaid: number;
        balanceAmount: number;
        disbursedDate: Date | null;
    }[]>;
    /**
     * Record monthly EMI repayment from payroll execution
     */
    static recordRepayment(loanId: string, amount: number, payslipId: string, deductedMonth: string): Promise<{
        createdAt: Date;
        id: string;
        amount: number;
        loanId: string;
        payslipId: string | null;
        deductedMonth: string;
    } | null>;
    /**
     * Get overall loans summary and recovery health
     */
    static getSummary(companyId: string): Promise<{
        totalDisbursed: number;
        totalRecovered: number;
        activeBalance: number;
        activeMonthlyRun: number;
        activeLoansCount: number;
        pendingLoansCount: number;
        completedLoansCount: number;
        totalLoansCount: number;
        recoveryRate: number;
    }>;
}
