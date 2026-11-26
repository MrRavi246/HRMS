export interface CtcCalculationInput {
    monthlyCtc: number;
    basicDa?: number;
    hra?: number;
    conveyance?: number;
    specialAllowance?: number;
    bonusAnnual?: number;
    ctcBasicPercent?: number;
    pfApplicable?: boolean;
    pfType?: 'percentage' | 'amount';
    pfValue?: number;
    employerPfApplicable?: boolean;
    employerPfType?: 'percentage' | 'amount';
    employerPfValue?: number;
    ptApplicable?: boolean;
    ptAmount?: number;
    esicApplicable?: boolean;
    esicType?: 'percentage' | 'amount';
    esicValue?: number;
    employerEsicApplicable?: boolean;
    employerEsicType?: 'percentage' | 'amount';
    employerEsicValue?: number;
    advanceBonusApplicable?: boolean;
    advanceBonusAmount?: number;
    tdsMonthly?: number;
    otherDeductions?: number;
}
export interface CtcStructureResult {
    monthlyCtc: number;
    yearlyCtc: number;
    basicDa: number;
    hra: number;
    conveyance: number;
    specialAllowance: number;
    advanceBonus: number;
    grossSalary: number;
    pfEmployee: number;
    pfEmployer: number;
    pfTotal: number;
    pt: number;
    bonusAnnual: number;
    bonusMonthly: number;
    employerEsic: number;
    employeeEsic: number;
    tdsMonthly: number;
    otherDeductions: number;
    employerContribution: number;
    totalDeductions: number;
    netSalary: number;
    bifurcation: {
        netSalary: number;
        pfTotal: number;
        pfEmployee: number;
        pfEmployer: number;
        pt: number;
        bonusMonthly: number;
        bonusAnnual: number;
        esicTotal: number;
        advanceBonus: number;
        monthlyCtc: number;
        yearlyCtc: number;
    };
    identityCheck: boolean;
}
/**
 * Pure calculation function for CTC Salary Structure
 * Single source of truth for backend, APIs, exports, and UI preview
 */
export declare function calculateCtcStructure(input: CtcCalculationInput): CtcStructureResult;
export interface ResolvedEmployeeSalary {
    monthlyCtc: number;
    grossSalary: number;
    basicSalary: number;
    hra: number;
    conveyance: number;
    advanceBonus: number;
    specialAllowance: number;
    allowances: number;
    pf: number;
    employerPf: number;
    esic: number;
    employerEsic: number;
    pt: number;
    tds: number;
    otherDeductions: number;
    bonusMonthly: number;
    totalFixedDeductions: number;
    netSalaryBeforeLop: number;
}
/**
 * Single shared resolver for an employee's monthly compensation components & fixed statutory deductions.
 * Aligns SalaryStructure, SalaryStructureMonth overrides/revisions, PayrollView, Reports, and Exports.
 */
export declare function resolveStructureComponents(ss: any, monthStruct?: {
    source?: string;
    grossSalary?: number;
    monthlyCtc?: number;
    basicDa?: number;
    hra?: number;
    advanceBonus?: number;
    conveyance?: number;
    specialAllowance?: number;
    pfEmployee?: number;
    pfEmployer?: number;
    employeeEsic?: number;
    employerEsic?: number;
    pt?: number;
    bonusMonthly?: number;
    tdsMonthly?: number;
    otherDeductions?: number;
} | null): ResolvedEmployeeSalary;
