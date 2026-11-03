import { PayrollConfigService } from './payrollConfig.service.js';

export interface CtcCalculationInput {
  monthlyCtc: number;
  basicDa?: number;
  bonusAnnual?: number;
  ctcBasicPercent?: number; // Optional company default, default 60%
  esicApplicable?: boolean; // Force ESIC even if gross > 21,000
}

export interface CtcStructureResult {
  monthlyCtc: number;
  yearlyCtc: number;
  basicDa: number;
  hra: number;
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
  const { monthlyCtc, basicDa, bonusAnnual = 0, ctcBasicPercent = 60, esicApplicable = false } = input;

  if (typeof monthlyCtc !== 'number' || isNaN(monthlyCtc) || monthlyCtc <= 0) {
    throw new Error('Monthly CTC must be a positive number');
  }

  const C = Math.round(monthlyCtc);
  const bonusAnn = Math.max(0, Math.round(bonusAnnual || 0));
  const bonusMonthly = Math.round(bonusAnn / 12);

  // Basic + DA: user specified or default percent (60%)
  const basicPercent = ctcBasicPercent > 0 && ctcBasicPercent <= 100 ? ctcBasicPercent : 60;
  const B = basicDa !== undefined && basicDa !== null ? Math.round(basicDa) : Math.round(C * (basicPercent / 100));

  if (B < 0) {
    throw new Error('Basic+DA cannot be negative');
  }

  // Gross G = C (Monthly CTC = Monthly Gross Salary)
  const G = C;

  if (B > G) {
    throw new Error('Basic+DA exceeds gross');
  }

  // Statutory rules from PayrollConfigService:
  // PF Employee P: Basic >= 25,000: 3,000; else 12% of Basic
  // PF Employer E: Basic >= 25,000: 3,250; else 13% of Basic
  const P = PayrollConfigService.calculatePF(B, true);
  const E = PayrollConfigService.calculateEmployerPF(B, true);

  // ESIC rule (gross <= 21,000)
  const isEsicEligible = esicApplicable || G <= 21000;
  const employerEsic = isEsicEligible ? Math.round(G * 0.0325) : 0;
  const employeeEsic = isEsicEligible ? Math.round(G * 0.0075) : 0;

  // Employer contribution: E + bonusMonthly + employerEsic
  const employerContribution = E + bonusMonthly + employerEsic;

  // HRA = G - B (balancing figure)
  const HRA = Math.max(0, G - B);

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
      monthlyCtc: C,
      yearlyCtc,
    },
    identityCheck,
  };
}

