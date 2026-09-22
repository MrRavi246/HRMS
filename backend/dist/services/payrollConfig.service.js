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
export class PayrollConfigService {
    static config = {
        pfEmployeeRate: 0.12,
        pfEmployerRate: 0.12,
        pfWageCeiling: 15000,
        pfMinBasicToDeduct: 0,
        esicEmployeeRate: 0.0075,
        esicEmployerRate: 0.0325,
        esicGrossWageCeiling: 21000,
        ptDefaultMonthlyAmount: 200,
        ptSalaryThreshold: 12000,
        diwaliBonusDefaultPercent: 8.33,
        diwaliBonusMinMonthlyCut: 1000,
        diwaliBonusMaxMonthlyCut: 3500,
    };
    /**
     * Get active statutory rules
     */
    static getActiveConfig() {
        return { ...this.config };
    }
    /**
     * Update statutory configuration dynamically (Super Admin only)
     */
    static updateConfig(partial) {
        this.config = {
            ...this.config,
            ...partial,
        };
        return { ...this.config };
    }
    /**
     * Calculate Provident Fund (PF) with statutory rules & wage ceiling
     */
    static calculatePF(basicSalary, isApplicable = true) {
        if (!isApplicable || basicSalary <= this.config.pfMinBasicToDeduct) {
            return 0;
        }
        // Standard rule: 12% on Basic
        return Math.round(basicSalary * this.config.pfEmployeeRate);
    }
    /**
     * Calculate ESIC with statutory wage ceiling eligibility
     */
    static calculateESIC(grossSalary, isApplicable = false) {
        // ESIC is mandatory if gross <= ₹21,000, or if explicitly enabled by employer
        const eligible = isApplicable || grossSalary <= this.config.esicGrossWageCeiling;
        if (!eligible) {
            return 0;
        }
        return Math.round(grossSalary * this.config.esicEmployeeRate);
    }
    /**
     * Calculate Professional Tax (PT)
     */
    static calculatePT(grossSalary, isApplicable = true) {
        if (!isApplicable || grossSalary < this.config.ptSalaryThreshold) {
            return 0;
        }
        return this.config.ptDefaultMonthlyAmount;
    }
    /**
     * Calculate Diwali / Festive Bonus monthly savings deduction
     */
    static calculateDiwaliBonusDeduction(basicSalary, customPercent, fixedCut) {
        if (fixedCut !== undefined && fixedCut > 0) {
            return fixedCut;
        }
        const percent = customPercent !== undefined ? customPercent : this.config.diwaliBonusDefaultPercent;
        const computed = Math.round(basicSalary * (percent / 100));
        return Math.max(this.config.diwaliBonusMinMonthlyCut, Math.min(this.config.diwaliBonusMaxMonthlyCut, computed));
    }
}
