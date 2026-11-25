import { PayrollConfigService } from './payrollConfig.service.js';

export interface CtcCalculationInput {
  monthlyCtc: number;
  basicDa?: number;
  bonusAnnual?: number;
  ctcBasicPercent?: number; // Optional company default, default 60%
  esicApplicable?: boolean; // Force ESIC even if gross > 21,000
  esicType?: 'percentage' | 'amount'; // 'percentage' or 'amount'
  esicValue?: number; // Percentage (e.g. 0.75) or fixed monthly amount (e.g. 500)
  employerEsicApplicable?: boolean; // Cut Employer side ESIC from employee side in deduction
  employerEsicType?: 'percentage' | 'amount'; // 'percentage' or 'amount'
  employerEsicValue?: number; // Percentage (e.g. 3.25) or fixed monthly amount (e.g. 683)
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
export function calculateCtcStructure(input: CtcCalculationInput): CtcStructureResult {
  const {
    monthlyCtc,
    basicDa,
    bonusAnnual = 0,
    ctcBasicPercent = 60,
    esicApplicable,
    esicType = 'percentage',
    esicValue,
    employerEsicApplicable,
    employerEsicType = 'percentage',
    employerEsicValue,
    advanceBonusApplicable = false,
    advanceBonusAmount = 0,
  } = input;

  if (typeof monthlyCtc !== 'number' || isNaN(monthlyCtc) || monthlyCtc <= 0) {
    throw new Error('Monthly CTC must be a positive number');
  }

  const C = Math.round(monthlyCtc);
  const bonusAnn = Math.max(0, Math.round(bonusAnnual || 0));
  const bonusMonthly = Math.round(bonusAnn / 12);

  // Advance Bonus (Optional component forming part of Gross: Basic + HRA + Advance Bonus)
  const advanceBonus = advanceBonusApplicable && advanceBonusAmount > 0
    ? Math.max(0, Math.round(advanceBonusAmount))
    : 0;

  // Basic + DA: user specified or default percent (60%)
  const basicPercent = ctcBasicPercent > 0 && ctcBasicPercent <= 100 ? ctcBasicPercent : 60;
  const B = basicDa !== undefined && basicDa !== null ? Math.round(basicDa) : Math.round(C * (basicPercent / 100));

  if (B < 0) {
    throw new Error('Basic+DA cannot be negative');
  }

  // Gross G = C (Monthly CTC = Monthly Gross Salary)
  const G = C;

  if (B + advanceBonus > G) {
    throw new Error('Basic+DA and Advance Bonus together exceed gross salary');
  }

  // Statutory rules from PayrollConfigService:
  // PF Employee P: Basic >= 25,000: 3,000; else 12% of Basic
  // PF Employer E: Basic >= 25,000: 3,250; else 13% of Basic
  const P = PayrollConfigService.calculatePF(B, true);
  const E = PayrollConfigService.calculateEmployerPF(B, true);

  // ESIC rules (Employee & Employer side contributions cut from Basic Salary)
  // Under statutory rules in India, ESIC eligibility defaults to Gross <= 21,000 when unspecified.
  // When explicitly configured (e.g. unchecked to false), respect the setting and do NOT deduct ESIC.
  const isEsicEligible = esicApplicable !== undefined && esicApplicable !== null
    ? Boolean(esicApplicable)
    : G <= 21000;
  let employeeEsic = 0;
  if (isEsicEligible) {
    if (esicType === 'amount') {
      employeeEsic = Math.round(esicValue !== undefined && esicValue !== null ? esicValue : 0);
    } else {
      const pct = esicValue !== undefined && esicValue !== null ? esicValue : 0.75;
      employeeEsic = Math.round(B * (pct / 100));
    }
  }

  // Employer ESIC option: cut from employee side in deduction (computed from Basic Salary B)
  // Only eligible if ESIC as a whole is eligible, and employerEsicApplicable is not explicitly false
  const isEmployerEsicEligible = isEsicEligible && (employerEsicApplicable !== undefined && employerEsicApplicable !== null
    ? Boolean(employerEsicApplicable)
    : isEsicEligible);

  let employerEsic = 0;
  if (isEmployerEsicEligible) {
    if (employerEsicType === 'amount') {
      employerEsic = Math.round(
        employerEsicValue !== undefined && employerEsicValue !== null
          ? employerEsicValue
          : (employeeEsic > 0 ? employeeEsic * (3.25 / 0.75) : 0)
      );
    } else {
      const erPct = employerEsicValue !== undefined && employerEsicValue !== null ? employerEsicValue : 3.25;
      employerEsic = Math.round(B * (erPct / 100));
    }
  }

  // Employer contribution: E + bonusMonthly + employerEsic
  const employerContribution = E + bonusMonthly + employerEsic;

  // HRA = G - B - advanceBonus (balancing figure)
  const HRA = Math.max(0, G - B - advanceBonus);

  // Professional Tax: Gross >= 12,000: 200; else 0
  const PT = PayrollConfigService.calculatePT(G, true);

  // Total deductions cut from Gross/CTC to yield Net:
  // Net = Monthly CTC (Gross) - Employee PF - Employer PF - PT - Bonus - ESIC
  const totalDeductions = P + E + PT + bonusMonthly + employeeEsic + employerEsic;

  // Net Take-Home: G - Deductions
  const netSalary = Math.max(0, G - totalDeductions);

  // Yearly CTC = Monthly Gross × 12
  const yearlyCtc = G * 12;

  // Bifurcation components:
  // Net + (P + E) + PT + bonusMonthly + (employeeEsic + employerEsic) must equal C (Gross)
  const pfTotal = P + E;
  const esicTotal = employeeEsic + employerEsic;
  const bifurcationSum = netSalary + pfTotal + PT + bonusMonthly + esicTotal;
  const identityCheck = bifurcationSum === C;

  return {
    monthlyCtc: C,
    yearlyCtc,
    basicDa: B,
    hra: HRA,
    advanceBonus,
    grossSalary: G,
    pfEmployee: P,
    pfEmployer: E,
    pfTotal,
    pt: PT,
    bonusAnnual: bonusAnn,
    bonusMonthly,
    employerEsic,
    employeeEsic,
    employerContribution,
    totalDeductions,
    netSalary,
    bifurcation: {
      netSalary,
      pfTotal,
      pfEmployee: P,
      pfEmployer: E,
      pt: PT,
      bonusMonthly,
      bonusAnnual: bonusAnn,
      esicTotal,
      advanceBonus,
      monthlyCtc: C,
      yearlyCtc,
    },
    identityCheck,
  };
}

