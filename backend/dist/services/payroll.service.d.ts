export interface GeneratePayrollParams {
    month: string;
    year: number;
    diwaliBonusPercent?: number;
    diwaliBonusFixedCut?: number;
    disburseNow?: boolean;
}
export declare class PayrollService {
    /**
     * Resolve month index (0-11) from name or string
     */
    static parseMonthIndex(monthInput?: string | number): number;
    /**
     * Helper to determine default salary benchmarks based on role/designation
     */
    static getDefaultSalaryForDesignation(designation?: string, department?: string): {
        ctc: number;
        grossSalary: number;
        basicSalary: number;
        hra: number;
        conveyance: number;
        specialAllowance: number;
        diwaliBonusMonthlyDeduction: number;
        pfApplicable: boolean;
        pfType: string;
        pfValue: number;
        employerPfApplicable: boolean;
        employerPfType: string;
        employerPfValue: number;
        esicApplicable: boolean;
        ptApplicable: boolean;
        ptAmount: number;
        gratuityApplicable: boolean;
        gratuityType: string;
        gratuityValue: number;
        tdsMonthly: number;
        bankName: string;
        accountNumber: string;
        ifscCode: string;
    };
    /**
     * Fetch or initialize salary structure for an employee
     */
    static getOrCreateSalaryStructure(companyId: string, employeeId: string): Promise<{
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string;
        ctc: number;
        grossSalary: number;
        basicSalary: number;
        hra: number;
        conveyance: number;
        specialAllowance: number;
        pfApplicable: boolean;
        pfType: string;
        pfValue: number;
        employerPfApplicable: boolean;
        employerPfType: string;
        employerPfValue: number;
        esicApplicable: boolean;
        ptApplicable: boolean;
        ptAmount: number;
        tdsMonthly: number;
        gratuityApplicable: boolean;
        gratuityType: string;
        gratuityValue: number;
        diwaliBonusApplicable: boolean;
        diwaliBonusType: string;
        diwaliBonusValue: number;
        diwaliBonusMonthlyDeduction: number;
        bankName: string | null;
        accountNumber: string | null;
        ifscCode: string | null;
    }>;
    /**
     * Update salary structure
     */
    static updateSalaryStructure(companyId: string, employeeId: string, data: any): Promise<{
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string;
        ctc: number;
        grossSalary: number;
        basicSalary: number;
        hra: number;
        conveyance: number;
        specialAllowance: number;
        pfApplicable: boolean;
        pfType: string;
        pfValue: number;
        employerPfApplicable: boolean;
        employerPfType: string;
        employerPfValue: number;
        esicApplicable: boolean;
        ptApplicable: boolean;
        ptAmount: number;
        tdsMonthly: number;
        gratuityApplicable: boolean;
        gratuityType: string;
        gratuityValue: number;
        diwaliBonusApplicable: boolean;
        diwaliBonusType: string;
        diwaliBonusValue: number;
        diwaliBonusMonthlyDeduction: number;
        bankName: string | null;
        accountNumber: string | null;
        ifscCode: string | null;
    }>;
    /**
     * Automated, Atomic, and Batch-Optimized Salary Calculation Engine
     * Calculates Gross, PF, Employer PF, ESIC, PT, Gratuity, TDS, Active Loan EMI, and Diwali Bonus Monthly Deduction
     * Guarantees atomic transaction boundaries to prevent partial execution.
     */
    static generateMonthlyPayroll(companyId: string, params: GeneratePayrollParams): Promise<{
        month: string;
        year: number;
        processedEmployeesCount: number;
        skippedExitedCount: number;
        staleExitedPayslips: any[];
        exitedEmployeesWithActiveLoan: any[];
        loanDeductionsCount: number;
        loanDeductions: any[];
        status: string;
    }>;
    /**
     * Get all payslips with filters
     */
    static getPayslips(companyId: string, filters?: {
        employeeId?: string;
        month?: string;
        year?: number;
        status?: string;
    }): Promise<{
        id: string;
        employeeId: string;
        employeeName: string;
        employeeCode: string;
        department: string;
        designation: string;
        avatar: string | null;
        month: string;
        year: number;
        grossSalary: number;
        basicSalary: number;
        hra: number;
        conveyance: number;
        specialAllowance: number;
        overtimePay: number;
        totalEarnings: number;
        pf: number;
        employerPf: number;
        esic: number;
        pt: number;
        tds: number;
        loanEmi: number;
        diwaliBonusDeduction: number;
        lopDeduction: number;
        totalDeductions: number;
        netSalary: number;
        workingDays: number;
        unpaidDays: number;
        payableDays: number;
        attendanceRate: number;
        annualCtc: number;
        grade: string;
        branch: string;
        division: string;
        uanNumber: string;
        pfNumber: string;
        panNumber: string;
        paidDays: number;
        presentDays: number;
        weeklyOffDays: number;
        paidOffDays: number;
        lwpDays: number;
        plDays: number;
        balPlDays: number;
        salaryStructure: {
            ctc: number;
            grossSalary: number;
            basicSalary: number;
            hra: number;
            conveyance: number;
            specialAllowance: number;
            pfApplicable: boolean;
            pfType: string;
            pfValue: number;
            esicApplicable: boolean;
            ptApplicable: boolean;
            tdsMonthly: number;
            diwaliBonusApplicable: boolean;
            diwaliBonusType: string;
            diwaliBonusValue: number;
            bankName: string | null;
            accountNumber: string | null;
            ifscCode: string | null;
        } | null;
        remarks: string | null;
        exitDate: string | null;
        status: string;
        paidOn: string;
        bankAccount: string;
    }[]>;
    /**
     * Get detailed single payslip
     */
    static getPayslipById(companyId: string, id: string): Promise<{
        employee: {
            user: {
                status: string;
                id: string;
                companyId: string;
                name: string;
                createdAt: Date;
                updatedAt: Date;
                phone: string | null;
                roleId: number;
                email: string;
                password: string;
                avatar: string | null;
                customPermissions: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
                lastLoginAt: Date | null;
            };
            salaryStructure: {
                id: string;
                companyId: string;
                createdAt: Date;
                updatedAt: Date;
                employeeId: string;
                ctc: number;
                grossSalary: number;
                basicSalary: number;
                hra: number;
                conveyance: number;
                specialAllowance: number;
                pfApplicable: boolean;
                pfType: string;
                pfValue: number;
                employerPfApplicable: boolean;
                employerPfType: string;
                employerPfValue: number;
                esicApplicable: boolean;
                ptApplicable: boolean;
                ptAmount: number;
                tdsMonthly: number;
                gratuityApplicable: boolean;
                gratuityType: string;
                gratuityValue: number;
                diwaliBonusApplicable: boolean;
                diwaliBonusType: string;
                diwaliBonusValue: number;
                diwaliBonusMonthlyDeduction: number;
                bankName: string | null;
                accountNumber: string | null;
                ifscCode: string | null;
            } | null;
        } & {
            shift: string;
            status: string;
            branch: string;
            id: string;
            companyId: string;
            weeklyOff: string;
            createdAt: Date;
            updatedAt: Date;
            workingSite: string;
            employeeCode: string;
            userId: string;
            departmentId: string | null;
            department: string;
            designationId: string | null;
            designation: string;
            branchId: string | null;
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
        loanRepayments: {
            id: string;
            createdAt: Date;
            amount: number;
            loanId: string;
            payslipId: string | null;
            deductedMonth: string;
        }[];
    } & {
        status: string;
        year: number;
        id: string;
        companyId: string;
        createdAt: Date;
        updatedAt: Date;
        month: string;
        employeeId: string;
        grossSalary: number;
        basicSalary: number;
        hra: number;
        conveyance: number;
        specialAllowance: number;
        overtimePay: number;
        diwaliBonusPayout: number;
        totalEarnings: number;
        pf: number;
        employerPf: number;
        esic: number;
        pt: number;
        tds: number;
        loanEmi: number;
        diwaliBonusDeduction: number;
        lopDeduction: number;
        gratuity: number;
        totalDeductions: number;
        netSalary: number;
        workingDays: number;
        unpaidDays: number;
        remarks: string | null;
        paidOn: string | null;
    }>;
    /**
     * Disburse payroll (mark as paid and generate banking NEFT batch)
     */
    static disbursePayroll(companyId: string, payslipIds?: string[]): Promise<{
        success: boolean;
        disbursedCount: number;
        disbursementDate: string;
    }>;
    /**
     * Payroll Metrics Summary for HR / Admin Dashboard
     */
    static getPayrollSummary(companyId: string, month?: string, year?: number): Promise<{
        month: string;
        totalEmployees: number;
        totalGross: number;
        totalNet: number;
        statutoryEscrow: {
            pf: number;
            esic: number;
            pt: number;
            tds: number;
            total: number;
        };
        internalDeductions: {
            loanEmiRecovered: number;
            diwaliBonusFundAccumulated: number;
            lopDeductions: number;
        };
    }>;
    /**
     * Diwali Bonus Fund Accumulation Summary
     * Shows every employee's monthly bonus deductions and total accumulated balance for the festival payout
     */
    static getDiwaliBonusSummary(companyId: string, year?: number): Promise<{
        employeeId: string;
        employeeName: string;
        employeeCode: string;
        department: string;
        designation: string;
        avatar: string | null;
        monthlyDeduction: number;
        monthsDeductedCount: number;
        totalAccumulatedBonusFund: number;
        totalDisbursed: number;
        currentBonusBalance: number;
        eligibleFestivalPayoutDate: string;
        hasUploadedBonus: boolean;
    }[]>;
}
