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
        deferredMonths: number;
        totalPaid: number;
        balanceAmount: number;
        status: string;
        disbursedDate: string | null;
        reason: string;
        createdAt: string;
        repaymentsCount: number;
        recentRepayments: {
            status: string;
            id: string;
            createdAt: Date;
            updatedAt: Date;
            periodKey: string | null;
            payslipId: string | null;
            deductedMonth: string;
            amount: number;
            loanId: string;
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
        deferredMonths: number;
        totalPaid: number;
        balanceAmount: number;
        status: string;
        disbursedDate: string | null;
        reason: string;
        createdAt: string;
        repayments: {
            id: string;
            amount: number;
            deductedMonth: string;
            periodKey: any;
            status: any;
            payslipId: string | null;
            createdAt: string;
        }[];
    } | null>;
    /**
     * Returns month-by-month loan installment schedule (recovered, deferred, pending, future)
     * for GET /loans/:id/installments.
     */
    static getInstallmentSchedule(companyId: string, loanId: string): Promise<{
        loanId: string;
        employeeId: string;
        employeeCode: string;
        employeeName: string;
        loanType: string;
        amount: number;
        monthlyEmi: number;
        tenureMonths: number;
        paidMonths: number;
        deferredMonths: number;
        effectiveTenureMonths: number;
        totalPaid: number;
        balanceAmount: number;
        status: string;
        installments: import("./payrollLoan.helper.js").LoanInstallmentScheduleItem[];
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
            id: string;
            confirmedAt: Date | null;
            probationEndDate: Date | null;
            joiningDate: Date;
            createdAt: Date;
            department: string;
            branch: string;
            companyId: string;
            userId: string;
            phone: string | null;
            updatedAt: Date;
            employeeCode: string;
            departmentId: string | null;
            designationId: string | null;
            designation: string;
            branchId: string | null;
            workingSite: string;
            workingSiteId: string | null;
            weeklyOff: string;
            reportingManagerId: string | null;
            reportingManagerName: string | null;
            shiftId: string | null;
            payType: string;
            payTypeSource: string;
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
            confirmationStatus: string;
            sourceCandidateId: string | null;
        }) | null;
    } & {
        status: string;
        id: string;
        createdAt: Date;
        reason: string | null;
        companyId: string;
        updatedAt: Date;
        employeeId: string;
        loanType: string;
        amount: number;
        monthlyEmi: number;
        tenureMonths: number;
        paidMonths: number;
        deferredMonths: number;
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
        createdAt: Date;
        reason: string | null;
        companyId: string;
        updatedAt: Date;
        employeeId: string;
        loanType: string;
        amount: number;
        monthlyEmi: number;
        tenureMonths: number;
        paidMonths: number;
        deferredMonths: number;
        totalPaid: number;
        balanceAmount: number;
        disbursedDate: Date | null;
    }>;
    /**
     * Approve or reject a loan application (HR / Admin)
     */
    static updateLoanStatus(companyId: string, loanId: string, status: 'active' | 'rejected' | 'completed' | 'pending'): Promise<{
        status: string;
        id: string;
        createdAt: Date;
        reason: string | null;
        companyId: string;
        updatedAt: Date;
        employeeId: string;
        loanType: string;
        amount: number;
        monthlyEmi: number;
        tenureMonths: number;
        paidMonths: number;
        deferredMonths: number;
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
            status: string;
            id: string;
            createdAt: Date;
            updatedAt: Date;
            periodKey: string | null;
            payslipId: string | null;
            deductedMonth: string;
            amount: number;
            loanId: string;
        };
        loan: {
            status: string;
            id: string;
            createdAt: Date;
            reason: string | null;
            companyId: string;
            updatedAt: Date;
            employeeId: string;
            loanType: string;
            amount: number;
            monthlyEmi: number;
            tenureMonths: number;
            paidMonths: number;
            deferredMonths: number;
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
        id: string;
        createdAt: Date;
        reason: string | null;
        companyId: string;
        updatedAt: Date;
        employeeId: string;
        loanType: string;
        amount: number;
        monthlyEmi: number;
        tenureMonths: number;
        paidMonths: number;
        deferredMonths: number;
        totalPaid: number;
        balanceAmount: number;
        disbursedDate: Date | null;
    }[]>;
    /**
     * Record monthly EMI repayment from payroll execution
     */
    static recordRepayment(loanId: string, amount: number, payslipId: string, deductedMonth: string): Promise<{
        status: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        periodKey: string | null;
        payslipId: string | null;
        deductedMonth: string;
        amount: number;
        loanId: string;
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
