import { PayrollConfigService } from './payrollConfig.service.js';

export interface CtcCalculationInput {
  monthlyCtc: number;
  basicDa?: number;
  hra?: number;
  conveyance?: number;
  specialAllowance?: number;
  bonusAnnual?: number;
  ctcBasicPercent?: number; // Optional company default, default 60%
  pfApplicable?: boolean;
  pfType?: 'percentage' | 'amount';
  pfValue?: number;
  employerPfApplicable?: boolean;
  employerPfType?: 'percentage' | 'amount';
  employerPfValue?: number;
  ptApplicable?: boolean;
  ptAmount?: number;
  esicApplicable?: boolean; // Force ESIC even if gross > 21,000
  esicType?: 'percentage' | 'amount'; // 'percentage' or 'amount'
  esicValue?: number; // Percentage (e.g. 0.75) or fixed monthly amount (e.g. 500)
  employerEsicApplicable?: boolean; // Cut Employer side ESIC from employee side in deduction
  employerEsicType?: 'percentage' | 'amount'; // 'percentage' or 'amount'
  employerEsicValue?: number; // Percentage (e.g. 3.25) or fixed monthly amount (e.g. 683)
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
export function calculateCtcStructure(input: CtcCalculationInput): CtcStructureResult {
  const {
    monthlyCtc,
    basicDa,
    hra,
    conveyance = 0,
    specialAllowance,
    bonusAnnual = 0,
    ctcBasicPercent = 60,
    pfApplicable,
    pfType = 'percentage',
    pfValue,
    employerPfApplicable,
    employerPfType = 'percentage',
    employerPfValue,
    ptApplicable,
    ptAmount,
    esicApplicable,
    esicType = 'percentage',
    esicValue,
    employerEsicApplicable,
    employerEsicType = 'percentage',
    employerEsicValue,
    advanceBonusApplicable = false,
    advanceBonusAmount = 0,
    tdsMonthly = 0,
    otherDeductions = 0,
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

  // Statutory PF Employee P: respect explicit pfApplicable / pfType / pfValue overrides when provided
  const isPfEligible = pfApplicable !== undefined && pfApplicable !== null ? Boolean(pfApplicable) : true;
  let P = 0;
  if (isPfEligible) {
    if (pfType === 'amount') {
      P = Math.round(pfValue !== undefined && pfValue !== null ? pfValue : 0);
    } else if (pfValue !== undefined && pfValue !== null) {
      P = B >= 25000 ? 3000 : Math.round(B * (pfValue / 100));
    } else {
      P = PayrollConfigService.calculatePF(B, true);
    }
  }

  // Statutory PF Employer E: respect explicit employerPfApplicable / employerPfType / employerPfValue overrides when provided
  const isEmployerPfEligible = employerPfApplicable !== undefined && employerPfApplicable !== null
    ? Boolean(employerPfApplicable)
    : true;
  let E = 0;
  if (isEmployerPfEligible) {
    if (employerPfType === 'amount') {
      E = Math.round(employerPfValue !== undefined && employerPfValue !== null ? employerPfValue : 0);
    } else if (employerPfValue !== undefined && employerPfValue !== null) {
      E = B >= 25000 ? 3250 : Math.round(B * (employerPfValue / 100));
    } else {
      E = PayrollConfigService.calculateEmployerPF(B, true);
    }
  }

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

  // Earnings components: use explicit HRA / Conveyance / Special Allowance when supplied; never dump unallocated remainder into specialAllowance
  const conv = Math.max(0, Math.round(conveyance || 0));
  let HRA: number;
  let spec: number;
  if (hra !== undefined && hra !== null && hra >= 0) {
    HRA = Math.round(hra);
    if (HRA > Math.max(0, G - B - advanceBonus)) {
      HRA = Math.max(0, G - B - advanceBonus);
    }
    const rawSpec = specialAllowance !== undefined && specialAllowance !== null
      ? Math.max(0, Math.round(specialAllowance))
      : 0;
    spec = Math.min(rawSpec, Math.max(0, G - B - HRA - conv - advanceBonus));
  } else {
    const rawSpec = specialAllowance !== undefined && specialAllowance !== null
      ? Math.max(0, Math.round(specialAllowance))
      : 0;
    spec = Math.min(rawSpec, Math.max(0, G - B - conv - advanceBonus));
    HRA = Math.max(0, G - B - advanceBonus - conv - spec);
  }

  // Professional Tax: respect explicit ptApplicable / ptAmount when provided
  const isPtEligible = ptApplicable !== undefined && ptApplicable !== null ? Boolean(ptApplicable) : true;
  const PT = isPtEligible
    ? (ptAmount !== undefined && ptAmount !== null ? Math.max(0, Math.round(ptAmount)) : PayrollConfigService.calculatePT(G, true))
    : 0;

  const tds = Math.max(0, Math.round(tdsMonthly || 0));
  const otherDed = Math.max(0, Math.round(otherDeductions || 0));

  // Total deductions cut from Gross/CTC to yield Net:
  // Net = Monthly CTC (Gross) - Employee PF - Employer PF - PT - Bonus - ESIC - TDS - Other Deductions
  const totalDeductions = P + E + PT + bonusMonthly + employeeEsic + employerEsic + tds + otherDed;

  // Net Take-Home: G - Deductions
  const netSalary = Math.max(0, G - totalDeductions);

  // Yearly CTC = Monthly Gross × 12
  const yearlyCtc = G * 12;

  // Bifurcation components:
  // Net + (P + E) + PT + bonusMonthly + (employeeEsic + employerEsic) + tds + otherDed must equal C (Gross)
  const pfTotal = P + E;
  const esicTotal = employeeEsic + employerEsic;
  const bifurcationSum = netSalary + pfTotal + PT + bonusMonthly + esicTotal + tds + otherDed;
  const identityCheck = bifurcationSum === C;

  return {
    monthlyCtc: C,
    yearlyCtc,
    basicDa: B,
    hra: HRA,
    conveyance: conv,
    specialAllowance: spec,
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
    tdsMonthly: tds,
    otherDeductions: otherDed,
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
export function resolveStructureComponents(
  ss: any,
  monthStruct?: {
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
  } | null
): ResolvedEmployeeSalary {
  const grossSalary =
    monthStruct && (monthStruct.grossSalary || 0) > 0
      ? Math.round(monthStruct.grossSalary!)
      : ss?.grossSalary && ss.grossSalary > 0
      ? Math.round(ss.grossSalary)
      : ss?.ctc && ss.ctc > 0
      ? ss.ctc > 80000
        ? Math.round(ss.ctc / 12)
        : Math.round(ss.ctc)
      : 0;

  if (grossSalary <= 0) {
    return {
      monthlyCtc: 0,
      grossSalary: 0,
      basicSalary: 0,
      hra: 0,
      conveyance: 0,
      advanceBonus: 0,
      specialAllowance: 0,
      allowances: 0,
      pf: 0,
      employerPf: 0,
      esic: 0,
      employerEsic: 0,
      pt: 0,
      tds: 0,
      otherDeductions: 0,
      bonusMonthly: 0,
      totalFixedDeductions: 0,
      netSalaryBeforeLop: 0,
    };
  }

  const useMonthOverride = Boolean(monthStruct && monthStruct.source && monthStruct.source !== 'base');

  const basicSalary = useMonthOverride && (monthStruct!.basicDa || 0) > 0
    ? Math.round(monthStruct!.basicDa!)
    : ss?.basicSalary && ss.basicSalary > 0
    ? Math.round(ss.basicSalary)
    : Math.round(grossSalary * 0.6);

  const advanceBonus = useMonthOverride
    ? Math.max(0, Math.round(monthStruct!.advanceBonus || (ss?.advanceBonusApplicable ? ss?.advanceBonusAmount || 0 : 0)))
    : ss?.advanceBonusApplicable
    ? Math.max(0, Math.round(ss.advanceBonusAmount || 0))
    : 0;

  const conveyance = Math.max(0, Math.round((useMonthOverride ? monthStruct!.conveyance : ss?.conveyance) ?? ss?.conveyance ?? 0));

  let hra: number;
  if (useMonthOverride && monthStruct!.hra !== undefined && monthStruct!.hra !== null && (monthStruct!.hra > 0 || (ss?.specialAllowance || 0) > 0)) {
    hra = Math.max(0, Math.round(monthStruct!.hra));
  } else if (ss?.hra !== undefined && ss?.hra !== null && (ss.hra > 0 || (ss.specialAllowance || 0) > 0)) {
    hra = Math.max(0, Math.round(ss.hra));
  } else {
    hra = Math.max(0, grossSalary - basicSalary - advanceBonus - conveyance);
  }
  if (basicSalary + hra + advanceBonus + conveyance > grossSalary) {
    hra = Math.max(0, grossSalary - basicSalary - advanceBonus - conveyance);
  }

  // Respect explicit Special Allowance only (do not route unallocated remainder into specialAllowance by default)
  const rawSpecial = useMonthOverride && monthStruct!.specialAllowance !== undefined
    ? Number(monthStruct!.specialAllowance)
    : Number(ss?.specialAllowance ?? 0);
  const maxAllowedSpecial = Math.max(0, grossSalary - basicSalary - hra - conveyance - advanceBonus);
  const specialAllowance = Math.min(Math.max(0, Math.round(rawSpecial || 0)), maxAllowedSpecial);
  const allowances = specialAllowance + conveyance;

  let pf = 0;
  let employerPf = 0;
  let esic = 0;
  let employerEsic = 0;
  let pt = 0;
  let bonusMonthly = 0;

  if (useMonthOverride) {
    const isExplicitMonthOverride = monthStruct?.source === 'monthly_override';
    pf = !isExplicitMonthOverride && ss?.pfApplicable === false ? 0 : Math.max(0, Math.round(monthStruct!.pfEmployee || 0));
    employerPf = !isExplicitMonthOverride && ss?.employerPfApplicable === false ? 0 : Math.max(0, Math.round(monthStruct!.pfEmployer || 0));
    esic = ss?.esicApplicable === false ? 0 : Math.max(0, Math.round(monthStruct!.employeeEsic || 0));
    employerEsic = ss?.esicApplicable === false || ss?.employerEsicApplicable === false ? 0 : Math.max(0, Math.round(monthStruct!.employerEsic || 0));
    pt = !isExplicitMonthOverride && ss?.ptApplicable === false ? 0 : Math.max(0, Math.round(monthStruct!.pt || 0));
    bonusMonthly = !isExplicitMonthOverride && ss?.diwaliBonusApplicable === false ? 0 : Math.max(0, Math.round(monthStruct!.bonusMonthly || 0));
  } else {
    if (ss?.pfApplicable !== false) {
      if (ss?.pfType === 'amount') {
        pf = Math.round(ss.pfValue || 0);
      } else if (basicSalary >= 25000) {
        pf = 3000;
      } else {
        pf = Math.round(basicSalary * ((ss?.pfValue ?? 12) / 100));
      }
    }

    if (ss?.employerPfApplicable !== false) {
      if (ss?.employerPfType === 'amount') {
        employerPf = Math.round(ss.employerPfValue || 0);
      } else if (basicSalary >= 25000) {
        employerPf = 3250;
      } else {
        employerPf = Math.round(basicSalary * ((ss?.employerPfValue ?? 13) / 100));
      }
    }

    const isEsicApp = ss?.esicApplicable !== undefined && ss?.esicApplicable !== null ? Boolean(ss.esicApplicable) : false;
    if (isEsicApp) {
      if (ss?.esicType === 'amount') {
        esic = Math.round(ss.esicValue || 0);
      } else {
        esic = Math.round(basicSalary * ((ss?.esicValue ?? 0.75) / 100));
      }
    }

    if (isEsicApp && ss?.employerEsicApplicable) {
      if (ss?.employerEsicType === 'amount') {
        employerEsic = Math.round(ss.employerEsicValue || 0);
      } else {
        employerEsic = Math.round(basicSalary * ((ss?.employerEsicValue ?? 3.25) / 100));
      }
    }

    const isPtApp = ss ? ss.ptApplicable !== false : true;
    if (isPtApp) {
      pt = ss?.ptAmount !== undefined && ss?.ptAmount !== null
        ? Math.max(0, Math.round(Number(ss.ptAmount)))
        : (grossSalary >= 12000 ? 200 : 0);
    }

    if (ss && ss.diwaliBonusApplicable === false) {
      bonusMonthly = 0;
    } else if (ss?.diwaliBonusType === 'amount') {
      bonusMonthly = Math.max(0, Math.round(ss.diwaliBonusValue || 0));
    } else if (ss?.diwaliBonusMonthlyDeduction && ss.diwaliBonusMonthlyDeduction > 0) {
      bonusMonthly = Math.round(ss.diwaliBonusMonthlyDeduction);
    } else if (ss) {
      bonusMonthly = Math.round(basicSalary * ((ss.diwaliBonusValue ?? 8.33) / 100));
    }
  }

  const tds = Math.max(0, Math.round(ss?.tdsMonthly ?? monthStruct?.tdsMonthly ?? 0));
  const otherDeductions = Math.max(0, Math.round(ss?.otherDeductions ?? monthStruct?.otherDeductions ?? 0));
  const totalFixedDeductions = pf + employerPf + esic + employerEsic + pt + tds + otherDeductions + bonusMonthly;
  const netSalaryBeforeLop = Math.max(0, grossSalary - totalFixedDeductions);

  return {
    monthlyCtc: grossSalary,
    grossSalary,
    basicSalary,
    hra,
    conveyance,
    advanceBonus,
    specialAllowance,
    allowances,
    pf,
    employerPf,
    esic,
    employerEsic,
    pt,
    tds,
    otherDeductions,
    bonusMonthly,
    totalFixedDeductions,
    netSalaryBeforeLop,
  };
}

