export interface GeneratePayrollParams {
    month: string;
    year: number;
    diwaliBonusPercent?: number;
    diwaliBonusFixedCut?: number;
    disburseNow?: boolean;
}
export declare class PayrollService {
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
        companyId: string;
        id: string;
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
        companyId: string;
        id: string;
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
                companyId: string;
                email: string;
                name: string;
                id: string;
                roleId: number;
                password: string;
                phone: string | null;
                avatar: string | null;
                customPermissions: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
                lastLoginAt: Date | null;
                createdAt: Date;
                updatedAt: Date;
            };
            salaryStructure: {
                companyId: string;
                id: string;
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
            companyId: string;
            id: string;
            phone: string | null;
            createdAt: Date;
            updatedAt: Date;
            userId: string;
            employeeCode: string;
            departmentId: string | null;
            department: string;
            designationId: string | null;
            designation: string;
            branchId: string | null;
            branch: string;
            workingSite: string;
            workingSiteId: string | null;
            reportingManagerId: string | null;
            reportingManagerName: string | null;
            joiningDate: Date;
            shiftId: string | null;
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
        companyId: string;
        id: string;
        year: number;
        createdAt: Date;
        updatedAt: Date;
        employeeId: string;
        grossSalary: number;
        basicSalary: number;
        hra: number;
        conveyance: number;
        specialAllowance: number;
        month: string;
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
    }[]>;
}
