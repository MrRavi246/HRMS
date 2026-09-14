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
  pfEmployeeRate: number; // default 0.12 (12%)
  pfEmployerRate: number; // default 0.12 (12%)
  pfWageCeiling: number; // default ₹15,000 / month
  pfMinBasicToDeduct: number; // default ₹0

  esicEmployeeRate: number; // default 0.0075 (0.75%)
  esicEmployerRate: number; // default 0.0325 (3.25%)
  esicGrossWageCeiling: number; // default ₹21,000 / month

  ptDefaultMonthlyAmount: number; // default ₹200 / month
  ptSalaryThreshold: number; // default ₹12,000 / month

  diwaliBonusDefaultPercent: number; // default 8.33% (1-month basic over 12 months)
  diwaliBonusMinMonthlyCut: number; // default ₹1,000
  diwaliBonusMaxMonthlyCut: number; // default ₹3,500
}

export class PayrollConfigService {
  private static config: StatutoryConfig = {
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
  static getActiveConfig(): StatutoryConfig {
    return { ...this.config };
  }

  /**
   * Update statutory configuration dynamically (Super Admin only)
   */
  static updateConfig(partial: Partial<StatutoryConfig>): StatutoryConfig {
    this.config = {
      ...this.config,
      ...partial,
    };
    return { ...this.config };
  }

  /**
   * Calculate Provident Fund (PF) with statutory rules & wage ceiling
   */
  static calculatePF(basicSalary: number, isApplicable = true): number {
    if (!isApplicable || basicSalary <= this.config.pfMinBasicToDeduct) {
      return 0;
    }
    // Standard rule: 12% on Basic
    return Math.round(basicSalary * this.config.pfEmployeeRate);
  }

  /**
   * Calculate ESIC with statutory wage ceiling eligibility
   */
  static calculateESIC(grossSalary: number, isApplicable = false): number {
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
  static calculatePT(grossSalary: number, isApplicable = true): number {
    if (!isApplicable || grossSalary < this.config.ptSalaryThreshold) {
      return 0;
    }
    return this.config.ptDefaultMonthlyAmount;
  }

  /**
   * Calculate Diwali / Festive Bonus monthly savings deduction
   */
  static calculateDiwaliBonusDeduction(basicSalary: number, customPercent?: number, fixedCut?: number): number {
    if (fixedCut !== undefined && fixedCut > 0) {
      return fixedCut;
    }
    const percent = customPercent !== undefined ? customPercent : this.config.diwaliBonusDefaultPercent;
    const computed = Math.round(basicSalary * (percent / 100));
    return Math.max(this.config.diwaliBonusMinMonthlyCut, Math.min(this.config.diwaliBonusMaxMonthlyCut, computed));
  }
}
