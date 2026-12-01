import React, { useState, useEffect, useMemo } from 'react';
import {
  DollarSign,
  Building2,
  Factory,
  ShieldCheck,
  Gift,
  Plus,
  Percent,
  Coins,
  Check,
  Sparkles,
  Sliders,
  Warehouse,
  Receipt,
  Award,
  CreditCard,
  Building,
  Calculator,
  RotateCcw,
  CheckCircle,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Info,
  TrendingUp,
  Layers,
  Tag,
  HelpCircle,
  Download,
  Calendar,
} from 'lucide-react';
import { useHRMS } from '../../context/HRMSContext';
import { loanService, employeeService, exportService } from '../../services/api';
import { MasterModal } from '../common/MasterModal';
import { Button } from '../common/Button';
import { ModalLoader, ButtonLoader } from '../common/Loader';
import { getDiffPayload, isFormDirty } from '../../utils/partialUpdate';
import { queryClient } from '../../queryClient';
import { generateAvailablePeriods } from '../../utils/istDate';

export const EditCompensationModal: React.FC = () => {
  const {
    modalState,
    setModalState,
    workingSites,
    addWorkingSite,
    updateEmployeeCompensation,
    updateEmployeeWorkingSite,
    selectedEmployee,
    showToast,
    setActiveTab,
  } = useHRMS();

  const emp = modalState.editCompensation || selectedEmployee;
  const [workerCompensationInfo, setWorkerCompensationInfo] = useState<{
    isDailyWage: boolean;
    lastWageRate: number | null;
    lastWagePeriodKey: string | null;
  }>({
    isDailyWage: (emp as any)?.payType === 'daily_wage',
    lastWageRate: (emp as any)?.lastWageRate ?? null,
    lastWagePeriodKey: (emp as any)?.lastWagePeriodKey ?? null,
  });

  // Active Navigation Tab for clean, focused workflow
  const [activeSection, setActiveSection] = useState<'wages' | 'deductions' | 'loans_site' | 'all'>('wages');

  const [monthlyCtc, setMonthlyCtc] = useState<number>(45000);
  const [annualCtc, setAnnualCtc] = useState<number>(540000);

  // Gross and Wage breakdown: Basic Salary, HRA & Special Allowance
  // Breakdown mode: 'manual' (Amount edit, auto-calculates %) | 'percentage' (% edit, auto-calculates ₹)
  const [breakdownMode, setBreakdownMode] = useState<'manual' | 'percentage'>('manual');
  const [grossSalary, setGrossSalary] = useState<number>(45000);
  const [basicSalary, setBasicSalary] = useState<number>(27000);
  const [hra, setHra] = useState<number>(18000);
  const [specialAllowance, setSpecialAllowance] = useState<number>(0);
  const [conveyance, setConveyance] = useState<number>(0);
  const [basicPercent, setBasicPercent] = useState<number>(60);
  const [hraPercent, setHraPercent] = useState<number>(40);
  const [specialAllowancePercent, setSpecialAllowancePercent] = useState<number>(0);

  // Advance Bonus (Optional component of Monthly Wages: BASIC + HRA + ADVANCE BONUS)
  const [advanceBonusApplicable, setAdvanceBonusApplicable] = useState<boolean>(false);
  const [advanceBonusAmount, setAdvanceBonusAmount] = useState<number>(0);

  // ESIC settings - configurable by amount or percentage (Std 0.75% of Gross)
  const [esicApplicable, setEsicApplicable] = useState<boolean>(false);
  const [esicType, setEsicType] = useState<'percentage' | 'amount'>('percentage');
  const [esicValue, setEsicValue] = useState<number>(0.75);

  // Employer ESIC settings - configurable by amount or percentage (Std 3.25% of Gross, CUT from employee)
  const [employerEsicApplicable, setEmployerEsicApplicable] = useState<boolean>(false);
  const [employerEsicType, setEmployerEsicType] = useState<'percentage' | 'amount'>('percentage');
  const [employerEsicValue, setEmployerEsicValue] = useState<number>(3.25);

  // Employee PF settings - user can enter ANY custom amount or percentage
  const [pfApplicable, setPfApplicable] = useState<boolean>(true);
  const [pfType, setPfType] = useState<'percentage' | 'amount'>('percentage');
  const [pfValue, setPfValue] = useState<number>(12);
  const [pfCapBasic, setPfCapBasic] = useState<boolean>(true);

  // Employer PF settings - user can enter ANY custom amount or percentage (CUT directly from CTC)
  const [employerPfApplicable, setEmployerPfApplicable] = useState<boolean>(true);
  const [employerPfType, setEmployerPfType] = useState<'percentage' | 'amount'>('percentage');
  const [employerPfValue, setEmployerPfValue] = useState<number>(12);
  const [employerPfCapBasic, setEmployerPfCapBasic] = useState<boolean>(true);

  // Professional Tax (PT) settings - Default 200
  const [ptApplicable, setPtApplicable] = useState<boolean>(true);
  const [ptAmount, setPtAmount] = useState<number>(200);

  // TDS (Income Tax) monthly deduction settings
  const [tdsMonthly, setTdsMonthly] = useState<number>(0);

  // Other / Discretionary Deductions settings (Canteen, Uniform, Advance, etc.)
  const [otherDeductions, setOtherDeductions] = useState<number>(0);
  const [otherDeductionsRemarks, setOtherDeductionsRemarks] = useState<string>('');

  // Gratuity settings - Fixed or Percentage
  const [gratuityApplicable, setGratuityApplicable] = useState<boolean>(false);
  const [gratuityType, setGratuityType] = useState<'percentage' | 'amount'>('percentage');
  const [gratuityValue, setGratuityValue] = useState<number>(4.81);

  // Diwali Bonus settings
  const [diwaliBonusApplicable, setDiwaliBonusApplicable] = useState<boolean>(true);
  const [diwaliBonusType, setDiwaliBonusType] = useState<'percentage' | 'amount'>('percentage');
  const [diwaliBonusValue, setDiwaliBonusValue] = useState<number>(8.33);

  // Loan & Monthly EMI settings (HR managed)
  const [activeLoan, setActiveLoan] = useState<any | null>(null);
  const [loanMonthlyEmi, setLoanMonthlyEmi] = useState<number>(0);
  const [isAddingLoan, setIsAddingLoan] = useState<boolean>(false);
  const [newLoanType, setNewLoanType] = useState<string>('personal');
  const [newLoanAmount, setNewLoanAmount] = useState<number>(30000);
  const [newLoanTenure, setNewLoanTenure] = useState<number>(10);
  const [newLoanReason, setNewLoanReason] = useState<string>('Festival advance / Staff financial assistance');
  const [newLoanMonthlyEmi, setNewLoanMonthlyEmi] = useState<number>(3000);

  // Working site settings
  const [selectedSite, setSelectedSite] = useState<string>('Office');
  const [selectedSiteId, setSelectedSiteId] = useState<string | undefined>(undefined);

  // New site inline creator
  const [isAddingSite, setIsAddingSite] = useState<boolean>(false);
  const [newSiteName, setNewSiteName] = useState<string>('');
  const [newSiteType, setNewSiteType] = useState<'plant' | 'office' | 'warehouse' | 'other'>('plant');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isLoadingRecord, setIsLoadingRecord] = useState<boolean>(false);
  const [originalSnapshot, setOriginalSnapshot] = useState<any>(null);

  const availablePeriods = useMemo(() => generateAvailablePeriods('2026-01'), []);
  const [effectiveCycle, setEffectiveCycle] = useState<string>(
    emp?.targetCycle || emp?.selectedCycle || availablePeriods[0]?.label || 'November 2026'
  );

  useEffect(() => {
    if (emp?.targetCycle || emp?.selectedCycle) {
      setEffectiveCycle(emp.targetCycle || emp.selectedCycle);
    }
  }, [emp?.targetCycle, emp?.selectedCycle]);

  // Automatically fetch fresh compensation data from database when modal opens
  useEffect(() => {
    if (!emp?.id) return;

    let isMounted = true;
    setIsLoadingRecord(true);

    employeeService
      .getEmployeeById(emp.id)
      .then((res) => {
        if (!isMounted) return;
        const freshEmp: any = res?.success && res.data ? res.data : emp;
        setWorkerCompensationInfo({
          isDailyWage: freshEmp?.payType === 'daily_wage',
          lastWageRate: freshEmp?.lastWageRate ?? null,
          lastWagePeriodKey: freshEmp?.lastWagePeriodKey ?? null,
        });
        const struct = freshEmp.salaryStructure || emp.salaryStructure;
        const gross = struct?.grossSalary || freshEmp.grossSalary || emp.grossSalary || 45000;
        let basic = struct?.basicSalary;
        let computedHra = struct?.hra;
        let special = struct?.specialAllowance;
        const conv = struct?.conveyance || 0;

        if (basic === undefined || basic === null) {
          basic = Math.round(gross * 0.6);
          computedHra = Math.max(0, gross - basic - conv);
          special = special ?? 0;
        } else if (computedHra === undefined || computedHra === null) {
          computedHra = Math.max(0, gross - basic - conv - (special ?? 0));
          special = special ?? 0;
        } else if (special === undefined || special === null) {
          special = 0;
        }

        const bPct = gross > 0 ? Number(((basic / gross) * 100).toFixed(1)) : 60;
        const hPct = gross > 0 ? Number(((computedHra / gross) * 100).toFixed(1)) : 40;
        const sPct = gross > 0 ? Number(((special / gross) * 100).toFixed(1)) : 0;

        // Employee PF
        const isEmpPf = struct?.pfApplicable ?? true;
        const empPfT = (struct?.pfType as any) || (basic >= 25000 ? 'amount' : 'percentage');
        const empPfV = struct?.pfValue ?? (basic >= 25000 ? 3000 : 12);

        // Employer PF
        const isErPf = struct?.employerPfApplicable ?? true;
        const erPfT = (struct?.employerPfType as any) || (basic >= 25000 ? 'amount' : 'percentage');
        const erPfV = struct?.employerPfValue ?? (basic >= 25000 ? 3250 : 13);

        const aCtc = Math.round(gross * 12);
        const mCtc = gross;

        setMonthlyCtc(mCtc);
        setAnnualCtc(aCtc);
        setGrossSalary(gross);
        setBasicSalary(basic);
        setHra(computedHra);
        setSpecialAllowance(special);
        setConveyance(conv);
        setBasicPercent(bPct);
        setHraPercent(hPct);
        setSpecialAllowancePercent(sPct);

        setPfApplicable(isEmpPf);
        setPfType(empPfT);
        setPfValue(empPfV);

        setEmployerPfApplicable(isErPf);
        setEmployerPfType(erPfT);
        setEmployerPfValue(erPfV);

        // Professional Tax (Default 200)
        const ptApp = struct?.ptApplicable ?? (gross >= 12000);
        const ptAmt = struct?.ptAmount !== undefined ? Number(struct.ptAmount) : 200;
        setPtApplicable(ptApp);
        setPtAmount(ptAmt);

        // Gratuity
        const gratApp = struct?.gratuityApplicable ?? false;
        const gratType = (struct?.gratuityType as any) || 'percentage';
        const gratVal = struct?.gratuityValue !== undefined ? Number(struct.gratuityValue) : 4.81;
        setGratuityApplicable(gratApp);
        setGratuityType(gratType);
        setGratuityValue(gratVal);

        // Diwali Bonus
        const diwaliApp = struct?.diwaliBonusApplicable ?? true;
        const savedBonusType = (struct?.diwaliBonusType as any) || (struct?.diwaliBonusMonthlyDeduction ? 'amount' : 'amount');
        let savedBonusValue = 8.33;
        if (struct?.diwaliBonusValue !== undefined && struct?.diwaliBonusValue !== null) {
          savedBonusValue = Number(struct.diwaliBonusValue);
        } else if (struct?.diwaliBonusMonthlyDeduction) {
          savedBonusValue = Number(struct.diwaliBonusMonthlyDeduction);
        }
        setDiwaliBonusApplicable(diwaliApp);
        setDiwaliBonusType(savedBonusType);
        setDiwaliBonusValue(savedBonusValue);

        // TDS & Other Deductions
        const tdsAmt = struct?.tdsMonthly !== undefined ? Number(struct.tdsMonthly) : 0;
        const otherAmt = struct?.otherDeductions !== undefined ? Number(struct.otherDeductions) : 0;
        const otherRemarks = struct?.otherDeductionsRemarks || '';
        setTdsMonthly(tdsAmt);
        setOtherDeductions(otherAmt);
        setOtherDeductionsRemarks(otherRemarks);

        // Working site
        const site = freshEmp.workingSite || freshEmp.workMode || freshEmp.branch || 'Office';
        setSelectedSite(site);
        setSelectedSiteId(freshEmp.workingSiteId);

        // Advance Bonus (Optional)
        const advBonusApp = struct?.advanceBonusApplicable ?? false;
        const advBonusAmt = struct?.advanceBonusAmount !== undefined ? Number(struct.advanceBonusAmount) : 0;
        setAdvanceBonusApplicable(advBonusApp);
        setAdvanceBonusAmount(advBonusAmt);

        // ESIC (Employee) - strictly respect configured setting; default to false if unspecified (never auto-enable on gross <= 21,000)
        const isEsicApp = struct?.esicApplicable !== undefined && struct?.esicApplicable !== null
          ? Boolean(struct.esicApplicable)
          : false;
        const esicT = (struct?.esicType as any) || 'percentage';
        const esicV = struct?.esicValue !== undefined ? Number(struct.esicValue) : 0.75;
        setEsicApplicable(isEsicApp);
        setEsicType(esicT);
        setEsicValue(esicV);

        // ESIC (Employer side - cut from employee side in deduction)
        const isErEsicApp = isEsicApp && (struct?.employerEsicApplicable ?? false);
        const erEsicT = (struct?.employerEsicType as any) || 'percentage';
        const erEsicV = struct?.employerEsicValue !== undefined ? Number(struct.employerEsicValue) : 3.25;
        setEmployerEsicApplicable(isErEsicApp);
        setEmployerEsicType(erEsicT);
        setEmployerEsicValue(erEsicV);

        // Store authoritative baseline snapshot for partial updates
        setOriginalSnapshot({
          ctc: aCtc,
          monthlyCtc: mCtc,
          grossSalary: gross,
          basicSalary: basic,
          hra: computedHra,
          conveyance: conv,
          specialAllowance: special,
          advanceBonusApplicable: advBonusApp,
          advanceBonusAmount: advBonusAmt,
          pfApplicable: isEmpPf,
          pfType: empPfT,
          pfValue: empPfV,
          employerPfApplicable: isErPf,
          employerPfType: erPfT,
          employerPfValue: erPfV,
          esicApplicable: isEsicApp,
          esicType: esicT,
          esicValue: esicV,
          employerEsicApplicable: isErEsicApp,
          employerEsicType: erEsicT,
          employerEsicValue: erEsicV,
          ptApplicable: ptApp,
          ptAmount: ptAmt,
          tdsMonthly: tdsAmt,
          otherDeductions: otherAmt,
          otherDeductionsRemarks: otherRemarks,
          gratuityApplicable: gratApp,
          gratuityType: gratType,
          gratuityValue: gratVal,
          diwaliBonusApplicable: diwaliApp,
          diwaliBonusType: savedBonusType,
          diwaliBonusValue: savedBonusValue,
          workingSite: site,
          workingSiteId: freshEmp.workingSiteId,
        });
      })
      .catch((err) => {
        console.warn('Could not fetch latest employee salary structure:', err);
      })
      .finally(() => {
        if (isMounted) setIsLoadingRecord(false);
      });

    // Fetch active loans for this employee to allow editing monthly deduction
    setIsAddingLoan(false);
    const targetEmpId = emp?.id || emp?.employee_code;
    if (targetEmpId) {
      loanService
        .getLoans({ employeeId: targetEmpId, status: 'active' })
        .then((res) => {
          const runningLoan = res.data?.find((l: any) => l.status === 'active' && Number(l.balanceAmount) > 0);
          if (runningLoan) {
            setActiveLoan(runningLoan);
            setLoanMonthlyEmi(Number(runningLoan.monthlyEmi) || 0);
          } else {
            setActiveLoan(null);
            setLoanMonthlyEmi(0);
          }
        })
        .catch(() => {
          setActiveLoan(emp?.activeLoan || null);
          setLoanMonthlyEmi(Number(emp?.activeLoan?.monthlyEmi) || 0);
        });
    }

    return () => {
      isMounted = false;
    };
  }, [emp?.id]);

  // Calculations for Employee PF (Basic >= 25,000: fixed ₹3,000; Basic < 25,000: 12% on Basic; or custom amount)
  const calculatedEmployeePF = pfApplicable
    ? pfType === 'amount'
      ? Math.max(0, Math.round(pfValue))
      : basicSalary >= 25000
        ? 3000
        : Math.round(basicSalary * (pfValue / 100))
    : 0;

  // Calculations for Employer PF (Basic >= 25,000: fixed ₹3,250; Basic < 25,000: 13% on Basic; or custom amount, CUT from CTC/Gross)
  const calculatedEmployerPF = employerPfApplicable
    ? employerPfType === 'amount'
      ? Math.max(0, Math.round(employerPfValue))
      : basicSalary >= 25000
        ? 3250
        : Math.round(basicSalary * (employerPfValue / 100))
    : 0;

  // Statutory apportionment of Employer PF (EPS 8.33% / EPF 3.67%)
  const calculatedEmployerEpf = Math.round(calculatedEmployerPF * (3.67 / 12));
  const calculatedEps = Math.max(0, calculatedEmployerPF - calculatedEmployerEpf);

  // Synchronize wage breakdown when Gross or Monthly CTC changes (never auto-dump unallocated remainder into Special Allowance)
  const updateWageBreakdownFromGross = (newGross: number) => {
    if (newGross <= 0) {
      setBasicSalary(0);
      setHra(0);
      setSpecialAllowance(0);
      return;
    }
    const advanceBonus = advanceBonusApplicable ? Math.max(0, advanceBonusAmount) : 0;
    if (breakdownMode === 'percentage') {
      const b = Math.round(newGross * (basicPercent / 100));
      const h = Math.round(newGross * (hraPercent / 100));
      const rawS = specialAllowancePercent > 0 ? Math.round(newGross * (specialAllowancePercent / 100)) : 0;
      const s = Math.min(rawS, Math.max(0, newGross - b - h - advanceBonus));
      setBasicSalary(b);
      setHra(h);
      setSpecialAllowance(s);
      setSpecialAllowancePercent(newGross > 0 ? Number(((s / newGross) * 100).toFixed(1)) : 0);
    } else {
      // In manual mode: clamp components if Gross decreased, without auto-allocating remainder to Special Allowance
      const b = Math.min(newGross, basicSalary);
      const h = Math.min(Math.max(0, newGross - b), hra);
      const s = Math.min(Math.max(0, newGross - b - h - advanceBonus), specialAllowance);
      setBasicSalary(b);
      setHra(h);
      setSpecialAllowance(s);
      setBasicPercent(Number(((b / newGross) * 100).toFixed(1)));
      setHraPercent(Number(((h / newGross) * 100).toFixed(1)));
      setSpecialAllowancePercent(Number(((s / newGross) * 100).toFixed(1)));
    }
  };

  // Handle Monthly CTC / Gross Salary change (Gross = Monthly CTC, Annual CTC = Gross * 12)
  const handleGrossChange = (val: number) => {
    const gross = Math.max(0, val);
    setGrossSalary(gross);
    setMonthlyCtc(gross);
    setAnnualCtc(Math.round(gross * 12));
    updateWageBreakdownFromGross(gross);
  };

  // Manual Edit Handlers
  const handleManualBasicChange = (val: number) => {
    const b = Math.max(0, val);
    setBasicSalary(b);
    const pct = grossSalary > 0 ? Number(((b / grossSalary) * 100).toFixed(1)) : 0;
    setBasicPercent(pct);
  };

  const handleManualHraChange = (val: number) => {
    const h = Math.max(0, val);
    setHra(h);
    const pct = grossSalary > 0 ? Number(((h / grossSalary) * 100).toFixed(1)) : 0;
    setHraPercent(pct);
  };

  const handleManualSpecialAllowanceChange = (val: number) => {
    const s = Math.max(0, val);
    setSpecialAllowance(s);
    const pct = grossSalary > 0 ? Number(((s / grossSalary) * 100).toFixed(1)) : 0;
    setSpecialAllowancePercent(pct);
  };

  // Percentage Edit Handlers
  const handlePercentageBasicChange = (pctVal: number) => {
    const pct = Math.max(0, pctVal);
    setBasicPercent(pct);
    const amt = Math.round(grossSalary * (pct / 100));
    setBasicSalary(amt);
  };

  const handlePercentageHraChange = (pctVal: number) => {
    const pct = Math.max(0, pctVal);
    setHraPercent(pct);
    const amt = Math.round(grossSalary * (pct / 100));
    setHra(amt);
  };

  const handlePercentageSpecialAllowanceChange = (pctVal: number) => {
    const pct = Math.max(0, pctVal);
    setSpecialAllowancePercent(pct);
    const amt = Math.round(grossSalary * (pct / 100));
    setSpecialAllowance(amt);
  };

  // Quick Presets
  const applyPreset = (bPct: number, hPct: number, sPct: number) => {
    setBasicPercent(bPct);
    setHraPercent(hPct);
    setSpecialAllowancePercent(sPct);
    const b = Math.round(grossSalary * (bPct / 100));
    const h = Math.round(grossSalary * (hPct / 100));
    const s = sPct > 0 ? Math.max(0, grossSalary - b - h) : 0;
    setBasicSalary(b);
    setHra(h);
    setSpecialAllowance(s);
  };

  // Auto-Balance into Special Allowance
  const autoBalanceIntoSpecialAllowance = () => {
    const advanceBonus = advanceBonusApplicable ? Math.max(0, advanceBonusAmount) : 0;
    const rem = grossSalary - basicSalary - hra - advanceBonus;
    const s = Math.max(0, rem);
    setSpecialAllowance(s);
    const sPct = grossSalary > 0 ? Number(((s / grossSalary) * 100).toFixed(1)) : 0;
    setSpecialAllowancePercent(sPct);
  };

  // Handle Employer PF update
  const handleEmployerPfChange = (
    newType: 'percentage' | 'amount',
    newVal: number,
    isApplicable: boolean = true,
    newCapBasic: boolean = employerPfCapBasic
  ) => {
    setEmployerPfType(newType);
    setEmployerPfValue(newVal);
    setEmployerPfApplicable(isApplicable);
    setEmployerPfCapBasic(newCapBasic);
  };

  // Handle Employer ESIC update
  const handleEmployerEsicChange = (
    newType: 'percentage' | 'amount',
    newVal: number,
    isApplicable: boolean = true
  ) => {
    setEmployerEsicType(newType);
    setEmployerEsicValue(newVal);
    setEmployerEsicApplicable(isApplicable);
  };

  const calculatedESIC = esicApplicable
    ? esicType === 'amount'
      ? Math.max(0, Math.round(esicValue))
      : Math.round(basicSalary * (esicValue / 100))
    : 0;

  const calculatedEmployerESIC = (esicApplicable && employerEsicApplicable)
    ? employerEsicType === 'amount'
      ? Math.max(0, Math.round(employerEsicValue))
      : Math.round(basicSalary * (employerEsicValue / 100))
    : 0;

  const calculatedPT = ptApplicable ? Math.round(ptAmount) : 0;

  const calculatedGratuity = gratuityApplicable
    ? gratuityType === 'amount'
      ? Math.round(gratuityValue)
      : Math.round(basicSalary * (gratuityValue / 100))
    : 0;

  const calculatedDiwaliBonus = diwaliBonusApplicable
    ? diwaliBonusType === 'amount'
      ? Math.round(diwaliBonusValue)
      : Math.round(basicSalary * (diwaliBonusValue / 100))
    : 0;

  const effectiveLoanEmi = activeLoan ? loanMonthlyEmi : 0;
  const effectiveTds = Math.max(0, Number(tdsMonthly) || 0);
  const effectiveOther = Math.max(0, Number(otherDeductions) || 0);

  // Both Employee PF, Employer PF, Employee ESIC, and Employer ESIC are cut from Gross Salary alongside other deductions
  const totalMonthlyDeductions =
    calculatedEmployeePF +
    calculatedEmployerPF +
    calculatedESIC +
    calculatedEmployerESIC +
    calculatedPT +
    calculatedDiwaliBonus +
    effectiveLoanEmi +
    effectiveTds +
    effectiveOther;

  // Sum of all other deductions (PT + Diwali bonus + Loan EMI + TDS + other custom + ESIC)
  const totalOtherStatutoryAndLoans =
    calculatedPT + calculatedDiwaliBonus + effectiveLoanEmi + calculatedESIC + calculatedEmployerESIC + effectiveTds + effectiveOther;

  const estimatedNetPay = Math.max(0, grossSalary - totalMonthlyDeductions);

  // Total employer company cost for this employee
  const totalEmployerContribution = calculatedEmployerPF + calculatedEmployerESIC + calculatedGratuity;

  const handleCreateSite = async () => {
    if (!newSiteName.trim()) {
      showToast('Please enter a valid working site name');
      return;
    }
    const created = await addWorkingSite({
      name: newSiteName.trim(),
      type: newSiteType,
    });
    if (created) {
      setSelectedSite(created.name);
      setSelectedSiteId(created.id);
      setNewSiteName('');
      setIsAddingSite(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emp) return;

    try {
      const advBonus = advanceBonusApplicable ? Math.max(0, advanceBonusAmount) : 0;
      const maxAllowedSpecial = Math.max(0, grossSalary - basicSalary - hra - conveyance - advBonus);
      const effectiveSpecialAllowance = Math.min(Math.max(0, Math.round(specialAllowance || 0)), maxAllowedSpecial);

      const currentValues: any = {
        ctc: annualCtc,
        monthlyCtc,
        grossSalary,
        basicSalary,
        hra,
        conveyance,
        specialAllowance: effectiveSpecialAllowance,
        advanceBonusApplicable,
        advanceBonusAmount: advBonus,
        pfApplicable,
        pfType,
        pfValue,
        employerPfApplicable,
        employerPfType,
        employerPfValue,
        esicApplicable: Boolean(esicApplicable),
        esicType,
        esicValue,
        employerEsicApplicable: esicApplicable ? Boolean(employerEsicApplicable) : false,
        employerEsicType,
        employerEsicValue,
        ptApplicable,
        ptAmount,
        gratuityApplicable,
        gratuityType,
        gratuityValue,
        diwaliBonusApplicable,
        diwaliBonusType,
        diwaliBonusValue,
        tdsMonthly: effectiveTds,
        otherDeductions: effectiveOther,
        otherDeductionsRemarks: otherDeductionsRemarks || undefined,
        loanMonthlyEmi: activeLoan ? loanMonthlyEmi : undefined,
        effectiveMonth: effectiveCycle,
      };

      const diffPayload = originalSnapshot
        ? getDiffPayload(currentValues, originalSnapshot)
        : currentValues;

      const compensationChanged = originalSnapshot
        ? isFormDirty(currentValues, originalSnapshot)
        : true;

      const workingSiteChanged = selectedSite !== (originalSnapshot?.workingSite || emp.workingSite);

      // If no compensation fields and no loans or site were modified, avoid unnecessary request
      if (!compensationChanged && !isAddingLoan && !workingSiteChanged) {
        showToast('ℹ️ No changes were made to compensation');
        setModalState((prev) => ({ ...prev, editCompensation: null }));
        return;
      }

      setIsSaving(true);

      // 1. Save compensation: send complete validated package to maintain 100% integrity across basic, hra, allowances and deductions
      if (compensationChanged) {
        await updateEmployeeCompensation(emp.id, currentValues);
      }

      // 2. If HR edited active loan EMI, save to loan record
      if (activeLoan && loanMonthlyEmi !== Number(activeLoan.monthlyEmi)) {
        await loanService.updateEmi(activeLoan.id, loanMonthlyEmi);
      }

      // 3. If HR added a new loan to this employee
      if (isAddingLoan && newLoanAmount > 0) {
        await loanService.apply({
          employeeId: emp.id,
          loanType: newLoanType,
          amount: newLoanAmount,
          tenureMonths: newLoanTenure,
          monthlyEmi: newLoanMonthlyEmi || Math.round(newLoanAmount / newLoanTenure),
          status: 'active',
          reason: newLoanReason,
        });
        showToast(`Loan of ₹${newLoanAmount.toLocaleString('en-IN')} approved & activated for ${emp.name || 'employee'}`);
      }

      // 4. Update Working Site only if modified
      if (workingSiteChanged) {
        await updateEmployeeWorkingSite(emp.id, selectedSite, selectedSiteId);
      }

      // 5. Invalidate TanStack query cache for instant real-time synchronization
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['employee'] });
      queryClient.invalidateQueries({ queryKey: ['payroll'] });
      queryClient.invalidateQueries({ queryKey: ['payslips'] });
      queryClient.refetchQueries({ queryKey: ['employees'] });
      queryClient.refetchQueries({ queryKey: ['payroll'] });
      queryClient.refetchQueries({ queryKey: ['payslips'] });

      setModalState((prev) => ({ ...prev, editCompensation: null }));
    } catch (err: any) {
      showToast(err.message || 'Failed to save configuration');
    } finally {
      setIsSaving(false);
    }
  };

  const isOpen = Boolean(modalState.editCompensation);

  if (isOpen && workerCompensationInfo.isDailyWage) {
    return (
      <MasterModal
        isOpen={isOpen}
        onClose={() => setModalState((prev) => ({ ...prev, editCompensation: null }))}
        width="lg"
        leadIcon={
          <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800/50 flex items-center justify-center">
            <Coins className="w-5 h-5" />
          </div>
        }
        title="Daily-Wage Worker Compensation"
        description={`${emp?.name || 'Worker'} (${emp?.employee_code || ''}) · ${emp?.designation || 'Worker'}`}
        footerRight={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setModalState((prev) => ({ ...prev, editCompensation: null }))}
              className="h-9 px-4 text-xs font-semibold rounded-xl border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                try {
                  sessionStorage.setItem('cmk_payroll_subtab', 'workers');
                } catch {}
                setModalState((prev) => ({ ...prev, editCompensation: null }));
                setActiveTab('payroll');
              }}
              className="h-9 px-4 text-xs font-semibold rounded-xl bg-teal-600 hover:bg-teal-700 text-white cursor-pointer flex items-center gap-1.5"
            >
              <span>Open in Salary Processing</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        }
      >
        <div className="space-y-4 text-xs">
          {isLoadingRecord && (
            <ModalLoader
              text="Loading worker pay profile..."
              subtext="Checking latest daily wage rate"
            />
          )}
          <div className="p-4 rounded-2xl border border-teal-200 dark:border-teal-800/50 bg-teal-50/70 dark:bg-teal-950/25 space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-200">
                Daily Wage Pay System
              </span>
              <span className="text-[11px] text-teal-800 dark:text-teal-300 font-medium">
                Monthly CTC Structure Not Applicable
              </span>
            </div>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
              This employee is on daily-wage payroll based on their job role. Daily wages and optional PF / ESIC / PT / Loan EMI deductions are configured per month in <strong>Salary Processing → Daily Wage Workers</strong>.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60">
              <span className="text-[10px] uppercase font-bold text-slate-500">
                Latest Saved Daily Wage Rate
              </span>
              <p className="text-2xl font-mono font-bold text-slate-900 dark:text-white mt-1">
                {workerCompensationInfo.lastWageRate
                  ? `₹${workerCompensationInfo.lastWageRate.toLocaleString('en-IN')} / day`
                  : 'Not Set Yet'}
              </p>
              <span className="text-[11px] text-slate-500">
                {workerCompensationInfo.lastWagePeriodKey
                  ? `Month: ${workerCompensationInfo.lastWagePeriodKey}`
                  : 'Enter rate for the active payroll month in Salary Processing'}
              </span>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60">
              <span className="text-[10px] uppercase font-bold text-slate-500">
                Working Site & Weekly Off
              </span>
              <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                {emp?.workingSite || emp?.branch || 'Plant / Head Office'}
              </p>
              <span className="text-[11px] text-slate-500">
                Weekly off: {(emp as any)?.weeklyOff || 'Per site/branch rule'} (unpaid unless worked)
              </span>
            </div>
          </div>
        </div>
      </MasterModal>
    );
  }

  return (
    <MasterModal
      isOpen={isOpen}
      onClose={() => setModalState((prev) => ({ ...prev, editCompensation: null }))}
      width="xl"
      leadIcon={
        <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-[var(--surface-2)] text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-[var(--color-border)] flex items-center justify-center">
          <DollarSign className="w-5 h-5 text-slate-700 dark:text-slate-200" />
        </div>
      }
      title="Configure Compensation, Statutory & Loans"
      description={`Wage structure, Professional Tax, Employer PF, Gratuity, and Loan deductions for ${emp?.name || 'Staff Member'} (${emp?.employee_code || ''})`}
      subNavigation={
        <div className="px-6 py-2.5 flex items-center justify-between gap-3 overflow-x-auto border-b border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50/50 dark:bg-[var(--surface-1)]">
          <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 dark:bg-[var(--surface-2)] rounded-xl">
            <button
              type="button"
              onClick={() => setActiveSection('wages')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeSection === 'wages'
                  ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>Wage Structure</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('deductions')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeSection === 'deductions'
                  ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Deductions & Statutory</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('loans_site')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeSection === 'loans_site'
                  ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Loans & Workplace</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeSection === 'all'
                  ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>All Sections</span>
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400">Net Take-Home:</span>
            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              ₹{estimatedNetPay.toLocaleString('en-IN')}/mo
            </span>
          </div>
        </div>
      }
      footerLeft={
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Net In-Hand:</span>
          <span className="text-base font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            ₹{estimatedNetPay.toLocaleString('en-IN')}
          </span>
          <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">/ month</span>
        </div>
      }
      footerRight={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              try {
                await exportService.downloadCtcStructureExcel({
                  employeeId: emp?.id,
                  employeeName: emp?.name,
                  monthlyCtc: monthlyCtc,
                  basicDa: basicSalary,
                  bonusAnnual: 0,
                });
                showToast(`Downloaded CTC structure Excel for ${emp?.name || 'employee'}`);
              } catch (err: any) {
                showToast(`Failed to download Excel: ${err.message}`);
              }
            }}
            className="h-9 px-3.5 text-xs font-semibold rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer flex items-center gap-1.5"
            title="Download reference CTC salary sheet in Excel format"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Excel CTC</span>
          </button>
          <button
            type="button"
            onClick={() => setModalState((prev) => ({ ...prev, editCompensation: null }))}
            className="h-9 px-4 text-xs font-semibold rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[var(--surface-3)] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={(e) => handleSave(e as any)}
            disabled={isSaving}
            className="h-9 px-5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 dark:text-slate-900 disabled:opacity-50 text-white text-xs font-semibold transition-colors shadow-xs cursor-pointer flex items-center gap-1.5"
          >
            {isSaving && <ButtonLoader />}
            <span>{isSaving ? 'Saving Changes...' : 'Save Compensation & Details'}</span>
          </button>
        </div>
      }
    >
      <form onSubmit={handleSave} className="space-y-5 text-xs">
        {isLoadingRecord && (
          <ModalLoader
            text="Fetching latest compensation and wage records from database..."
            subtext="Loading verified salary structure and statutory provisions"
          />
        )}

        {/* EFFECTIVE CYCLE & FORWARD PROPAGATION BANNER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-gradient-to-r from-blue-50/80 to-purple-50/80 dark:from-blue-950/20 dark:to-purple-950/20 border border-blue-200/80 dark:border-blue-900/40 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Effective From Cycle:
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-blue-600 text-white text-[11px] font-bold">
                  {effectiveCycle}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                Saved for <span className="font-semibold text-blue-700 dark:text-blue-300">{effectiveCycle}</span> and automatically forwarded into subsequent months.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">Change Cycle:</span>
            <select
              value={effectiveCycle}
              onChange={(e) => setEffectiveCycle(e.target.value)}
              className="text-xs font-semibold px-2.5 py-1.5 rounded-xl bg-white dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-slate-800 dark:text-white outline-none cursor-pointer"
            >
              {availablePeriods.map((p) => (
                <option key={p.key} value={p.label}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* TOP SUMMARY KPI ROW (Persistent live calculation feedback) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-3.5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs">
          <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-[var(--surface-2)]/60 border border-slate-200/60 dark:border-[var(--color-border)]">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
              <span className="text-[11px] font-medium">Monthly Gross</span>
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200/60 dark:bg-[var(--surface-3)] text-slate-700 dark:text-slate-300">
                Base
              </span>
            </div>
            <div className="text-lg font-bold font-mono text-slate-900 dark:text-white tabular-nums">
              ₹{grossSalary.toLocaleString('en-IN')}
            </div>
            <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
              Gross monthly earnings
            </span>
          </div>

          <div className="p-3 rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200/60 dark:border-rose-900/40">
            <div className="flex items-center justify-between text-rose-700 dark:text-rose-400 mb-1">
              <span className="text-[11px] font-medium">Total Deductions</span>
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-900/40 text-rose-800 dark:text-rose-300">
                {grossSalary > 0 ? `${((totalMonthlyDeductions / grossSalary) * 100).toFixed(0)}%` : '0%'}
              </span>
            </div>
            <div className="text-lg font-bold font-mono text-rose-700 dark:text-rose-400 tabular-nums">
              -₹{totalMonthlyDeductions.toLocaleString('en-IN')}
            </div>
            <span className="text-[10px] text-rose-600/80 dark:text-rose-400/80 font-medium">
              PF, Tax, Bonus & EMI
            </span>
          </div>

          <div className="p-3 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40">
            <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 mb-1">
              <span className="text-[11px] font-medium">Net Take-Home</span>
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300">
                In-Hand
              </span>
            </div>
            <div className="text-lg font-bold font-mono text-emerald-700 dark:text-emerald-300 tabular-nums">
              ₹{estimatedNetPay.toLocaleString('en-IN')}
            </div>
            <span className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 font-medium">
              Net payable per month
            </span>
          </div>

          <div className="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-900/40">
            <div className="flex items-center justify-between text-blue-700 dark:text-blue-400 mb-1">
              <span className="text-[11px] font-medium">Annual CTC</span>
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300">
                {(annualCtc / 100000).toFixed(2)} LPA
              </span>
            </div>
            <div className="text-lg font-bold font-mono text-blue-700 dark:text-blue-300 tabular-nums">
              ₹{annualCtc.toLocaleString('en-IN')}
            </div>
            <span className="text-[10px] text-blue-600/80 dark:text-blue-400/80 font-medium">
              Company annual outlay
            </span>
          </div>
        </div>

        {/* 1. WAGE STRUCTURE & CTC BREAKDOWN */}
        {(activeSection === 'wages' || activeSection === 'all') && (
          <div className="space-y-4">
            {/* Package & Calculation Basis */}
            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Base Salary Package & CTC</span>
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-normal mt-0.5">
                    Monthly CTC equals Monthly Gross Salary. Annual CTC is auto-calculated as 12 × monthly.
                  </p>
                </div>
              </div>

              {/* 2 Package Inputs: Monthly CTC / Gross Salary (editable) and Annual CTC (read-only) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Monthly CTC / Gross Salary */}
                <div className="p-3.5 rounded-xl border bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800 ring-1 ring-emerald-400/40 transition-all">
                  <label className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    <span>
                      Monthly CTC / Gross Salary <span className="text-rose-500">*</span>
                    </span>
                    <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-100/80 dark:bg-emerald-900/50 px-1.5 py-0.5 rounded">
                      Base Wage
                    </span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono font-medium text-slate-400 dark:text-slate-500 text-xs">
                      ₹
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={grossSalary || ''}
                      onChange={(e) => handleGrossChange(Number(e.target.value))}
                      placeholder="e.g. 25000"
                      className="w-full pl-6 pr-2 py-2 bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] rounded-lg font-mono font-bold text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/30 tabular-nums"
                      required
                    />
                  </div>
                </div>

                {/* Annual CTC Package (Read-Only) */}
                <div className="p-3.5 rounded-xl border bg-slate-50/70 dark:bg-[var(--surface-2)]/60 border-slate-200/80 dark:border-[var(--color-border)] transition-all">
                  <label className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    <span>Annual CTC Package</span>
                    <span className="text-[10px] font-semibold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 px-1.5 py-0.5 rounded border border-blue-200/60 dark:border-blue-900/40">
                      12 × Monthly
                    </span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono font-medium text-slate-400 dark:text-slate-500 text-xs">
                      ₹
                    </span>
                    <input
                      type="number"
                      value={annualCtc || ''}
                      readOnly
                      tabIndex={-1}
                      aria-readonly="true"
                      placeholder="e.g. 300000"
                      className="w-full pl-6 pr-2 py-2 bg-slate-100/90 dark:bg-[var(--surface-2)]/90 border border-slate-200/80 dark:border-[var(--color-border)] rounded-lg font-mono font-bold text-sm text-slate-700 dark:text-slate-300 outline-none cursor-default select-none tabular-nums"
                    />
                  </div>
                </div>
              </div>

              {/* Wage Breakdown: Basic, HRA & Special Allowance */}
              <div className="pt-2 border-t border-slate-200/70 dark:border-[var(--color-border)] space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h5 className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Calculator className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <span>Component Allocation: Basic, HRA & Special Allowance</span>
                    </h5>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                      {breakdownMode === 'manual'
                        ? 'Manual mode: enter exact rupee amounts, percentages are auto-calculated against monthly gross.'
                        : 'Percentage mode: assign percentages, exact rupee values are auto-computed in real-time.'}
                    </p>
                  </div>

                  {/* Mode Switcher */}
                  <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] shrink-0 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setBreakdownMode('manual')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                        breakdownMode === 'manual'
                          ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Sliders className="w-3 h-3 text-blue-600" />
                      <span>Manual Edit (₹)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setBreakdownMode('percentage')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                        breakdownMode === 'percentage'
                          ? 'bg-white dark:bg-[var(--surface-1)] text-emerald-700 dark:text-emerald-400 shadow-2xs'
                          : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Percent className="w-3 h-3 text-emerald-600" />
                      <span>Percentage Wise (%)</span>
                    </button>
                  </div>
                </div>

                {/* Quick Presets (when in percentage mode) */}
                {breakdownMode === 'percentage' && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] p-2.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)]">
                    <span className="text-slate-500 dark:text-slate-400 font-semibold flex items-center gap-1 mr-1">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      <span>Presets:</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => applyPreset(50, 30, 20)}
                      className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer transition-colors border ${
                        basicPercent === 50 && hraPercent === 30 && specialAllowancePercent === 20
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-xs'
                          : 'bg-white dark:bg-[var(--surface-1)] hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)]'
                      }`}
                    >
                      50% / 30% / 20% (Standard)
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPreset(60, 30, 10)}
                      className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer transition-colors border ${
                        basicPercent === 60 && hraPercent === 30 && specialAllowancePercent === 10
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-xs'
                          : 'bg-white dark:bg-[var(--surface-1)] hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)]'
                      }`}
                    >
                      60% / 30% / 10% (Executive)
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPreset(50, 25, 25)}
                      className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer transition-colors border ${
                        basicPercent === 50 && hraPercent === 25 && specialAllowancePercent === 25
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-xs'
                          : 'bg-white dark:bg-[var(--surface-1)] hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)]'
                      }`}
                    >
                      50% / 25% / 25% (Balanced)
                    </button>
                    <button
                      type="button"
                      onClick={() => applyPreset(60, 40, 0)}
                      className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer transition-colors border ${
                        basicPercent === 60 && hraPercent === 40 && specialAllowancePercent === 0
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-xs'
                          : 'bg-white dark:bg-[var(--surface-1)] hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)]'
                      }`}
                    >
                      60% / 40% / 0% (Classic)
                    </button>
                  </div>
                )}

                {/* Component Cards (Basic + HRA + Advance Bonus + Special Allowance) */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  {/* Basic Salary */}
                  <div className="bg-slate-50/70 dark:bg-[var(--surface-2)]/60 p-3.5 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        <span>Basic Salary</span>
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-mono tabular-nums">
                        {basicPercent.toFixed(1)}%
                      </span>
                    </div>

                    {breakdownMode === 'manual' ? (
                      <div>
                        <label className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block mb-1">
                          Amount (₹ Manual Edit)
                        </label>
                        <div className="relative">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono font-medium text-slate-400 text-xs">
                            ₹
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="500"
                            value={basicSalary || ''}
                            onChange={(e) => handleManualBasicChange(Number(e.target.value))}
                            placeholder="e.g. 25000"
                            className="w-full pl-6 pr-2 py-1.5 bg-white dark:bg-[var(--surface-1)] border border-slate-200 dark:border-[var(--color-border)] rounded-lg font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-emerald-500 tabular-nums"
                          />
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                          <span>Auto-calculated:</span>
                          <span className="font-bold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                            {basicPercent.toFixed(1)}% of Gross
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <label className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block mb-1">
                          Percentage (% Edit)
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.5"
                            value={basicPercent || ''}
                            onChange={(e) => handlePercentageBasicChange(Number(e.target.value))}
                            placeholder="e.g. 50"
                            className="w-full pl-2.5 pr-6 py-1.5 bg-white dark:bg-[var(--surface-1)] border border-slate-200 dark:border-[var(--color-border)] rounded-lg font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-emerald-500 tabular-nums"
                          />
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 font-mono font-medium text-slate-400 text-xs">
                            %
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                          <span>Auto-computed:</span>
                          <span className="font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                            ₹{basicSalary.toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                    )}
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 font-normal">
                      Statutory PF & ESIC wage base
                    </p>
                  </div>

                  {/* HRA (House Rent) */}
                  <div className="bg-slate-50/70 dark:bg-[var(--surface-2)]/60 p-3.5 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-blue-500" />
                        <span>HRA (House Rent)</span>
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800 font-mono tabular-nums">
                        {hraPercent.toFixed(1)}%
                      </span>
                    </div>

                    {breakdownMode === 'manual' ? (
                      <div>
                        <label className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block mb-1">
                          Amount (₹ Manual Edit)
                        </label>
                        <div className="relative">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono font-medium text-slate-400 text-xs">
                            ₹
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="500"
                            value={hra || ''}
                            onChange={(e) => handleManualHraChange(Number(e.target.value))}
                            placeholder="e.g. 15000"
                            className="w-full pl-6 pr-2 py-1.5 bg-white dark:bg-[var(--surface-1)] border border-slate-200 dark:border-[var(--color-border)] rounded-lg font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-blue-500 tabular-nums"
                          />
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                          <span>Auto-calculated:</span>
                          <span className="font-bold text-blue-700 dark:text-blue-400 font-mono tabular-nums">
                            {hraPercent.toFixed(1)}% of Gross
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <label className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block mb-1">
                          Percentage (% Edit)
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.5"
                            value={hraPercent || ''}
                            onChange={(e) => handlePercentageHraChange(Number(e.target.value))}
                            placeholder="e.g. 30"
                            className="w-full pl-2.5 pr-6 py-1.5 bg-white dark:bg-[var(--surface-1)] border border-slate-200 dark:border-[var(--color-border)] rounded-lg font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-blue-500 tabular-nums"
                          />
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 font-mono font-medium text-slate-400 text-xs">
                            %
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                          <span>Auto-computed:</span>
                          <span className="font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                            ₹{hra.toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                    )}
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 font-normal">
                      Exempt house allowance component
                    </p>
                  </div>

                  {/* Advance Bonus (Optional) */}
                  <div className={`p-3.5 rounded-xl border space-y-2.5 transition-all flex flex-col justify-between ${
                    advanceBonusApplicable
                      ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800/60'
                      : 'bg-slate-50/50 dark:bg-[var(--surface-2)]/40 border-slate-200/60 dark:border-[var(--color-border)]'
                  }`}>
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                          <span>Advance Bonus</span>
                        </span>
                        <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300">
                          <input
                            type="checkbox"
                            checked={advanceBonusApplicable}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setAdvanceBonusApplicable(checked);
                              if (!checked) {
                                setAdvanceBonusAmount(0);
                              } else if (advanceBonusAmount === 0) {
                                setAdvanceBonusAmount(2000);
                              }
                            }}
                            className="w-4 h-4 rounded accent-amber-600 cursor-pointer"
                          />
                          <span className="text-[10px] font-semibold">{advanceBonusApplicable ? 'Active' : 'Optional'}</span>
                        </label>
                      </div>

                      {advanceBonusApplicable ? (
                        <div>
                          <label className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block mb-1">
                            Amount (₹ Monthly Advance Bonus)
                          </label>
                          <div className="relative">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono font-medium text-slate-400 text-xs">
                              ₹
                            </span>
                            <input
                              type="number"
                              min="0"
                              step="100"
                              value={advanceBonusAmount || ''}
                              onChange={(e) => setAdvanceBonusAmount(Math.max(0, Number(e.target.value)))}
                              placeholder="e.g. 2000"
                              className="w-full pl-6 pr-2 py-1.5 bg-white dark:bg-[var(--surface-1)] border border-slate-200 dark:border-[var(--color-border)] rounded-lg font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-amber-500 tabular-nums"
                            />
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                            <span>Part of Wages:</span>
                            <span className="font-bold text-amber-700 dark:text-amber-400 font-mono tabular-nums">
                              {grossSalary > 0 ? ((advanceBonusAmount / grossSalary) * 100).toFixed(1) : 0}% of Gross
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="py-2 text-[10px] text-slate-500 dark:text-slate-400 leading-normal">
                          Optional advance bonus component in wages formula (BASIC + HRA + ADVANCE BONUS).
                        </div>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 font-normal">
                      Formula: BASIC + HRA + ADVANCE BONUS
                    </p>
                  </div>

                  {/* Special Allowance */}
                  <div className="bg-slate-50/70 dark:bg-[var(--surface-2)]/60 p-3.5 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-purple-500" />
                        <span>Special Allowance</span>
                      </span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800 font-mono tabular-nums">
                        {specialAllowancePercent.toFixed(1)}%
                      </span>
                    </div>

                    {breakdownMode === 'manual' ? (
                      <div>
                        <label className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block mb-1">
                          Amount (₹ Manual Edit)
                        </label>
                        <div className="relative">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono font-medium text-slate-400 text-xs">
                            ₹
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="500"
                            value={specialAllowance || ''}
                            onChange={(e) => handleManualSpecialAllowanceChange(Number(e.target.value))}
                            placeholder="e.g. 10000"
                            className="w-full pl-6 pr-2 py-1.5 bg-white dark:bg-[var(--surface-1)] border border-slate-200 dark:border-[var(--color-border)] rounded-lg font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-purple-500 tabular-nums"
                          />
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                          <span>Auto-calculated:</span>
                          <span className="font-bold text-purple-700 dark:text-purple-400 font-mono tabular-nums">
                            {specialAllowancePercent.toFixed(1)}% of Gross
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <label className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block mb-1">
                          Percentage (% Edit)
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.5"
                            value={specialAllowancePercent || ''}
                            onChange={(e) => handlePercentageSpecialAllowanceChange(Number(e.target.value))}
                            placeholder="e.g. 20"
                            className="w-full pl-2.5 pr-6 py-1.5 bg-white dark:bg-[var(--surface-1)] border border-slate-200 dark:border-[var(--color-border)] rounded-lg font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-purple-500 tabular-nums"
                          />
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 font-mono font-medium text-slate-400 text-xs">
                            %
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                          <span>Auto-computed:</span>
                          <span className="font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                            ₹{specialAllowance.toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                    )}
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 font-normal">
                      Flexible performance & residual allowance
                    </p>
                  </div>
                </div>

                {/* Allocation Balance Banner */}
                {(() => {
                  const advanceBonus = advanceBonusApplicable ? Math.max(0, advanceBonusAmount) : 0;
                  const totalSum = basicSalary + hra + advanceBonus + specialAllowance;
                  const diff = grossSalary - totalSum;
                  const totalPct = grossSalary > 0 ? Number(((totalSum / grossSalary) * 100).toFixed(1)) : 100;
                  const isBalanced = diff === 0;

                  return (
                    <div
                      className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs transition-all ${
                        isBalanced
                          ? 'bg-emerald-50/80 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200'
                          : 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {isBalanced ? (
                          <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 animate-pulse" />
                        )}
                        <span className="font-medium">
                          {isBalanced ? (
                            <span>
                              Balanced Allocation: 100% of Gross (Basic ₹{basicSalary.toLocaleString('en-IN')} + HRA ₹{hra.toLocaleString('en-IN')}{advanceBonusApplicable ? ` + Advance Bonus ₹${advanceBonus.toLocaleString('en-IN')}` : ''} + Spl ₹{specialAllowance.toLocaleString('en-IN')} = ₹{grossSalary.toLocaleString('en-IN')})
                            </span>
                          ) : (
                            <span>
                              Allocation: ₹{totalSum.toLocaleString('en-IN')} of ₹{grossSalary.toLocaleString('en-IN')} ({totalPct}%) • {diff > 0 ? `₹${diff.toLocaleString('en-IN')} unallocated` : `Exceeds by ₹${Math.abs(diff).toLocaleString('en-IN')}`}
                            </span>
                          )}
                        </span>
                      </div>

                      {!isBalanced && (
                        <button
                          type="button"
                          onClick={autoBalanceIntoSpecialAllowance}
                          className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer ml-auto"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Auto-Balance into Special Allowance</span>
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {/* 2. STATUTORY DEDUCTIONS & EMPLOYER BENEFITS */}
        {(activeSection === 'deductions' || activeSection === 'all') && (
          <div className="space-y-4">
            {/* Employee Deductions Group */}
            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs space-y-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Statutory Employee Deductions</span>
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-normal mt-0.5">
                  Employee-side Provident Fund, State Professional Tax, and Diwali bonus reserve cut from gross salary.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {/* Employee PF */}
                <div className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-[var(--surface-2)]/60 border border-slate-200/80 dark:border-[var(--color-border)] space-y-3 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-semibold text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <span>Employee PF</span>
                      </span>
                      <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={pfApplicable}
                          onChange={(e) => setPfApplicable(e.target.checked)}
                          className="w-4 h-4 rounded accent-slate-900 dark:accent-white cursor-pointer"
                        />
                        <span>Active</span>
                      </label>
                    </div>

                    {pfApplicable && (
                      <div className="space-y-2.5 pt-1">
                        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/60 dark:bg-[var(--surface-3)]">
                          <button
                            type="button"
                            onClick={() => {
                              setPfType('amount');
                              if (pfValue === 12) setPfValue(1800);
                            }}
                            className={`flex-1 py-1 rounded text-[10px] font-semibold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                              pfType === 'amount'
                                ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                            }`}
                          >
                            <Coins className="w-3 h-3" />
                            <span>Any Amount (₹)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPfType('percentage');
                              setPfValue(12);
                            }}
                            className={`flex-1 py-1 rounded text-[10px] font-semibold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                              pfType === 'percentage'
                                ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                            }`}
                          >
                            <Percent className="w-3 h-3" />
                            <span>% Rate</span>
                          </button>
                        </div>

                        <div>
                          <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                            {pfType === 'amount' ? 'Custom PF Amount (₹/mo)' : 'PF Rate (% of Basic)'}
                          </label>
                          <div className="relative">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono font-medium text-slate-400 text-xs">
                              {pfType === 'amount' ? '₹' : '%'}
                            </span>
                            <input
                              type="number"
                              step={pfType === 'percentage' ? '0.1' : '10'}
                              min="0"
                              value={pfValue}
                              onChange={(e) => setPfValue(Number(e.target.value))}
                              placeholder={pfType === 'amount' ? 'e.g. 1800' : '12'}
                              className="w-full bg-white dark:bg-[var(--surface-1)] pl-6 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-[var(--color-border)] font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-slate-400 tabular-nums"
                            />
                          </div>
                        </div>

                        {/* Presets */}
                        {pfType === 'amount' ? (
                          <div className="flex flex-wrap items-center gap-1 pt-0.5">
                            <button
                              type="button"
                              onClick={() => setPfValue(3000)}
                              className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                pfValue === 3000
                                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
                                  : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                              }`}
                            >
                              ₹3,000 (Basic ≥25k)
                            </button>
                            <button
                              type="button"
                              onClick={() => setPfValue(1800)}
                              className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                pfValue === 1800
                                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
                                  : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                              }`}
                            >
                              ₹1,800
                            </button>
                            <button
                              type="button"
                              onClick={() => setPfValue(2500)}
                              className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                pfValue === 2500
                                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
                                  : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                              }`}
                            >
                              ₹2,500
                            </button>
                            <button
                              type="button"
                              onClick={() => setPfValue(0)}
                              className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                pfValue === 0
                                  ? 'bg-rose-600 text-white border-transparent'
                                  : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                              }`}
                            >
                              ₹0
                            </button>
                          </div>
                        ) : (
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            Rule: Basic ≥ ₹25,000: fixed ₹3,000 | Basic &lt; ₹25,000: 12% of Basic
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-200/60 dark:border-[var(--color-border)] flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Monthly PF Cut:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                      {pfApplicable ? `₹${calculatedEmployeePF.toLocaleString('en-IN')}` : '₹0'}
                    </span>
                  </div>
                </div>

                {/* Professional Tax (PT) */}
                <div className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-[var(--surface-2)]/60 border border-slate-200/80 dark:border-[var(--color-border)] space-y-3 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-semibold text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                        <Receipt className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                        <span>Professional Tax (PT)</span>
                      </span>
                      <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={ptApplicable}
                          onChange={(e) => setPtApplicable(e.target.checked)}
                          className="w-4 h-4 rounded accent-slate-900 dark:accent-white cursor-pointer"
                        />
                        <span>Active</span>
                      </label>
                    </div>

                    {ptApplicable && (
                      <div className="space-y-2.5 pt-1">
                        <div>
                          <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                            Monthly PT Amount (Default ₹200)
                          </label>
                          <div className="relative">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono font-medium text-slate-400 text-xs">
                              ₹
                            </span>
                            <input
                              type="number"
                              min="0"
                              step="10"
                              value={ptAmount}
                              onChange={(e) => setPtAmount(Number(e.target.value))}
                              className="w-full bg-white dark:bg-[var(--surface-1)] pl-6 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-[var(--color-border)] font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-slate-400 tabular-nums"
                            />
                          </div>
                        </div>

                        {/* Presets */}
                        <div className="flex items-center gap-1.5 pt-0.5">
                          <button
                            type="button"
                            onClick={() => setPtAmount(200)}
                            className={`flex-1 py-1 rounded text-[10px] font-medium border transition-colors cursor-pointer ${
                              ptAmount === 200
                                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-2xs'
                                : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                            }`}
                          >
                            ₹200 (Std)
                          </button>
                          <button
                            type="button"
                            onClick={() => setPtAmount(150)}
                            className={`flex-1 py-1 rounded text-[10px] font-medium border transition-colors cursor-pointer ${
                              ptAmount === 150
                                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-2xs'
                                : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                            }`}
                          >
                            ₹150
                          </button>
                          <button
                            type="button"
                            onClick={() => setPtAmount(0)}
                            className={`flex-1 py-1 rounded text-[10px] font-medium border transition-colors cursor-pointer ${
                              ptAmount === 0
                                ? 'bg-rose-600 text-white border-transparent shadow-2xs'
                                : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                            }`}
                          >
                            ₹0 Exempt
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-200/60 dark:border-[var(--color-border)] flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Monthly PT Cut:</span>
                    <span className="font-mono font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                      {ptApplicable ? `₹${calculatedPT.toLocaleString('en-IN')}` : '₹0'}
                    </span>
                  </div>
                </div>

                {/* ESIC Deduction */}
                <div className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-[var(--surface-2)]/60 border border-slate-200/80 dark:border-[var(--color-border)] space-y-3 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-semibold text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                        <Receipt className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                        <span>ESIC Deduction</span>
                      </span>
                      <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={esicApplicable}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setEsicApplicable(checked);
                            if (!checked) {
                              setEmployerEsicApplicable(false);
                            }
                          }}
                          className="w-4 h-4 rounded accent-slate-900 dark:accent-white cursor-pointer"
                        />
                        <span>Active</span>
                      </label>
                    </div>

                    {esicApplicable && (
                      <div className="space-y-2.5 pt-1">
                        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/60 dark:bg-[var(--surface-3)]">
                          <button
                            type="button"
                            onClick={() => {
                              setEsicType('percentage');
                              setEsicValue(0.75);
                            }}
                            className={`flex-1 py-1 rounded text-[10px] font-semibold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                              esicType === 'percentage'
                                ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                            }`}
                          >
                            <Percent className="w-3 h-3" />
                            <span>% Rate</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEsicType('amount');
                              if (esicValue <= 5) setEsicValue(Math.round(grossSalary * 0.0075) || 200);
                            }}
                            className={`flex-1 py-1 rounded text-[10px] font-semibold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                              esicType === 'amount'
                                ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                            }`}
                          >
                            <Coins className="w-3 h-3" />
                            <span>Amount (₹)</span>
                          </button>
                        </div>

                        <div>
                          <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                            {esicType === 'amount' ? 'Fixed ESIC Amount (₹/mo)' : 'ESIC Rate (% of Basic)'}
                          </label>
                          <div className="relative">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono font-medium text-slate-400 text-xs">
                              {esicType === 'amount' ? '₹' : '%'}
                            </span>
                            <input
                              type="number"
                              step={esicType === 'percentage' ? '0.05' : '10'}
                              min="0"
                              value={esicValue}
                              onChange={(e) => setEsicValue(Number(e.target.value))}
                              placeholder={esicType === 'amount' ? 'e.g. 250' : '0.75'}
                              className="w-full bg-white dark:bg-[var(--surface-1)] pl-6 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-[var(--color-border)] font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-slate-400 tabular-nums"
                            />
                          </div>
                        </div>

                        {/* Presets */}
                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                          {esicType === 'percentage' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setEsicValue(0.75)}
                                className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                  esicValue === 0.75
                                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-2xs'
                                    : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                                }`}
                              >
                                0.75% (Std)
                              </button>
                              <button
                                type="button"
                                onClick={() => setEsicValue(1.75)}
                                className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                  esicValue === 1.75
                                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-2xs'
                                    : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                                }`}
                              >
                                1.75%
                              </button>
                              <button
                                type="button"
                                onClick={() => setEsicValue(0)}
                                className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                  esicValue === 0
                                    ? 'bg-rose-600 text-white border-transparent'
                                    : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                                }`}
                              >
                                0% Exempt
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => setEsicValue(200)}
                                className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                  esicValue === 200
                                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-2xs'
                                    : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                                }`}
                              >
                                ₹200
                              </button>
                              <button
                                type="button"
                                onClick={() => setEsicValue(300)}
                                className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                  esicValue === 300
                                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-2xs'
                                    : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                                }`}
                              >
                                ₹300
                              </button>
                              <button
                                type="button"
                                onClick={() => setEsicValue(0)}
                                className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                  esicValue === 0
                                    ? 'bg-rose-600 text-white border-transparent'
                                    : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                                }`}
                              >
                                ₹0 Exempt
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-200/60 dark:border-[var(--color-border)] flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Monthly ESIC Cut:</span>
                    <span className="font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                      {esicApplicable ? `₹${calculatedESIC.toLocaleString('en-IN')}` : '₹0'}
                    </span>
                  </div>
                </div>

                {/* Diwali Bonus Fund */}
                <div className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-[var(--surface-2)]/60 border border-slate-200/80 dark:border-[var(--color-border)] space-y-3 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-semibold text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                        <Gift className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                        <span>Diwali Bonus Fund</span>
                      </span>
                      <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={diwaliBonusApplicable}
                          onChange={(e) => setDiwaliBonusApplicable(e.target.checked)}
                          className="w-4 h-4 rounded accent-slate-900 dark:accent-white cursor-pointer"
                        />
                        <span>Active</span>
                      </label>
                    </div>

                    {diwaliBonusApplicable && (
                      <div className="space-y-2.5 pt-1">
                        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/60 dark:bg-[var(--surface-3)]">
                          <button
                            type="button"
                            onClick={() => {
                              setDiwaliBonusType('amount');
                              if (diwaliBonusType !== 'amount') {
                                setDiwaliBonusValue(diwaliBonusValue > 100 ? diwaliBonusValue : 2000);
                              }
                            }}
                            className={`flex-1 py-1 rounded text-[10px] font-semibold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                              diwaliBonusType === 'amount'
                                ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                            }`}
                          >
                            <Coins className="w-3 h-3" />
                            <span>Any Amount (₹)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDiwaliBonusType('percentage');
                              setDiwaliBonusValue(8.33);
                            }}
                            className={`flex-1 py-1 rounded text-[10px] font-semibold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                              diwaliBonusType === 'percentage'
                                ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                            }`}
                          >
                            <Percent className="w-3 h-3" />
                            <span>8.33% Rate</span>
                          </button>
                        </div>

                        <div>
                          <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                            {diwaliBonusType === 'amount' ? 'Custom Bonus Amount (₹/mo)' : 'Bonus Rate (% of Basic)'}
                          </label>
                          <div className="relative">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono font-medium text-slate-400 text-xs">
                              {diwaliBonusType === 'amount' ? '₹' : '%'}
                            </span>
                            <input
                              type="number"
                              step={diwaliBonusType === 'percentage' ? '0.01' : '1'}
                              min="0"
                              value={diwaliBonusValue === 0 ? '0' : (diwaliBonusValue ?? '')}
                              onChange={(e) => {
                                const val = e.target.value === '' ? 0 : Number(e.target.value);
                                setDiwaliBonusValue(isNaN(val) ? 0 : Math.max(0, val));
                              }}
                              placeholder={diwaliBonusType === 'amount' ? 'e.g. 2000' : '8.33'}
                              className="w-full bg-white dark:bg-[var(--surface-1)] pl-6 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-[var(--color-border)] font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-slate-400 tabular-nums"
                            />
                          </div>
                        </div>

                        {/* Presets */}
                        {diwaliBonusType === 'amount' ? (
                          <div className="flex flex-wrap items-center gap-1 pt-0.5">
                            <button
                              type="button"
                              onClick={() => setDiwaliBonusValue(2000)}
                              className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                diwaliBonusValue === 2000
                                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-2xs'
                                  : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                              }`}
                            >
                              ₹2,000
                            </button>
                            <button
                              type="button"
                              onClick={() => setDiwaliBonusValue(2500)}
                              className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                diwaliBonusValue === 2500
                                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-2xs'
                                  : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                              }`}
                            >
                              ₹2,500
                            </button>
                            <button
                              type="button"
                              onClick={() => setDiwaliBonusValue(3000)}
                              className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                diwaliBonusValue === 3000
                                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-2xs'
                                  : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                              }`}
                            >
                              ₹3,000
                            </button>
                            <button
                              type="button"
                              onClick={() => setDiwaliBonusValue(0)}
                              className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                diwaliBonusValue === 0
                                  ? 'bg-rose-600 text-white border-transparent shadow-2xs'
                                  : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                              }`}
                            >
                              ₹0
                            </button>
                          </div>
                        ) : (
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            Statutory 8.33% of Basic (Equivalent to 1 month salary saved over 12 months)
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-200/60 dark:border-[var(--color-border)] flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Monthly Bonus Reserve:</span>
                    <span className="font-mono font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                      {diwaliBonusApplicable ? `₹${calculatedDiwaliBonus.toLocaleString('en-IN')}` : '₹0'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Employer Contributions Group */}
            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Building className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Employer Side Statutory Contributions</span>
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-normal mt-0.5">
                    Employer PF share (EPF 3.67% + EPS 8.33%) deducted alongside employee deductions, plus Gratuity liability.
                  </p>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 shrink-0 self-start sm:self-auto font-mono tabular-nums">
                  Company Outlay: ₹{totalEmployerContribution.toLocaleString('en-IN')}/mo
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* Employer Side PF */}
                <div className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-[var(--surface-2)]/60 border border-slate-200/80 dark:border-[var(--color-border)] space-y-3 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-slate-900 dark:text-white text-xs flex items-center gap-1">
                          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          <span>Employer PF Contribution</span>
                        </span>
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                          Cut from Gross
                        </span>
                      </div>
                      <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={employerPfApplicable}
                          onChange={(e) => handleEmployerPfChange(employerPfType, employerPfValue, e.target.checked)}
                          className="w-4 h-4 rounded accent-slate-900 dark:accent-white cursor-pointer"
                        />
                        <span>Applicable</span>
                      </label>
                    </div>

                    {employerPfApplicable && (
                      <div className="space-y-2.5 pt-1">
                        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/60 dark:bg-[var(--surface-3)]">
                          <button
                            type="button"
                            onClick={() => {
                              const val = employerPfType === 'percentage' ? (basicSalary >= 25000 ? 3250 : Math.round(basicSalary * 0.13)) : employerPfValue;
                              handleEmployerPfChange('amount', val, true);
                            }}
                            className={`flex-1 py-1 rounded text-[10px] font-semibold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                              employerPfType === 'amount'
                                ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                            }`}
                          >
                            <Coins className="w-3 h-3" />
                            <span>Any Custom Amount (₹)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleEmployerPfChange('percentage', 13, true);
                            }}
                            className={`flex-1 py-1 rounded text-[10px] font-semibold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                              employerPfType === 'percentage'
                                ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                            }`}
                          >
                            <Percent className="w-3 h-3" />
                            <span>Percentage (13%)</span>
                          </button>
                        </div>

                        <div>
                          <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                            {employerPfType === 'amount' ? 'Employer PF Amount (₹/mo)' : 'Employer PF Rate (% of Basic)'}
                          </label>
                          <div className="relative">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono font-medium text-slate-400 text-xs">
                              {employerPfType === 'amount' ? '₹' : '%'}
                            </span>
                            <input
                              type="number"
                              step={employerPfType === 'percentage' ? '0.1' : '10'}
                              min="0"
                              value={employerPfValue}
                              onChange={(e) => handleEmployerPfChange(employerPfType, Number(e.target.value), true)}
                              placeholder={employerPfType === 'amount' ? 'e.g. 3250' : '13'}
                              className="w-full bg-white dark:bg-[var(--surface-1)] pl-6 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-[var(--color-border)] font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-slate-400 tabular-nums"
                            />
                          </div>
                        </div>

                        {/* Presets */}
                        {employerPfType === 'amount' ? (
                          <div className="flex flex-wrap items-center gap-1 pt-0.5">
                            <button
                              type="button"
                              onClick={() => handleEmployerPfChange('amount', 3250, true)}
                              className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                employerPfValue === 3250
                                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-2xs'
                                  : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                              }`}
                            >
                              ₹3,250 (Basic ≥25k)
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEmployerPfChange('amount', 3000, true)}
                              className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                employerPfValue === 3000
                                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-2xs'
                                  : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                              }`}
                            >
                              ₹3,000
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEmployerPfChange('amount', 2500, true)}
                              className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                employerPfValue === 2500
                                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-2xs'
                                  : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                              }`}
                            >
                              ₹2,500
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEmployerPfChange('amount', 0, true)}
                              className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                employerPfValue === 0
                                  ? 'bg-rose-600 text-white border-transparent shadow-2xs'
                                  : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                              }`}
                            >
                              ₹0 Exempt
                            </button>
                          </div>
                        ) : (
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            Rule: Basic ≥ ₹25,000: fixed ₹3,250 | Basic &lt; ₹25,000: 13% of Basic
                          </p>
                        )}

                        {/* Statutory Split Card */}
                        <div className="p-2.5 rounded-lg bg-slate-100/70 dark:bg-[var(--surface-3)]/60 border border-slate-200/60 dark:border-[var(--color-border)] space-y-1 text-[11px]">
                          <div className="flex justify-between text-slate-700 dark:text-slate-300 font-medium">
                            <span>Account 01 (EPF 3.67%):</span>
                            <span className="font-mono font-bold tabular-nums">₹{calculatedEmployerEpf.toLocaleString('en-IN')}</span>
                          </div>
                          <div className="flex justify-between text-slate-700 dark:text-slate-300 font-medium">
                            <span>Account 10 (EPS Pension 8.33%):</span>
                            <span className="font-mono font-bold tabular-nums">₹{calculatedEps.toLocaleString('en-IN')}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-200/60 dark:border-[var(--color-border)] flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Monthly Employer PF:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                      {employerPfApplicable ? `₹${calculatedEmployerPF.toLocaleString('en-IN')}` : '₹0'}
                    </span>
                  </div>
                </div>

                {/* Employer Side ESIC */}
                <div className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-[var(--surface-2)]/60 border border-slate-200/80 dark:border-[var(--color-border)] space-y-3 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-slate-900 dark:text-white text-xs flex items-center gap-1">
                          <Receipt className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                          <span>Employer ESIC Contribution</span>
                        </span>
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                          Cut from Employee
                        </span>
                      </div>
                      <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={employerEsicApplicable}
                          onChange={(e) => handleEmployerEsicChange(employerEsicType, employerEsicValue, e.target.checked)}
                          className="w-4 h-4 rounded accent-slate-900 dark:accent-white cursor-pointer"
                        />
                        <span>Applicable</span>
                      </label>
                    </div>

                    {employerEsicApplicable && (
                      <div className="space-y-2.5 pt-1">
                        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/60 dark:bg-[var(--surface-3)]">
                          <button
                            type="button"
                            onClick={() => {
                              handleEmployerEsicChange('percentage', 3.25, true);
                            }}
                            className={`flex-1 py-1 rounded text-[10px] font-semibold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                              employerEsicType === 'percentage'
                                ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                            }`}
                          >
                            <Percent className="w-3 h-3" />
                            <span>Percentage (3.25%)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const val = employerEsicType === 'amount' ? employerEsicValue : (Math.round(grossSalary * 0.0325) || 683);
                              handleEmployerEsicChange('amount', val, true);
                            }}
                            className={`flex-1 py-1 rounded text-[10px] font-semibold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                              employerEsicType === 'amount'
                                ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                            }`}
                          >
                            <Coins className="w-3 h-3" />
                            <span>Custom Amount (₹)</span>
                          </button>
                        </div>

                        <div>
                          <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                            {employerEsicType === 'amount' ? 'Employer ESIC Amount (₹/mo)' : 'Employer ESIC Rate (% of Basic)'}
                          </label>
                          <div className="relative">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono font-medium text-slate-400 text-xs">
                              {employerEsicType === 'amount' ? '₹' : '%'}
                            </span>
                            <input
                              type="number"
                              step={employerEsicType === 'percentage' ? '0.05' : '10'}
                              min="0"
                              value={employerEsicValue}
                              onChange={(e) => handleEmployerEsicChange(employerEsicType, Number(e.target.value), true)}
                              placeholder={employerEsicType === 'amount' ? 'e.g. 683' : '3.25'}
                              className="w-full bg-white dark:bg-[var(--surface-1)] pl-6 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-[var(--color-border)] font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-slate-400 tabular-nums"
                            />
                          </div>
                        </div>

                        {/* Presets */}
                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                          {employerEsicType === 'percentage' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleEmployerEsicChange('percentage', 3.25, true)}
                                className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                  employerEsicValue === 3.25
                                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-2xs'
                                    : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                                }`}
                              >
                                3.25% (Std)
                              </button>
                              <button
                                type="button"
                                onClick={() => handleEmployerEsicChange('percentage', 4.0, true)}
                                className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                  employerEsicValue === 4.0
                                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-2xs'
                                    : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                                }`}
                              >
                                4.00%
                              </button>
                              <button
                                type="button"
                                onClick={() => handleEmployerEsicChange('percentage', 0, true)}
                                className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                  employerEsicValue === 0
                                    ? 'bg-rose-600 text-white border-transparent'
                                    : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                                }`}
                              >
                                0% Exempt
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleEmployerEsicChange('amount', 683, true)}
                                className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                  employerEsicValue === 683
                                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-2xs'
                                    : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                                }`}
                              >
                                ₹683
                              </button>
                              <button
                                type="button"
                                onClick={() => handleEmployerEsicChange('amount', 500, true)}
                                className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                  employerEsicValue === 500
                                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-2xs'
                                    : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                                }`}
                              >
                                ₹500
                              </button>
                              <button
                                type="button"
                                onClick={() => handleEmployerEsicChange('amount', 0, true)}
                                className={`px-2 py-0.5 rounded text-[9px] font-medium border transition-colors cursor-pointer ${
                                  employerEsicValue === 0
                                    ? 'bg-rose-600 text-white border-transparent'
                                    : 'bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)] hover:bg-slate-100'
                                }`}
                              >
                                ₹0 Exempt
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-200/60 dark:border-[var(--color-border)] flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Monthly Employer ESIC Cut:</span>
                    <span className="font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                      {employerEsicApplicable ? `₹${calculatedEmployerESIC.toLocaleString('en-IN')}` : '₹0'}
                    </span>
                  </div>
                </div>

                {/* Gratuity */}
                <div className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-[var(--surface-2)]/60 border border-slate-200/80 dark:border-[var(--color-border)] space-y-3 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-semibold text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                        <Award className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                        <span>Gratuity (Gechuvity)</span>
                      </span>
                      <label className="flex items-center gap-1.5 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={gratuityApplicable}
                          onChange={(e) => setGratuityApplicable(e.target.checked)}
                          className="w-4 h-4 rounded accent-slate-900 dark:accent-white cursor-pointer"
                        />
                        <span>Applicable</span>
                      </label>
                    </div>

                    {gratuityApplicable && (
                      <div className="space-y-2.5 pt-1">
                        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/60 dark:bg-[var(--surface-3)]">
                          <button
                            type="button"
                            onClick={() => {
                              setGratuityType('percentage');
                              setGratuityValue(4.81);
                            }}
                            className={`flex-1 py-1 rounded text-[10px] font-semibold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                              gratuityType === 'percentage'
                                ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                            }`}
                          >
                            <Percent className="w-3 h-3" />
                            <span>Percentage (4.81%)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setGratuityType('amount');
                              setGratuityValue(1500);
                            }}
                            className={`flex-1 py-1 rounded text-[10px] font-semibold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                              gratuityType === 'amount'
                                ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                            }`}
                          >
                            <Coins className="w-3 h-3" />
                            <span>Fixed Amount (₹)</span>
                          </button>
                        </div>

                        <div>
                          <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                            {gratuityType === 'percentage'
                              ? 'Gratuity Rate (% of Basic, 15/26 days = 4.81%)'
                              : 'Fixed Monthly Gratuity Accrual (₹)'}
                          </label>
                          <div className="relative">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono font-medium text-slate-400 text-xs">
                              {gratuityType === 'percentage' ? '%' : '₹'}
                            </span>
                            <input
                              type="number"
                              step={gratuityType === 'percentage' ? '0.01' : '50'}
                              min="0"
                              value={gratuityValue}
                              onChange={(e) => setGratuityValue(Number(e.target.value))}
                              className="w-full bg-white dark:bg-[var(--surface-1)] pl-6 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-[var(--color-border)] font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-slate-400 tabular-nums"
                            />
                          </div>
                        </div>

                        <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-normal p-2 rounded-lg bg-slate-100/60 dark:bg-[var(--surface-3)]/50 border border-slate-200/50 dark:border-[var(--color-border)]">
                          Payment of Gratuity Act, 1972 statutory liability provision (15 days wages per completed service year).
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-200/60 dark:border-[var(--color-border)] flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Monthly Gratuity:</span>
                    <span className="font-mono font-bold text-purple-700 dark:text-purple-400 tabular-nums">
                      {gratuityApplicable ? `₹${calculatedGratuity.toLocaleString('en-IN')}` : '₹0'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Company Loan & Advance Deduction */}
            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    <span>Company Loan & Monthly Deduction</span>
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-normal mt-0.5">
                    Active company advances and loan monthly EMI recovered directly from payroll.
                  </p>
                </div>

                {activeLoan ? (
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800 flex items-center gap-1.5 self-start sm:self-auto">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Active EMI: ₹{loanMonthlyEmi.toLocaleString('en-IN')}/mo
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSection('loans_site');
                      setIsAddingLoan(true);
                    }}
                    className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-[var(--surface-2)] dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-[var(--color-border)] flex items-center gap-1.5 transition-colors cursor-pointer self-start sm:self-auto"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Loan / Advance</span>
                  </button>
                )}
              </div>

              {activeLoan ? (
                <div className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-[var(--surface-2)]/60 border border-slate-200/80 dark:border-[var(--color-border)] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800 uppercase">
                        {activeLoan.loanType?.replace('_', ' ') || 'Personal Loan'}
                      </span>
                      <span className="text-xs text-slate-600 dark:text-slate-400">
                        Tenure: {activeLoan.paidMonths || 0} / {activeLoan.tenureMonths || 12} months completed
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <span className="text-slate-500">Remaining Balance:</span>
                      <span className="font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                        ₹{Number(activeLoan.balanceAmount || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <div className="p-2.5 rounded-lg bg-white dark:bg-[var(--surface-1)] border border-slate-200/60 dark:border-[var(--color-border)]">
                      <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block">Sanctioned Amount</span>
                      <span className="text-xs font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                        ₹{Number(activeLoan.amount || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white dark:bg-[var(--surface-1)] border border-slate-200/60 dark:border-[var(--color-border)]">
                      <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block">Total Recovered</span>
                      <span className="text-xs font-bold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                        ₹{Number(activeLoan.totalPaid || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white dark:bg-[var(--surface-1)] border border-slate-200/60 dark:border-[var(--color-border)]">
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                          Monthly Loan EMI (₹)
                        </label>
                        <span className="text-[9px] text-purple-600 font-medium">Included in Total</span>
                      </div>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono font-medium text-slate-400 text-xs">
                          ₹
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="100"
                          value={loanMonthlyEmi}
                          onChange={(e) => setLoanMonthlyEmi(Number(e.target.value))}
                          className="w-full bg-slate-50 dark:bg-[var(--surface-2)] pl-6 pr-2 py-1 rounded-lg border border-slate-200 dark:border-[var(--color-border)] font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-purple-400 tabular-nums"
                          placeholder="e.g. 2000"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-50/60 dark:bg-[var(--surface-2)]/40 border border-dashed border-slate-200 dark:border-[var(--color-border)] flex items-center justify-between">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    No active company loan or salary advance deduction for this employee.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSection('loans_site');
                      setIsAddingLoan(true);
                    }}
                    className="text-xs text-purple-600 hover:text-purple-700 dark:text-purple-400 font-semibold cursor-pointer"
                  >
                    Issue Loan / Advance →
                  </button>
                </div>
              )}
            </div>

            {/* 4. TDS & Other Custom Deductions */}
            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>Other Deductions & Income Tax (TDS)</span>
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-normal mt-0.5">
                    Configure monthly Tax Deducted at Source (TDS) and custom recurring salary deductions (e.g. canteen, uniform, damages).
                  </p>
                </div>

                {(effectiveTds > 0 || effectiveOther > 0) && (
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 flex items-center gap-1.5 self-start sm:self-auto">
                    Total: -₹{(effectiveTds + effectiveOther).toLocaleString('en-IN')}/mo
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* TDS Monthly Deduction */}
                <div className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-[var(--surface-2)]/60 border border-slate-200/80 dark:border-[var(--color-border)] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <span>Income Tax / TDS (Monthly)</span>
                    </label>
                    {effectiveTds > 0 && (
                      <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                        ₹{effectiveTds.toLocaleString('en-IN')}/mo
                      </span>
                    )}
                  </div>

                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono font-medium text-slate-400 text-xs">
                      ₹
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={tdsMonthly}
                      onChange={(e) => setTdsMonthly(Number(e.target.value))}
                      placeholder="0"
                      className="w-full bg-white dark:bg-[var(--surface-1)] pl-7 pr-3 py-2 rounded-lg border border-slate-200 dark:border-[var(--color-border)] font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-blue-500 tabular-nums"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] text-slate-400">Quick set:</span>
                    {[0, 500, 1000, 2000, 5000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setTdsMonthly(amt)}
                        className={`px-2 py-0.5 rounded text-[10px] font-medium border transition-colors cursor-pointer ${
                          tdsMonthly === amt
                            ? 'bg-blue-100 dark:bg-blue-900/60 border-blue-300 text-blue-800 dark:text-blue-200 font-bold'
                            : 'bg-white dark:bg-[var(--surface-1)] border-slate-200 dark:border-[var(--color-border)] text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {amt === 0 ? '₹0 (None)' : `₹${amt.toLocaleString('en-IN')}`}
                      </button>
                    ))}
                  </div>

                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Deducted from monthly pay and deposited against employee PAN towards Income Tax.
                  </p>
                </div>

                {/* Other Custom Deductions */}
                <div className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-[var(--surface-2)]/60 border border-slate-200/80 dark:border-[var(--color-border)] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <span>Other Recurring Deductions</span>
                    </label>
                    {effectiveOther > 0 && (
                      <span className="text-[10px] font-semibold text-purple-600 dark:text-purple-400">
                        ₹{effectiveOther.toLocaleString('en-IN')}/mo
                      </span>
                    )}
                  </div>

                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono font-medium text-slate-400 text-xs">
                      ₹
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="50"
                      value={otherDeductions}
                      onChange={(e) => setOtherDeductions(Number(e.target.value))}
                      placeholder="0"
                      className="w-full bg-white dark:bg-[var(--surface-1)] pl-7 pr-3 py-2 rounded-lg border border-slate-200 dark:border-[var(--color-border)] font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-purple-500 tabular-nums"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] text-slate-400">Quick set:</span>
                    {[0, 300, 500, 1000, 1500].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setOtherDeductions(amt)}
                        className={`px-2 py-0.5 rounded text-[10px] font-medium border transition-colors cursor-pointer ${
                          otherDeductions === amt
                            ? 'bg-purple-100 dark:bg-purple-900/60 border-purple-300 text-purple-800 dark:text-purple-200 font-bold'
                            : 'bg-white dark:bg-[var(--surface-1)] border-slate-200 dark:border-[var(--color-border)] text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {amt === 0 ? '₹0 (None)' : `₹${amt.toLocaleString('en-IN')}`}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-1 pt-1 border-t border-slate-200/60 dark:border-[var(--color-border)]">
                    <label className="text-[10px] font-medium text-slate-600 dark:text-slate-400 block">
                      Deduction Reason / Remarks
                    </label>
                    <input
                      type="text"
                      value={otherDeductionsRemarks}
                      onChange={(e) => setOtherDeductionsRemarks(e.target.value)}
                      placeholder="e.g. Canteen charges, Transport, Uniform, Damage recovery..."
                      className="w-full bg-white dark:bg-[var(--surface-1)] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[var(--color-border)] text-xs text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-purple-500"
                    />
                    <div className="flex items-center gap-1 flex-wrap pt-0.5">
                      <span className="text-[9px] text-slate-400">Presets:</span>
                      {['Canteen', 'Uniform', 'Transport', 'Tool Recovery', 'Advance Recovery'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setOtherDeductionsRemarks(preset)}
                          className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[var(--surface-3)] text-slate-600 dark:text-slate-300 hover:text-purple-600 cursor-pointer"
                        >
                          +{preset}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3. LOANS & WORKPLACE SETTINGS */}
        {(activeSection === 'loans_site' || activeSection === 'all') && (
          <div className="space-y-4">
            {/* Employee Loan Section */}
            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    <span>Company Loan & Monthly Deduction</span>
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-normal mt-0.5">
                    Assigned company advances and active EMI recovery deducted from monthly payroll.
                  </p>
                </div>

                {!activeLoan && !isAddingLoan && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsAddingLoan(true)}
                    icon={<Plus className="w-3.5 h-3.5" />}
                    className="rounded-xl"
                  >
                    Add Loan to Employee
                  </Button>
                )}
              </div>

              {activeLoan ? (
                <div className="p-4 rounded-xl bg-slate-50/70 dark:bg-[var(--surface-2)]/60 border border-slate-200/80 dark:border-[var(--color-border)] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800 uppercase">
                        {activeLoan.loanType?.replace('_', ' ') || 'Personal Loan'}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        Progress: {activeLoan.paidMonths || 0} of {activeLoan.tenureMonths || 12} months
                      </span>
                    </div>
                    <span className="text-xs font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                      Balance: ₹{Number(activeLoan.balanceAmount || 0).toLocaleString('en-IN')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                    <div className="p-2.5 rounded-lg bg-white dark:bg-[var(--surface-1)] border border-slate-200/60 dark:border-[var(--color-border)]">
                      <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block">Sanctioned Principal</span>
                      <span className="text-sm font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                        ₹{Number(activeLoan.amount || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white dark:bg-[var(--surface-1)] border border-slate-200/60 dark:border-[var(--color-border)]">
                      <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block">Total Recovered</span>
                      <span className="text-sm font-bold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                        ₹{Number(activeLoan.totalPaid || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white dark:bg-[var(--surface-1)] border border-slate-200/60 dark:border-[var(--color-border)]">
                      <label className="text-[10px] font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                        Edit Monthly EMI (₹) *
                      </label>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono font-medium text-slate-400 text-xs">
                          ₹
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="100"
                          value={loanMonthlyEmi}
                          onChange={(e) => setLoanMonthlyEmi(Number(e.target.value))}
                          className="w-full bg-slate-50 dark:bg-[var(--surface-2)] pl-6 pr-2 py-1 rounded-lg border border-slate-200 dark:border-[var(--color-border)] font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-slate-400 tabular-nums"
                          placeholder="e.g. 3000"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ) : isAddingLoan ? (
                <div className="p-4 rounded-xl bg-slate-50/70 dark:bg-[var(--surface-2)]/60 border border-slate-200/80 dark:border-[var(--color-border)] space-y-3 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Plus className="w-4 h-4 text-purple-600" />
                      <span>Issue New Loan Advance</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsAddingLoan(false)}
                      className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      ✕ Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">Loan Category</label>
                      <select
                        value={newLoanType}
                        onChange={(e) => setNewLoanType(e.target.value)}
                        className="w-full bg-white dark:bg-[var(--surface-1)] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[var(--color-border)] text-xs font-medium outline-none"
                      >
                        <option value="personal">Personal Loan</option>
                        <option value="festival_advance">Festival Advance</option>
                        <option value="emergency">Emergency Assistance</option>
                        <option value="medical">Medical Relief</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">Principal Amount (₹)</label>
                      <input
                        type="number"
                        min="1000"
                        step="1000"
                        value={newLoanAmount}
                        onChange={(e) => {
                          const amt = Number(e.target.value);
                          setNewLoanAmount(amt);
                          setNewLoanMonthlyEmi(Math.round(amt / (newLoanTenure || 10)));
                        }}
                        className="w-full bg-white dark:bg-[var(--surface-1)] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[var(--color-border)] text-xs font-mono font-bold outline-none tabular-nums"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">Tenure (Months)</label>
                      <input
                        type="number"
                        min="1"
                        max="60"
                        value={newLoanTenure}
                        onChange={(e) => {
                          const ten = Number(e.target.value);
                          setNewLoanTenure(ten);
                          if (ten > 0) setNewLoanMonthlyEmi(Math.round(newLoanAmount / ten));
                        }}
                        className="w-full bg-white dark:bg-[var(--surface-1)] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[var(--color-border)] text-xs font-mono font-bold outline-none tabular-nums"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">Monthly Deduction (₹)</label>
                      <input
                        type="number"
                        min="100"
                        step="50"
                        value={newLoanMonthlyEmi}
                        onChange={(e) => setNewLoanMonthlyEmi(Number(e.target.value))}
                        className="w-full bg-white dark:bg-[var(--surface-1)] px-2.5 py-1.5 rounded-lg border border-purple-300 dark:border-purple-800 text-xs font-mono font-bold text-purple-700 dark:text-purple-300 outline-none tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">Reason / Notes</label>
                    <input
                      type="text"
                      value={newLoanReason}
                      onChange={(e) => setNewLoanReason(e.target.value)}
                      placeholder="e.g. Approved festive staff advance"
                      className="w-full bg-white dark:bg-[var(--surface-1)] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[var(--color-border)] text-xs outline-none"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Loan will be activated immediately upon saving compensation.
                    </span>
                    <Button type="button" variant="outline" size="sm" onClick={() => setIsAddingLoan(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)]/40 border border-slate-200/60 dark:border-[var(--color-border)] text-center text-xs text-slate-500 dark:text-slate-400">
                  No active loan running for this employee. Click <strong className="text-slate-700 dark:text-slate-300 font-semibold">"Add Loan to Employee"</strong> above to assign an advance.
                </div>
              )}
            </div>

            {/* Working Site Assignment */}
            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Factory className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>Employee Working Site Assignment</span>
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-normal mt-0.5">
                    Assign staff member to a manufacturing plant, corporate office, or regional warehouse facility.
                  </p>
                </div>

                {!isAddingSite && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsAddingSite(true)}
                    icon={<Plus className="w-3.5 h-3.5" />}
                    className="rounded-xl"
                  >
                    Add Working Site
                  </Button>
                )}
              </div>

              {/* Working Sites Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {workingSites.map((site) => {
                  const isSelected = selectedSite.toLowerCase() === site.name.toLowerCase();
                  return (
                    <button
                      key={site.id}
                      type="button"
                      onClick={() => {
                        setSelectedSite(site.name);
                        setSelectedSiteId(site.id);
                      }}
                      className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                        isSelected
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-transparent shadow-xs ring-2 ring-slate-900/10 dark:ring-white/20'
                          : 'bg-slate-50/70 dark:bg-[var(--surface-2)]/60 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-[var(--color-border)] hover:bg-slate-100 dark:hover:bg-[var(--surface-3)]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        {site.name.toLowerCase().includes('plant') || site.name.toLowerCase().includes('factory') ? (
                          <Factory className={`w-4 h-4 ${isSelected ? 'text-amber-400 dark:text-amber-600' : 'text-amber-600 dark:text-amber-400'}`} />
                        ) : site.name.toLowerCase().includes('warehouse') ? (
                          <Warehouse className={`w-4 h-4 ${isSelected ? 'text-sky-400 dark:text-sky-600' : 'text-sky-600 dark:text-sky-400'}`} />
                        ) : (
                          <Building2 className={`w-4 h-4 ${isSelected ? 'text-blue-400 dark:text-blue-600' : 'text-blue-600 dark:text-blue-400'}`} />
                        )}
                        {isSelected && <Check className="w-4 h-4 stroke-[2.5]" />}
                      </div>
                      <div>
                        <p className={`font-semibold text-xs leading-tight ${isSelected ? 'text-white dark:text-slate-900' : 'text-slate-900 dark:text-white'}`}>
                          {site.name}
                        </p>
                        <span className={`text-[10px] uppercase font-medium mt-0.5 block ${isSelected ? 'text-slate-300 dark:text-slate-600' : 'text-slate-400 dark:text-slate-500'}`}>
                          {site.type || 'Facility'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Inline Site Creator */}
              {isAddingSite && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)]/60 border border-slate-200/80 dark:border-[var(--color-border)] space-y-3 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                      <span>Create New Facility Site</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsAddingSite(false)}
                      className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      ✕ Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="sm:col-span-2">
                      <input
                        type="text"
                        value={newSiteName}
                        onChange={(e) => setNewSiteName(e.target.value)}
                        placeholder="e.g. Sanand Plant Unit 2, Surat Hub"
                        className="w-full bg-white dark:bg-[var(--surface-1)] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[var(--color-border)] text-xs outline-none"
                      />
                    </div>
                    <div>
                      <select
                        value={newSiteType}
                        onChange={(e) => setNewSiteType(e.target.value as any)}
                        className="w-full bg-white dark:bg-[var(--surface-1)] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[var(--color-border)] text-xs outline-none font-medium"
                      >
                        <option value="plant">Plant / Factory</option>
                        <option value="office">Corporate Office</option>
                        <option value="warehouse">Warehouse</option>
                        <option value="other">Other Facility</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <Button type="button" variant="outline" size="sm" onClick={() => setIsAddingSite(false)}>
                      Cancel
                    </Button>
                    <Button type="button" variant="primary" size="sm" onClick={handleCreateSite}>
                      Save & Select Site
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 4. WATERFALL COMPENSATION SUMMARY CARD (Always accessible audit breakdown) */}
        <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-[var(--surface-2)]/40 border border-slate-200/80 dark:border-[var(--color-border)] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Compensation Waterfall Audit</span>
            </span>
            <span className="text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
              Gross: ₹{grossSalary.toLocaleString('en-IN')}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/60 dark:border-[var(--color-border)]">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium block">1. Monthly Gross</span>
              <span className="text-xs font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                ₹{grossSalary.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/60 dark:border-[var(--color-border)]">
              <span className="text-[10px] text-rose-600 dark:text-rose-400 font-medium block">2. Employee PF</span>
              <span className="text-xs font-bold font-mono text-rose-600 dark:text-rose-400 tabular-nums">
                -₹{calculatedEmployeePF.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/60 dark:border-[var(--color-border)]">
              <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium block">3. Employer PF Cut</span>
              <span className="text-xs font-bold font-mono text-amber-600 dark:text-amber-400 tabular-nums">
                -₹{calculatedEmployerPF.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/60 dark:border-[var(--color-border)]">
              <span className="text-[10px] text-purple-600 dark:text-purple-400 font-medium block">4. Other Deductions & Loans</span>
              <span className="text-xs font-bold font-mono text-purple-600 dark:text-purple-400 tabular-nums">
                -₹{totalOtherStatutoryAndLoans.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          {/* Complete Itemized Deduction Audit Breakdown */}
          <div className="p-2.5 rounded-xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/60 dark:border-[var(--color-border)] space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              <span className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-purple-500" />
                <span>Complete Deductions Itemization (-₹{totalMonthlyDeductions.toLocaleString('en-IN')} Total)</span>
              </span>
              <span className="text-[10px] font-normal text-slate-500">
                {grossSalary > 0 ? `${((totalMonthlyDeductions / grossSalary) * 100).toFixed(1)}% of Gross` : '0%'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {calculatedEmployeePF > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 text-[10px]">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Employee PF:</span>
                  <span className="font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                    -₹{calculatedEmployeePF.toLocaleString('en-IN')}
                  </span>
                </span>
              )}

              {calculatedEmployerPF > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/40 text-[10px]">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Employer PF:</span>
                  <span className="font-mono font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                    -₹{calculatedEmployerPF.toLocaleString('en-IN')}
                  </span>
                </span>
              )}

              {calculatedEmployerESIC > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 text-[10px]">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Employer ESIC Cut:</span>
                  <span className="font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                    -₹{calculatedEmployerESIC.toLocaleString('en-IN')}
                  </span>
                </span>
              )}

              {calculatedPT > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/40 text-[10px]">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Prof. Tax (PT):</span>
                  <span className="font-mono font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                    -₹{calculatedPT.toLocaleString('en-IN')}
                  </span>
                </span>
              )}

              {calculatedDiwaliBonus > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/40 text-[10px]">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Diwali Bonus:</span>
                  <span className="font-mono font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                    -₹{calculatedDiwaliBonus.toLocaleString('en-IN')}
                  </span>
                </span>
              )}

              {effectiveLoanEmi > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-900/40 text-[10px]">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">
                    Company Loan EMI ({activeLoan?.loanType?.replace('_', ' ') || 'Loan'}):
                  </span>
                  <span className="font-mono font-bold text-purple-700 dark:text-purple-300 tabular-nums">
                    -₹{effectiveLoanEmi.toLocaleString('en-IN')}
                  </span>
                </span>
              )}

              {effectiveTds > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-900/40 text-[10px]">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">TDS (Tax):</span>
                  <span className="font-mono font-bold text-cyan-700 dark:text-cyan-300 tabular-nums">
                    -₹{effectiveTds.toLocaleString('en-IN')}
                  </span>
                </span>
              )}

              {effectiveOther > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900/40 text-[10px]">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">
                    Other {otherDeductionsRemarks ? `(${otherDeductionsRemarks})` : ''}:
                  </span>
                  <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300 tabular-nums">
                    -₹{effectiveOther.toLocaleString('en-IN')}
                  </span>
                </span>
              )}

              {calculatedESIC > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-900/40 text-[10px]">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">ESIC:</span>
                  <span className="font-mono font-bold text-orange-600 dark:text-orange-400 tabular-nums">
                    -₹{calculatedESIC.toLocaleString('en-IN')}
                  </span>
                </span>
              )}

              {totalMonthlyDeductions === 0 && (
                <span className="text-[10px] text-slate-400 italic">No active deductions configured</span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/60 dark:border-[var(--color-border)] gap-2">
            <span>
              Net In-Hand = Gross (₹{grossSalary.toLocaleString('en-IN')}) − Total Deductions (₹{totalMonthlyDeductions.toLocaleString('en-IN')}) = <strong className="text-emerald-700 dark:text-emerald-400 font-mono font-bold tabular-nums">₹{estimatedNetPay.toLocaleString('en-IN')}</strong>
            </span>
            <span className="font-mono text-[10px]">
              Annual Package: ₹{annualCtc.toLocaleString('en-IN')}
            </span>
          </div>
        </div>
      </form>
    </MasterModal>
  );
};
