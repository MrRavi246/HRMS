/**
 * Indian Statutory Payroll Configuration Service
 *
 * Configures statutory rates, thresholds, and limits according to Indian Labour & Tax Laws:
 * - Employees' Provident Fund (EPF) Act, 1952
 * - Employees' State Insurance (ESI) Act, 1948
 * - Professional Tax (PT) state schedules (Gujarat / Karnataka / Maharashtra)
 * - Payment of Bonus Act, 1965 (Diwali / Festive Bonus)
 * - Tax Deducted at Source (TDS) under Income Tax Act, 1961
 *
 * All rates are versioned and configurable without code rewrites.
 */
export interface StatutoryConfig {
    pfEmployeeRate: number;
    pfEmployerRate: number;
    pfWageCeiling: number;
    pfMinBasicToDeduct: number;
    esicEmployeeRate: number;
    esicEmployerRate: number;
    esicGrossWageCeiling: number;
    ptDefaultMonthlyAmount: number;
    ptSalaryThreshold: number;
    diwaliBonusDefaultPercent: number;
    diwaliBonusMinMonthlyCut: number;
    diwaliBonusMaxMonthlyCut: number;
}
export declare class PayrollConfigService {
    private static config;
    /**
     * Get active statutory rules
     */
    static getActiveConfig(): StatutoryConfig;
    /**
     * Update statutory configuration dynamically (Super Admin only)
     */
    static updateConfig(partial: Partial<StatutoryConfig>): StatutoryConfig;
    /**
     * Calculate Provident Fund (PF):
     * - Basic >= 25,000: fixed ₹3,000
     * - Basic < 25,000: 12% of Basic
     */
    static calculatePF(basicSalary: number, isApplicable?: boolean): number;
    /**
     * Calculate Employer Provident Fund (ER PF):
     * - Basic >= 25,000: fixed ₹3,250
     * - Basic < 25,000: 13% of Basic
     */
    static calculateEmployerPF(basicSalary: number, isApplicable?: boolean): number;
    /**
     * Calculate ESIC with statutory wage ceiling eligibility (cut from Basic Salary)
     */
    static calculateESIC(grossSalary: number, basicSalary?: number, isApplicable?: boolean): number;
    /**
     * Calculate Professional Tax (PT)
     */
    static calculatePT(grossSalary: number, isApplicable?: boolean): number;
    /**
     * Calculate Diwali / Festive Bonus monthly savings deduction (8.33% of Basic Salary)
     */
    static calculateDiwaliBonusDeduction(basicSalary: number, customPercent?: number, fixedCut?: number): number;
}
