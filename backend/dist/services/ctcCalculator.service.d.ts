export interface CtcCalculationInput {
    monthlyCtc: number;
    basicDa?: number;
    bonusAnnual?: number;
    ctcBasicPercent?: number;
    esicApplicable?: boolean;
    esicType?: 'percentage' | 'amount';
    esicValue?: number;
    employerEsicApplicable?: boolean;
    employerEsicType?: 'percentage' | 'amount';
    employerEsicValue?: number;
    advanceBonusApplicable?: boolean;
    advanceBonusAmount?: number;
}
export interface CtcStructureResult {
    monthlyCtc: number;
    yearlyCtc: number;
    basicDa: number;
    hra: number;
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
