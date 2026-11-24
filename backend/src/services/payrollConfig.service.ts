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
    pfEmployerRate: 0.13,
    pfWageCeiling: 25000,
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
   * Calculate Provident Fund (PF):
   * - Basic >= 25,000: fixed ₹3,000
   * - Basic < 25,000: 12% of Basic
   */
  static calculatePF(basicSalary: number, isApplicable = true): number {
    if (!isApplicable || basicSalary <= this.config.pfMinBasicToDeduct) {
      return 0;
    }
    if (basicSalary >= 25000) {
      return 3000;
    }
    return Math.round(basicSalary * this.config.pfEmployeeRate);
  }

  /**
   * Calculate Employer Provident Fund (ER PF):
   * - Basic >= 25,000: fixed ₹3,250
   * - Basic < 25,000: 13% of Basic
   */
  static calculateEmployerPF(basicSalary: number, isApplicable = true): number {
    if (!isApplicable || basicSalary <= 0) {
      return 0;
    }
    if (basicSalary >= 25000) {
      return 3250;
    }
    return Math.round(basicSalary * this.config.pfEmployerRate);
  }

  /**
   * Calculate ESIC with statutory wage ceiling eligibility (cut from Basic Salary)
   */
  static calculateESIC(grossSalary: number, basicSalary?: number, isApplicable?: boolean): number {
    // ESIC defaults to mandatory if gross <= ₹21,000 when isApplicable is not explicitly specified.
    // If explicitly provided (e.g. false when unchecked), respect the employer setting.
    const eligible = isApplicable !== undefined && isApplicable !== null
      ? Boolean(isApplicable)
      : grossSalary <= this.config.esicGrossWageCeiling;
    if (!eligible) {
      return 0;
    }
    const basis = basicSalary !== undefined && basicSalary > 0 ? basicSalary : grossSalary;
    return Math.round(basis * this.config.esicEmployeeRate);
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
   * Calculate Diwali / Festive Bonus monthly savings deduction (8.33% of Basic Salary)
   */
  static calculateDiwaliBonusDeduction(basicSalary: number, customPercent?: number, fixedCut?: number): number {
    if (fixedCut !== undefined && fixedCut > 0) {
      return fixedCut;
    }
    const percent = customPercent !== undefined ? customPercent : this.config.diwaliBonusDefaultPercent;
    return Math.round(basicSalary * (percent / 100));
  }
}
