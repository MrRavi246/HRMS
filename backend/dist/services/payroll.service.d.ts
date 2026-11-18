export interface GeneratePayrollParams {
    month?: string;
    year?: number;
    period?: string;
    confirmInProgress?: boolean;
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
        esicType: string;
        esicValue: number;
        employerEsicApplicable: boolean;
        employerEsicType: string;
        employerEsicValue: number;
        advanceBonusApplicable: boolean;
        advanceBonusAmount: number;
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
        createdAt: Date;
        ctc: number;
        id: string;
        companyId: string;
        updatedAt: Date;
        employeeId: string;
        esicApplicable: boolean;
        esicType: string;
        esicValue: number;
        employerEsicApplicable: boolean;
        employerEsicType: string;
        employerEsicValue: number;
        advanceBonusApplicable: boolean;
        advanceBonusAmount: number;
        hra: number;
        grossSalary: number;
        basicSalary: number;
        conveyance: number;
        specialAllowance: number;
        pfApplicable: boolean;
        pfType: string;
        pfValue: number;
        employerPfApplicable: boolean;
        employerPfType: string;
        employerPfValue: number;
        ptApplicable: boolean;
        ptAmount: number;
        tdsMonthly: number;
        otherDeductions: number;
        otherDeductionsRemarks: string | null;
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
        monthlyCtc: number;
        yearlyCtc: number;
        ctc: number;
        createdAt: Date;
        id: string;
        companyId: string;
        updatedAt: Date;
        employeeId: string;
        esicApplicable: boolean;
        esicType: string;
        esicValue: number;
        employerEsicApplicable: boolean;
        employerEsicType: string;
        employerEsicValue: number;
        advanceBonusApplicable: boolean;
        advanceBonusAmount: number;
        hra: number;
        grossSalary: number;
        basicSalary: number;
        conveyance: number;
        specialAllowance: number;
        pfApplicable: boolean;
        pfType: string;
        pfValue: number;
        employerPfApplicable: boolean;
        employerPfType: string;
        employerPfValue: number;
        ptApplicable: boolean;
        ptAmount: number;
        tdsMonthly: number;
        otherDeductions: number;
        otherDeductionsRemarks: string | null;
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
        search?: string;
        page?: number | string;
        limit?: number | string;
        paginated?: boolean | string;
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
        bonusProvision: any;
        employerEsic: any;
        monthlyCtc: any;
        yearlyCtc: number;
        employerContribution: any;
        periodKey: any;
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
    }[] | {
        data: {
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
            bonusProvision: any;
            employerEsic: any;
            monthlyCtc: any;
            yearlyCtc: number;
            employerContribution: any;
            periodKey: any;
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
        }[];
        payslips: {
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
            bonusProvision: any;
            employerEsic: any;
            monthlyCtc: any;
            yearlyCtc: number;
            employerContribution: any;
            periodKey: any;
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
        }[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }>;
    /**
     * Get detailed single payslip
     */
    static getPayslipById(companyId: string, id: string): Promise<{
        bonusProvision: any;
        employerEsic: any;
        monthlyCtc: any;
        yearlyCtc: number;
        employerContribution: any;
        periodKey: any;
        employee: {
            user: {
                status: string;
                createdAt: Date;
                password: string;
                id: string;
                email: string;
                name: string;
                companyId: string;
                roleId: number;
                phone: string | null;
                avatar: string | null;
                customPermissions: import("../../prisma/generated/client/runtime/library.js").JsonValue | null;
                lastLoginAt: Date | null;
                updatedAt: Date;
            };
            salaryStructure: {
                createdAt: Date;
                ctc: number;
                id: string;
                companyId: string;
                updatedAt: Date;
                employeeId: string;
                esicApplicable: boolean;
                esicType: string;
                esicValue: number;
                employerEsicApplicable: boolean;
                employerEsicType: string;
                employerEsicValue: number;
                advanceBonusApplicable: boolean;
                advanceBonusAmount: number;
                hra: number;
                grossSalary: number;
                basicSalary: number;
                conveyance: number;
                specialAllowance: number;
                pfApplicable: boolean;
                pfType: string;
                pfValue: number;
                employerPfApplicable: boolean;
                employerPfType: string;
                employerPfValue: number;
                ptApplicable: boolean;
                ptAmount: number;
                tdsMonthly: number;
                otherDeductions: number;
                otherDeductionsRemarks: string | null;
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
            createdAt: Date;
            id: string;
            amount: number;
            loanId: string;
            payslipId: string | null;
            deductedMonth: string;
        }[];
        status: string;
        year: number;
        createdAt: Date;
        id: string;
        companyId: string;
        updatedAt: Date;
        month: string;
        employeeId: string;
        hra: number;
        advanceBonus: number;
        grossSalary: number;
        pt: number;
        totalDeductions: number;
        netSalary: number;
        basicSalary: number;
        tds: number;
        remarks: string | null;
        conveyance: number;
        specialAllowance: number;
        overtimePay: number;
        diwaliBonusPayout: number;
        totalEarnings: number;
        pf: number;
        employerPf: number;
        esic: number;
        loanEmi: number;
        diwaliBonusDeduction: number;
        lopDeduction: number;
        gratuity: number;
        workingDays: number;
        unpaidDays: number;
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
