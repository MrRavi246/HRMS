import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';
import { useHRMS } from '../../context/HRMSContext';
import { loanService } from '../../services/api';
import { MasterModal } from '../common/MasterModal';
import { Button } from '../common/Button';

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
  } = useHRMS();

  const emp = modalState.editCompensation || selectedEmployee;

  // Calculation Basis: 'ctc' (Employer PF cut from CTC) | 'gross'
  const [calculationBasis, setCalculationBasis] = useState<'ctc' | 'gross'>('ctc');
  const [monthlyCtc, setMonthlyCtc] = useState<number>(46800);
  const [annualCtc, setAnnualCtc] = useState<number>(561600);

  // Gross and Wage breakdown: Basic Salary, HRA & Special Allowance
  // Breakdown mode: 'manual' (Amount edit, auto-calculates %) | 'percentage' (% edit, auto-calculates ₹)
  const [breakdownMode, setBreakdownMode] = useState<'manual' | 'percentage'>('manual');
  const [grossSalary, setGrossSalary] = useState<number>(45000);
  const [basicSalary, setBasicSalary] = useState<number>(22500);
  const [hra, setHra] = useState<number>(13500);
  const [specialAllowance, setSpecialAllowance] = useState<number>(9000);
  const [conveyance, setConveyance] = useState<number>(0);
  const [basicPercent, setBasicPercent] = useState<number>(50);
  const [hraPercent, setHraPercent] = useState<number>(30);
  const [specialAllowancePercent, setSpecialAllowancePercent] = useState<number>(20);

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

  // Gratuity ("Gechuvity") settings - Fixed or Percentage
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

  // Initialize values when modal opens
  useEffect(() => {
    if (emp) {
      const struct = emp.salaryStructure;
      const gross = struct?.grossSalary || emp.grossSalary || 45000;
      let basic = struct?.basicSalary;
      let computedHra = struct?.hra;
      let special = struct?.specialAllowance;
      const conv = struct?.conveyance || 0;

      if (basic === undefined || basic === null) {
        basic = Math.round(gross * 0.5);
        computedHra = Math.round(gross * 0.3);
        special = Math.max(0, gross - basic - computedHra);
      } else if (computedHra === undefined || computedHra === null) {
        computedHra = Math.round(gross * 0.3);
        special = Math.max(0, gross - basic - computedHra);
      } else if (special === undefined || special === null) {
        special = Math.max(0, gross - basic - computedHra - conv);
      }

      const bPct = gross > 0 ? Number(((basic / gross) * 100).toFixed(1)) : 50;
      const hPct = gross > 0 ? Number(((computedHra / gross) * 100).toFixed(1)) : 30;
      const sPct = gross > 0 ? Number(((special / gross) * 100).toFixed(1)) : 20;

      // Employee PF
      const isEmpPf = struct?.pfApplicable ?? true;
      const empPfT = (struct?.pfType as any) || (basic >= 25000 ? 'amount' : 'percentage');
      const empPfV = struct?.pfValue ?? (basic >= 25000 ? 3000 : 12);

      // Employer PF
      const isErPf = struct?.employerPfApplicable ?? true;
      const erPfT = (struct?.employerPfType as any) || (basic >= 25000 ? 'amount' : 'percentage');
      const erPfV = struct?.employerPfValue ?? (basic >= 25000 ? 3250 : 13);

      let erPfAmt = 0;
      if (isErPf) {
        if (erPfT === 'amount') {
          erPfAmt = Math.max(0, Math.round(erPfV));
        } else if (basic >= 25000) {
          erPfAmt = 3250;
        } else {
          erPfAmt = Math.round(basic * (erPfV / 100));
        }
      }

      const aCtc = struct?.ctc && struct.ctc > 0 ? struct.ctc : gross * 12;
      const mCtc = Math.round(aCtc / 12);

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
      setPtApplicable(struct?.ptApplicable ?? (gross >= 12000));
      setPtAmount(struct?.ptAmount !== undefined ? Number(struct.ptAmount) : 200);

      // Gratuity
      setGratuityApplicable(struct?.gratuityApplicable ?? false);
      setGratuityType((struct?.gratuityType as any) || 'percentage');
      setGratuityValue(struct?.gratuityValue !== undefined ? Number(struct.gratuityValue) : 4.81);

      // Diwali Bonus (allows ANY custom amount or percentage)
      setDiwaliBonusApplicable(struct?.diwaliBonusApplicable ?? true);
      const savedBonusType = (struct?.diwaliBonusType as any) || (struct?.diwaliBonusMonthlyDeduction ? 'amount' : 'amount');
      setDiwaliBonusType(savedBonusType);
      setDiwaliBonusValue(
        struct?.diwaliBonusValue !== undefined
          ? Number(struct.diwaliBonusValue)
          : (savedBonusType === 'amount' ? (struct?.diwaliBonusMonthlyDeduction || 2000) : 8.33)
      );

      // Working Site
      setSelectedSite(emp.workingSite || 'Office');
      setSelectedSiteId(emp.workingSiteId);

      // Fetch active loans for this employee to allow editing monthly deduction
      setIsAddingLoan(false);
      const targetEmpId = emp.id || emp.employee_code;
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
            setActiveLoan(emp.activeLoan || null);
            setLoanMonthlyEmi(Number(emp.activeLoan?.monthlyEmi) || 0);
          });
      }
    }
  }, [emp]);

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

  // Synchronize wage breakdown when Gross or Monthly CTC changes
  const updateWageBreakdownFromGross = (newGross: number) => {
    if (newGross <= 0) {
      setBasicSalary(0);
      setHra(0);
      setSpecialAllowance(0);
      return;
    }
    if (breakdownMode === 'percentage') {
      const b = Math.round(newGross * (basicPercent / 100));
      const h = Math.round(newGross * (hraPercent / 100));
      const s = Math.max(0, newGross - b - h);
      setBasicSalary(b);
      setHra(h);
      setSpecialAllowance(s);
    } else {
      // Recompute percentages based on current manual amounts against new gross
      const bPct = Number(((basicSalary / newGross) * 100).toFixed(1));
      const hPct = Number(((hra / newGross) * 100).toFixed(1));
      const sPct = Number(((specialAllowance / newGross) * 100).toFixed(1));
      setBasicPercent(bPct);
      setHraPercent(hPct);
      setSpecialAllowancePercent(sPct);
    }
  };

  // Handle Monthly CTC input change (Package gross where Employer PF is cut from Gross alongside Employee PF)
  const handleMonthlyCtcChange = (val: number) => {
    const mCtc = Math.max(0, val);
    const aCtc = Math.round(mCtc * 12);
    setMonthlyCtc(mCtc);
    setAnnualCtc(aCtc);
    setGrossSalary(mCtc);
    updateWageBreakdownFromGross(mCtc);
  };

  // Handle Annual CTC input change
  const handleAnnualCtcChange = (val: number) => {
    const aCtc = Math.max(0, val);
    const mCtc = Math.round(aCtc / 12);
    setMonthlyCtc(mCtc);
    setAnnualCtc(aCtc);
    setGrossSalary(mCtc);
    updateWageBreakdownFromGross(mCtc);
  };

  // Handle Gross Salary change directly
  const handleGrossChange = (val: number) => {
    const gross = Math.max(0, val);
    setGrossSalary(gross);
    setMonthlyCtc(gross);
    setAnnualCtc(Math.round(gross * 12));
    updateWageBreakdownFromGross(gross);
  };

  // Manual Edit Handlers - "in manual it automatically count percentage"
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

  // Percentage Edit Handlers - typing percentage automatically computes amount!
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
    const s = Math.max(0, grossSalary - b - h);
    setBasicSalary(b);
    setHra(h);
    setSpecialAllowance(s);
  };

  // Auto-Balance into Special Allowance
  const autoBalanceIntoSpecialAllowance = () => {
    const rem = grossSalary - basicSalary - hra;
    const s = Math.max(0, rem);
    setSpecialAllowance(s);
    const sPct = grossSalary > 0 ? Number(((s / grossSalary) * 100).toFixed(1)) : 0;
    setSpecialAllowancePercent(sPct);
  };

  // Handle Employer PF update (allows ANY custom amount or percentage; cut from Gross Salary alongside Employee PF)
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

  const calculatedESIC = grossSalary <= 21000 ? Math.round(grossSalary * 0.0075) : 0;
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
  // Both Employee PF and Employer PF are cut from Gross Salary alongside other deductions
  const totalMonthlyDeductions =
    calculatedEmployeePF + calculatedEmployerPF + calculatedESIC + calculatedPT + calculatedDiwaliBonus + effectiveLoanEmi;
  const estimatedNetPay = Math.max(0, grossSalary - totalMonthlyDeductions);

  // Total employer company cost for this employee
  const totalEmployerContribution = calculatedEmployerPF + calculatedGratuity;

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

    setIsSaving(true);
    try {
      // 1. Update Compensation Structure with CTC, Employer PF, and Gratuity
      await updateEmployeeCompensation(emp.id, {
        ctc: annualCtc,
        monthlyCtc,
        grossSalary,
        basicSalary,
        hra,
        conveyance,
        specialAllowance,
        pfApplicable,
        pfType,
        pfValue,
        employerPfApplicable,
        employerPfType,
        employerPfValue,
        esicApplicable: grossSalary <= 21000,
        ptApplicable,
        ptAmount,
        gratuityApplicable,
        gratuityType,
        gratuityValue,
        diwaliBonusApplicable,
        diwaliBonusType,
        diwaliBonusValue,
        loanMonthlyEmi: activeLoan ? loanMonthlyEmi : undefined,
      });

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

      // 4. Update Working Site
      await updateEmployeeWorkingSite(emp.id, selectedSite, selectedSiteId);

      setModalState((prev) => ({ ...prev, editCompensation: null }));
    } catch (err: any) {
      showToast(err.message || 'Failed to save configuration');
    } finally {
      setIsSaving(false);
    }
  };

  const isOpen = Boolean(modalState.editCompensation);

  return (
    <MasterModal
      isOpen={isOpen}
      onClose={() => setModalState((prev) => ({ ...prev, editCompensation: null }))}
      width="xl"
      leadIcon={
        <div className="w-10 h-10 rounded-[8px] bg-[#EDECE4] dark:bg-[#1F2128] text-[#18191E] dark:text-[#F3F3F5] border border-[#E5E3DC] dark:border-[#282A33] flex items-center justify-center">
          <DollarSign className="w-5 h-5 text-[#24262E] dark:text-[#E2E4EC]" />
        </div>
      }
      title="Configure Compensation, Statutory & Loans"
      description={`Wage structure, Professional Tax, Employer PF, Gratuity, and Loan deductions for ${emp?.name || 'Staff Member'} (${emp?.employee_code || ''})`}
      footerLeft={
        <div className="flex items-baseline gap-2">
          <span className="text-xs text-[#6E7079] dark:text-[#9DA0AB]">Net In-Hand:</span>
          <span className="text-base font-bold text-[#18191E] dark:text-white font-mono">
            ₹{estimatedNetPay.toLocaleString('en-IN')}
          </span>
          <span className="text-[11px] text-[#8A8C94]">/ month</span>
        </div>
      }
      footerRight={
        <>
          <button
            type="button"
            onClick={() => setModalState((prev) => ({ ...prev, editCompensation: null }))}
            className="h-10 px-4 text-xs font-semibold rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] bg-[#FAF9F5] dark:bg-[#1C1D22] text-[#18191E] dark:text-zinc-200 hover:bg-[#ECEAE2] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={(e) => handleSave(e as any)}
            disabled={isSaving}
            className="h-10 px-5 rounded-[8px] bg-[#18191E] hover:bg-[#2A2B33] disabled:opacity-50 text-white text-xs font-semibold transition-colors shadow-xs cursor-pointer"
          >
            {isSaving ? 'Saving Changes...' : 'Save Compensation & Details'}
          </button>
        </>
      }
    >
      <form onSubmit={handleSave} className="space-y-5 text-xs">
        {/* 1. GROSS SALARY & WAGE BREAKDOWN (EMPLOYER PF CUT FROM GROSS SALARY) */}
        <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-50 via-emerald-50/20 to-slate-50 border border-slate-200/90 shadow-2xs space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                <DollarSign className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-extrabold text-primaryText text-xs flex items-center gap-1.5 flex-wrap">
                  <span>Gross Salary & Wage Breakdown</span>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-300">
                    Employer PF Cut from Gross
                  </span>
                </h4>
                <p className="text-[10px] text-secondaryText">
                  Employer-side PF and Employee PF are both cut directly from Gross Salary (e.g. ₹25,000 − PF − Employer PF − Other Deductions = Net Take-Home)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 self-start sm:self-auto">
              <div className="flex items-center gap-0.5 bg-white p-0.5 rounded-xl border border-slate-200 shadow-2xs text-[10px]">
                <button
                  type="button"
                  onClick={() => setCalculationBasis('gross')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                    calculationBasis === 'gross'
                      ? 'bg-[#111214] text-[#A3E635] shadow-xs'
                      : 'text-slate-600 hover:text-black'
                  }`}
                  title="Gross Salary is base, both Employee & Employer PF are cut from Gross"
                >
                  Gross Basis
                </button>
                <button
                  type="button"
                  onClick={() => setCalculationBasis('ctc')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                    calculationBasis === 'ctc'
                      ? 'bg-[#111214] text-[#A3E635] shadow-xs'
                      : 'text-slate-600 hover:text-black'
                  }`}
                  title="CTC Package basis"
                >
                  CTC Basis
                </button>
              </div>
            </div>
          </div>

          {/* DUAL INPUTS: ANNUAL CTC, MONTHLY CTC & GROSS SALARY */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {/* Monthly Gross Salary */}
            <div className={`p-2.5 rounded-xl border transition-all ${
              calculationBasis === 'gross' ? 'bg-white border-emerald-300 ring-1 ring-emerald-400/40 shadow-xs' : 'bg-white border-slate-200'
            }`}>
              <label className="flex items-center justify-between text-[10px] font-bold text-slate-600 mb-1">
                <span>Monthly Gross Salary (₹) <span className="text-rose-500">*</span></span>
                <span className="text-[9px] text-emerald-700 font-bold">Base Wage</span>
              </label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">₹</span>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={grossSalary || ''}
                  onChange={(e) => handleGrossChange(Number(e.target.value))}
                  placeholder="e.g. 25000"
                  className="w-full pl-6 pr-2 py-1.5 bg-transparent font-black text-sm text-primaryText outline-none"
                  required
                />
              </div>
            </div>

            {/* Monthly CTC */}
            <div className={`p-2.5 rounded-xl border transition-all ${
              calculationBasis === 'ctc' ? 'bg-white border-blue-300 ring-1 ring-blue-400/40 shadow-xs' : 'bg-slate-100/60 border-slate-200'
            }`}>
              <label className="flex items-center justify-between text-[10px] font-bold text-slate-600 mb-1">
                <span>Monthly CTC Package (₹)</span>
                <span className="text-[9px] text-slate-500 font-medium">Cost to Co.</span>
              </label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">₹</span>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={monthlyCtc || ''}
                  onChange={(e) => handleMonthlyCtcChange(Number(e.target.value))}
                  placeholder="e.g. 25000"
                  className="w-full pl-6 pr-2 py-1.5 bg-transparent font-black text-sm text-primaryText outline-none"
                />
              </div>
            </div>

            {/* Annual CTC */}
            <div className={`p-2.5 rounded-xl border transition-all ${
              calculationBasis === 'ctc' ? 'bg-white border-blue-300 ring-1 ring-blue-400/40 shadow-xs' : 'bg-slate-100/60 border-slate-200'
            }`}>
              <label className="flex items-center justify-between text-[10px] font-bold text-slate-600 mb-1">
                <span>Annual CTC Package</span>
                <span className="text-[9px] text-slate-500 font-medium">12 × PM</span>
              </label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">₹</span>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={annualCtc || ''}
                  onChange={(e) => handleAnnualCtcChange(Number(e.target.value))}
                  placeholder="e.g. 300000"
                  className="w-full pl-6 pr-2 py-1.5 bg-transparent font-black text-sm text-primaryText outline-none"
                />
              </div>
            </div>
          </div>

          {/* VISUAL FORMULA WATERFALL PILL */}
          <div className="p-2.5 rounded-xl bg-white border border-emerald-200/90 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 font-bold">
              <span className="text-slate-600 text-[11px]">Gross Salary:</span>
              <span className="font-extrabold text-primaryText">₹{grossSalary.toLocaleString('en-IN')}</span>
            </div>
            <span className="text-slate-400 font-black">−</span>
            <div className="flex items-center gap-1.5 font-bold">
              <span className="text-rose-600 text-[11px]">Employee PF:</span>
              <span className="font-extrabold text-rose-700">−₹{calculatedEmployeePF.toLocaleString('en-IN')}</span>
            </div>
            <span className="text-slate-400 font-black">−</span>
            <div className="flex items-center gap-1.5 font-bold">
              <span className="text-amber-600 text-[11px]">Employer PF Cut:</span>
              <span className="font-extrabold text-amber-700">−₹{calculatedEmployerPF.toLocaleString('en-IN')}</span>
            </div>
            <span className="text-slate-400 font-black">−</span>
            <div className="flex items-center gap-1.5 font-bold">
              <span className="text-purple-600 text-[11px]">PT / Other:</span>
              <span className="font-extrabold text-purple-700">−₹{(totalMonthlyDeductions - calculatedEmployeePF - calculatedEmployerPF).toLocaleString('en-IN')}</span>
            </div>
            <span className="text-slate-400 font-black">=</span>
            <div className="flex items-center gap-1.5 font-bold">
              <span className="text-emerald-700 text-[11px]">Net In-Hand Pay:</span>
              <span className="font-black text-emerald-800">₹{estimatedNetPay.toLocaleString('en-IN')}</span>
            </div>
          </div>

          {/* EARNINGS BREAKDOWN: BASIC, HRA, SPECIAL ALLOWANCE WITH MANUAL & PERCENTAGE CONTROLS */}
          <div className="space-y-3 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Calculator className="w-3.5 h-3.5 text-blue-600" />
                  <span>Wage Breakdown: Basic, HRA & Special Allowance</span>
                </span>
                <p className="text-[10px] text-slate-500">
                  {breakdownMode === 'manual'
                    ? 'Manual amount edit: automatically calculates percentage (%) of monthly gross as you type.'
                    : 'Percentage-wise allocation: automatically calculates rupee amount (₹) as you enter percentages.'}
                </p>
              </div>

              {/* Mode Toggle: Manual Edit vs Percentage Wise */}
              <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setBreakdownMode('manual')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    breakdownMode === 'manual'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Sliders className="w-3 h-3 text-blue-600" />
                  <span>Manual Edit (₹)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBreakdownMode('percentage')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    breakdownMode === 'percentage'
                      ? 'bg-white text-blue-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Percent className="w-3 h-3 text-emerald-600" />
                  <span>Percentage Wise (%)</span>
                </button>
              </div>
            </div>

            {/* Quick Presets (In percentage mode) */}
            {breakdownMode === 'percentage' && (
              <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                <span className="text-slate-500 font-bold flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-500" />
                  <span>Presets:</span>
                </span>
                <button
                  type="button"
                  onClick={() => applyPreset(50, 30, 20)}
                  className={`px-2 py-0.5 rounded-lg border font-semibold cursor-pointer transition-colors ${
                    basicPercent === 50 && hraPercent === 30 && specialAllowancePercent === 20
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  50% / 30% / 20% (Standard)
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset(60, 30, 10)}
                  className={`px-2 py-0.5 rounded-lg border font-semibold cursor-pointer transition-colors ${
                    basicPercent === 60 && hraPercent === 30 && specialAllowancePercent === 10
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  60% / 30% / 10% (Executive)
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset(50, 25, 25)}
                  className={`px-2 py-0.5 rounded-lg border font-semibold cursor-pointer transition-colors ${
                    basicPercent === 50 && hraPercent === 25 && specialAllowancePercent === 25
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  50% / 25% / 25% (Balanced)
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset(60, 40, 0)}
                  className={`px-2 py-0.5 rounded-lg border font-semibold cursor-pointer transition-colors ${
                    basicPercent === 60 && hraPercent === 40 && specialAllowancePercent === 0
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  60% / 40% / 0% (Classic)
                </button>
              </div>
            )}

            {/* 3-Card Responsive Grid: Basic Salary, HRA & Special Allowance */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* CARD 1: BASIC SALARY */}
              <div className="bg-white p-3 rounded-xl border border-slate-200/90 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-slate-800 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    <span>Basic Salary</span>
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono">
                    {basicPercent.toFixed(1)}%
                  </span>
                </div>

                {breakdownMode === 'manual' ? (
                  <div>
                    <label className="text-[9px] font-bold text-slate-500 block mb-0.5">Amount (₹ Manual Edit)</label>
                    <div className="relative">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">₹</span>
                      <input
                        type="number"
                        min="0"
                        step="500"
                        value={basicSalary || ''}
                        onChange={(e) => handleManualBasicChange(Number(e.target.value))}
                        placeholder="e.g. 25000"
                        className="w-full pl-6 pr-2 py-1.5 font-bold text-xs bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-emerald-600 focus:bg-white transition-all font-mono"
                      />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[9px] text-slate-500">
                      <span>Auto-calculated:</span>
                      <span className="font-bold text-emerald-700 font-mono">{basicPercent.toFixed(1)}% of Gross</span>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="text-[9px] font-bold text-slate-500 block mb-0.5">Percentage (% Edit)</label>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        value={basicPercent || ''}
                        onChange={(e) => handlePercentageBasicChange(Number(e.target.value))}
                        placeholder="e.g. 50"
                        className="w-full pl-2.5 pr-6 py-1.5 font-bold text-xs bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-emerald-600 focus:bg-white transition-all font-mono"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">%</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[9px] text-slate-500">
                      <span>Auto-computed:</span>
                      <span className="font-bold text-slate-900 font-mono">₹{basicSalary.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                )}
                <p className="text-[9px] text-slate-400">Statutory PF & ESIC wage base</p>
              </div>

              {/* CARD 2: HOUSE RENT ALLOWANCE (HRA) */}
              <div className="bg-white p-3 rounded-xl border border-slate-200/90 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-slate-800 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                    <span>HRA (House Rent)</span>
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-mono">
                    {hraPercent.toFixed(1)}%
                  </span>
                </div>

                {breakdownMode === 'manual' ? (
                  <div>
                    <label className="text-[9px] font-bold text-slate-500 block mb-0.5">Amount (₹ Manual Edit)</label>
                    <div className="relative">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">₹</span>
                      <input
                        type="number"
                        min="0"
                        step="500"
                        value={hra || ''}
                        onChange={(e) => handleManualHraChange(Number(e.target.value))}
                        placeholder="e.g. 15000"
                        className="w-full pl-6 pr-2 py-1.5 font-bold text-xs bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-blue-600 focus:bg-white transition-all font-mono"
                      />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[9px] text-slate-500">
                      <span>Auto-calculated:</span>
                      <span className="font-bold text-blue-700 font-mono">{hraPercent.toFixed(1)}% of Gross</span>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="text-[9px] font-bold text-slate-500 block mb-0.5">Percentage (% Edit)</label>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        value={hraPercent || ''}
                        onChange={(e) => handlePercentageHraChange(Number(e.target.value))}
                        placeholder="e.g. 30"
                        className="w-full pl-2.5 pr-6 py-1.5 font-bold text-xs bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-blue-600 focus:bg-white transition-all font-mono"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">%</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[9px] text-slate-500">
                      <span>Auto-computed:</span>
                      <span className="font-bold text-slate-900 font-mono">₹{hra.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                )}
                <p className="text-[9px] text-slate-400">Exempt house allowance component</p>
              </div>

              {/* CARD 3: SPECIAL ALLOWANCE */}
              <div className="bg-white p-3 rounded-xl border border-slate-200/90 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-slate-800 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-purple-500"></span>
                    <span>Special Allowance</span>
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200 font-mono">
                    {specialAllowancePercent.toFixed(1)}%
                  </span>
                </div>

                {breakdownMode === 'manual' ? (
                  <div>
                    <label className="text-[9px] font-bold text-slate-500 block mb-0.5">Amount (₹ Manual Edit)</label>
                    <div className="relative">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">₹</span>
                      <input
                        type="number"
                        min="0"
                        step="500"
                        value={specialAllowance || ''}
                        onChange={(e) => handleManualSpecialAllowanceChange(Number(e.target.value))}
                        placeholder="e.g. 10000"
                        className="w-full pl-6 pr-2 py-1.5 font-bold text-xs bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-purple-600 focus:bg-white transition-all font-mono"
                      />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[9px] text-slate-500">
                      <span>Auto-calculated:</span>
                      <span className="font-bold text-purple-700 font-mono">{specialAllowancePercent.toFixed(1)}% of Gross</span>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="text-[9px] font-bold text-slate-500 block mb-0.5">Percentage (% Edit)</label>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        value={specialAllowancePercent || ''}
                        onChange={(e) => handlePercentageSpecialAllowanceChange(Number(e.target.value))}
                        placeholder="e.g. 20"
                        className="w-full pl-2.5 pr-6 py-1.5 font-bold text-xs bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-purple-600 focus:bg-white transition-all font-mono"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">%</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[9px] text-slate-500">
                      <span>Auto-computed:</span>
                      <span className="font-bold text-slate-900 font-mono">₹{specialAllowance.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                )}
                <p className="text-[9px] text-slate-400">Flexible performance & residual allowance</p>
              </div>
            </div>

            {/* LIVE RECONCILIATION & BALANCE STATUS PILL */}
            {(() => {
              const totalSum = basicSalary + hra + specialAllowance;
              const diff = grossSalary - totalSum;
              const totalPct = Number((basicPercent + hraPercent + specialAllowancePercent).toFixed(1));
              const isBalanced = diff === 0;

              return (
                <div
                  className={`p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-[11px] transition-all ${
                    isBalanced
                      ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                      : 'bg-amber-50/90 border-amber-300 text-amber-900'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isBalanced ? 'bg-emerald-600' : 'bg-amber-500 animate-pulse'
                      }`}
                    ></span>
                    <span className="font-bold">
                      {isBalanced ? (
                        <span>
                          ✓ Balanced Allocation: 100% (Basic ₹{basicSalary.toLocaleString('en-IN')} + HRA ₹{hra.toLocaleString('en-IN')} + Spl Allowance ₹{specialAllowance.toLocaleString('en-IN')} = ₹{grossSalary.toLocaleString('en-IN')})
                        </span>
                      ) : (
                        <span>
                          Allocation: ₹{totalSum.toLocaleString('en-IN')} of ₹{grossSalary.toLocaleString('en-IN')} ({totalPct}%) • {diff > 0 ? `₹${diff.toLocaleString('en-IN')} remaining` : `Exceeds by ₹${Math.abs(diff).toLocaleString('en-IN')}`}
                        </span>
                      )}
                    </span>
                  </div>

                  {!isBalanced && (
                    <button
                      type="button"
                      onClick={autoBalanceIntoSpecialAllowance}
                      className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[10px] transition-colors shadow-2xs flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Auto-Balance into Special Allowance</span>
                    </button>
                  )}
                </div>
              );
            })()}
          </div>
        </div>

        {/* 2. STATUTORY EMPLOYEE DEDUCTIONS (PF, PROFESSIONAL TAX & DIWALI BONUS) */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold">
              <Receipt className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-extrabold text-primaryText text-xs">Statutory Employee Deductions</h4>
              <p className="text-[10px] text-secondaryText">Employee-side Provident Fund, State Professional Tax, and Bonus reserve</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
            {/* EMPLOYEE PROVIDENT FUND (PF) */}
            <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-extrabold text-primaryText text-[11px] flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Employee PF
                  </span>
                  <label className="flex items-center gap-1 cursor-pointer text-[10px] font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={pfApplicable}
                      onChange={(e) => setPfApplicable(e.target.checked)}
                      className="w-4 h-4 accent-[#18191E] border border-slate-300 dark:border-zinc-600 rounded cursor-pointer"
                    />
                    <span>Active</span>
                  </label>
                </div>

                {pfApplicable && (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                      <button
                        type="button"
                        onClick={() => {
                          setPfType('amount');
                          if (pfValue === 12) setPfValue(1800);
                        }}
                        className={`flex-1 py-1 rounded text-[10px] font-bold transition-all flex items-center justify-center gap-0.5 cursor-pointer ${
                          pfType === 'amount'
                            ? 'bg-[#111214] text-[#A3E635] shadow-xs'
                            : 'text-slate-600 hover:text-black'
                        }`}
                      >
                        <Coins className="w-2.5 h-2.5" />
                        <span>Any Amount (₹)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPfType('percentage');
                          setPfValue(12);
                        }}
                        className={`flex-1 py-1 rounded text-[10px] font-bold transition-all flex items-center justify-center gap-0.5 cursor-pointer ${
                          pfType === 'percentage'
                            ? 'bg-[#111214] text-[#A3E635] shadow-xs'
                            : 'text-slate-600 hover:text-black'
                        }`}
                      >
                        <Percent className="w-2.5 h-2.5" />
                        <span>% Rate</span>
                      </button>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-secondaryText mb-1">
                        {pfType === 'amount' ? 'Custom PF Amount (₹/mo)' : 'PF Rate (% of Basic)'}
                      </label>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">
                          {pfType === 'amount' ? '₹' : '%'}
                        </span>
                        <input
                          type="number"
                          step={pfType === 'percentage' ? '0.1' : '10'}
                          min="0"
                          value={pfValue}
                          onChange={(e) => setPfValue(Number(e.target.value))}
                          placeholder={pfType === 'amount' ? 'e.g. 1800 or any amount' : '12'}
                          className="w-full bg-slate-50 pl-6 pr-3 py-1.5 rounded-lg border border-slate-200 font-bold text-xs outline-none focus:border-[#111214]"
                        />
                      </div>
                    </div>

                    {/* Quick fill presets */}
                    {pfType === 'amount' ? (
                      <div className="flex flex-wrap items-center gap-1 pt-0.5">
                        <button
                          type="button"
                          onClick={() => setPfValue(3000)}
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold border transition-colors ${
                            pfValue === 3000 ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          ₹3,000 (Basic ≥25k)
                        </button>
                        <button
                          type="button"
                          onClick={() => setPfValue(1800)}
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold border transition-colors ${
                            pfValue === 1800 ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          ₹1,800
                        </button>
                        <button
                          type="button"
                          onClick={() => setPfValue(2500)}
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold border transition-colors ${
                            pfValue === 2500 ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          ₹2,500
                        </button>
                        <button
                          type="button"
                          onClick={() => setPfValue(0)}
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold border transition-colors ${
                            pfValue === 0 ? 'bg-rose-50 border-rose-300 text-rose-800' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          ₹0
                        </button>
                      </div>
                    ) : (
                      <p className="text-[10px] text-slate-500 pt-0.5">
                        Rule: Basic ≥ ₹25,000: fixed ₹3,000 | Basic &lt; ₹25,000: 12% of Basic
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px]">
                <span className="text-secondaryText font-medium">Monthly PF Cut:</span>
                <span className="font-extrabold text-primaryText">
                  {pfApplicable ? `₹${calculatedEmployeePF.toLocaleString('en-IN')}` : '₹0'}
                </span>
              </div>
            </div>

            {/* PROFESSIONAL TAX (PT) - DEFAULT 200 */}
            <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-extrabold text-primaryText text-[11px] flex items-center gap-1">
                    <Receipt className="w-3.5 h-3.5 text-blue-600" /> Professional Tax (PT)
                  </span>
                  <label className="flex items-center gap-1 cursor-pointer text-[10px] font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={ptApplicable}
                      onChange={(e) => setPtApplicable(e.target.checked)}
                      className="w-4 h-4 accent-[#18191E] border border-slate-300 dark:border-zinc-600 rounded cursor-pointer"
                    />
                    <span>Active</span>
                  </label>
                </div>

                {ptApplicable && (
                  <div className="space-y-1.5 pt-1">
                    <label className="block text-[10px] font-bold text-secondaryText">
                      Monthly PT Amount (Default ₹200)
                    </label>
                    <div className="relative">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold">₹</span>
                      <input
                        type="number"
                        min="0"
                        step="10"
                        value={ptAmount}
                        onChange={(e) => setPtAmount(Number(e.target.value))}
                        className="w-full bg-slate-50 pl-6 pr-3 py-1.5 rounded-lg border border-slate-200 font-bold text-xs outline-none focus:border-[#111214]"
                      />
                    </div>

                    {/* Quick Presets */}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setPtAmount(200)}
                        className={`flex-1 py-1 rounded text-[9px] font-bold border transition-colors ${
                          ptAmount === 200 ? 'bg-blue-50 border-blue-300 text-blue-800' : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      >
                        ₹200 (Std)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPtAmount(150)}
                        className={`flex-1 py-1 rounded text-[9px] font-bold border transition-colors ${
                          ptAmount === 150 ? 'bg-blue-50 border-blue-300 text-blue-800' : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      >
                        ₹150
                      </button>
                      <button
                        type="button"
                        onClick={() => setPtAmount(0)}
                        className={`flex-1 py-1 rounded text-[9px] font-bold border transition-colors ${
                          ptAmount === 0 ? 'bg-rose-50 border-rose-300 text-rose-800' : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      >
                        ₹0 Exempt
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px]">
                <span className="text-secondaryText font-medium">Monthly PT Cut:</span>
                <span className="font-extrabold text-blue-700">
                  {ptApplicable ? `₹${calculatedPT.toLocaleString('en-IN')}` : '₹0'}
                </span>
              </div>
            </div>

            {/* DIWALI BONUS RESERVE - USER CAN ENTER ANY AMOUNT OR PERCENTAGE */}
            <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-extrabold text-primaryText text-[11px] flex items-center gap-1">
                    <Gift className="w-3.5 h-3.5 text-amber-600" /> Diwali Bonus Fund
                  </span>
                  <label className="flex items-center gap-1 cursor-pointer text-[10px] font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={diwaliBonusApplicable}
                      onChange={(e) => setDiwaliBonusApplicable(e.target.checked)}
                      className="w-4 h-4 accent-[#18191E] border border-slate-300 dark:border-zinc-600 rounded cursor-pointer"
                    />
                    <span>Active</span>
                  </label>
                </div>

                {diwaliBonusApplicable && (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                      <button
                        type="button"
                        onClick={() => {
                          setDiwaliBonusType('amount');
                          if (diwaliBonusType !== 'amount') {
                            setDiwaliBonusValue(diwaliBonusValue > 100 ? diwaliBonusValue : 2000);
                          }
                        }}
                        className={`flex-1 py-1 rounded text-[10px] font-bold transition-all flex items-center justify-center gap-0.5 cursor-pointer ${
                          diwaliBonusType === 'amount'
                            ? 'bg-[#111214] text-[#A3E635] shadow-xs'
                            : 'text-slate-600 hover:text-black'
                        }`}
                      >
                        <Coins className="w-2.5 h-2.5" />
                        <span>Any Amount (₹)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDiwaliBonusType('percentage');
                          setDiwaliBonusValue(8.33);
                        }}
                        className={`flex-1 py-1 rounded text-[10px] font-bold transition-all flex items-center justify-center gap-0.5 cursor-pointer ${
                          diwaliBonusType === 'percentage'
                            ? 'bg-[#111214] text-[#A3E635] shadow-xs'
                            : 'text-slate-600 hover:text-black'
                        }`}
                      >
                        <Percent className="w-2.5 h-2.5" />
                        <span>8.33% Rate</span>
                      </button>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-secondaryText mb-1">
                        {diwaliBonusType === 'amount' ? 'Any Custom Bonus Amount (₹/mo)' : 'Bonus Rate (% of Basic)'}
                      </label>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">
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
                          placeholder={diwaliBonusType === 'amount' ? 'Enter any amount (e.g. 2000)' : '8.33'}
                          className="w-full bg-slate-50 pl-6 pr-3 py-1.5 rounded-lg border border-slate-200 font-bold text-xs outline-none focus:border-[#111214]"
                        />
                      </div>
                    </div>

                    {/* Quick fill presets */}
                    {diwaliBonusType === 'amount' ? (
                      <div className="flex flex-wrap items-center gap-1 pt-0.5">
                        <button
                          type="button"
                          onClick={() => setDiwaliBonusValue(2000)}
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold border transition-colors cursor-pointer ${
                            diwaliBonusValue === 2000 ? 'bg-amber-50 border-amber-300 text-amber-800' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          ₹2,000
                        </button>
                        <button
                          type="button"
                          onClick={() => setDiwaliBonusValue(2500)}
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold border transition-colors cursor-pointer ${
                            diwaliBonusValue === 2500 ? 'bg-amber-50 border-amber-300 text-amber-800' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          ₹2,500
                        </button>
                        <button
                          type="button"
                          onClick={() => setDiwaliBonusValue(3000)}
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold border transition-colors cursor-pointer ${
                            diwaliBonusValue === 3000 ? 'bg-amber-50 border-amber-300 text-amber-800' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          ₹3,000
                        </button>
                        <button
                          type="button"
                          onClick={() => setDiwaliBonusValue(1500)}
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold border transition-colors cursor-pointer ${
                            diwaliBonusValue === 1500 ? 'bg-amber-50 border-amber-300 text-amber-800' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          ₹1,500
                        </button>
                        <button
                          type="button"
                          onClick={() => setDiwaliBonusValue(0)}
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold border transition-colors cursor-pointer ${
                            diwaliBonusValue === 0 ? 'bg-rose-50 border-rose-300 text-rose-800' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          ₹0
                        </button>
                      </div>
                    ) : (
                      <p className="text-[10px] text-slate-500 pt-0.5">
                        Statutory 8.33% of Basic Salary (Equivalent to 1 month salary saved over 12 months)
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px]">
                <span className="text-secondaryText font-medium">Monthly Bonus Reserve:</span>
                <span className="font-extrabold text-amber-700">
                  {diwaliBonusApplicable ? `₹${calculatedDiwaliBonus.toLocaleString('en-IN')}` : '₹0'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 3. EMPLOYER-SIDE STATUTORY CONTRIBUTIONS (EMPLOYER PF & GRATUITY / GECHUVITY) */}
        <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                <Building className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-extrabold text-emerald-950 text-xs">Employer Side Statutory Contributions & Benefits</h4>
                <p className="text-[10px] text-emerald-800">Employer PF share (3.67% EPF + 8.33% EPS) and Gratuity liability</p>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300">
              Total Company Liability: ₹{totalEmployerContribution.toLocaleString('en-IN')}/mo
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            {/* EMPLOYER PF (Option for HR & Edit option in employee edit details - CUT FROM CTC) */}
            <div className="p-3.5 rounded-xl bg-white border border-emerald-200 space-y-2 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-extrabold text-primaryText text-xs flex items-center gap-1">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      <span>Employer Side PF</span>
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                      Cut from Gross Salary
                    </span>
                  </div>
                  <label className="flex items-center gap-1 cursor-pointer text-[10px] font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={employerPfApplicable}
                      onChange={(e) => handleEmployerPfChange(employerPfType, employerPfValue, e.target.checked)}
                      className="w-4 h-4 accent-[#18191E] border border-slate-300 dark:border-zinc-600 rounded cursor-pointer"
                    />
                    <span>Applicable</span>
                  </label>
                </div>

                {employerPfApplicable && (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                      <button
                        type="button"
                        onClick={() => {
                          const val = employerPfType === 'percentage' ? (basicSalary >= 25000 ? 3250 : Math.round(basicSalary * 0.13)) : employerPfValue;
                          handleEmployerPfChange('amount', val, true);
                        }}
                        className={`flex-1 py-1 rounded text-[10px] font-bold transition-all flex items-center justify-center gap-0.5 cursor-pointer ${
                          employerPfType === 'amount'
                            ? 'bg-[#111214] text-[#A3E635] shadow-xs'
                            : 'text-slate-600 hover:text-black'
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
                        className={`flex-1 py-1 rounded text-[10px] font-bold transition-all flex items-center justify-center gap-0.5 cursor-pointer ${
                          employerPfType === 'percentage'
                            ? 'bg-[#111214] text-[#A3E635] shadow-xs'
                            : 'text-slate-600 hover:text-black'
                        }`}
                      >
                        <Percent className="w-3 h-3" />
                        <span>Percentage (13%)</span>
                      </button>
                    </div>

                    <div>
                      <label className="flex items-center justify-between text-[10px] font-bold text-secondaryText mb-1">
                        <span>
                          {employerPfType === 'amount'
                            ? 'Enter Any Employer PF Amount (₹)'
                            : 'Employer PF Rate (% of Basic)'}
                        </span>
                        <span className="text-[9px] text-rose-600 font-semibold">
                          Deducted from Gross Salary
                        </span>
                      </label>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">
                          {employerPfType === 'amount' ? '₹' : '%'}
                        </span>
                        <input
                          type="number"
                          step={employerPfType === 'percentage' ? '0.1' : '10'}
                          min="0"
                          value={employerPfValue}
                          onChange={(e) => handleEmployerPfChange(employerPfType, Number(e.target.value), true)}
                          placeholder={employerPfType === 'amount' ? 'e.g. 3250 or any amount' : '13'}
                          className="w-full bg-slate-50 pl-6 pr-3 py-1.5 rounded-xl border border-slate-200 font-bold text-xs outline-none focus:border-[#111214]"
                        />
                      </div>
                    </div>

                    {/* Quick fill presets */}
                    {employerPfType === 'amount' ? (
                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleEmployerPfChange('amount', 3250, true)}
                          className={`px-2 py-0.5 rounded text-[9px] font-bold border transition-colors ${
                            employerPfValue === 3250 ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          ₹3,250 (Basic ≥25k)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEmployerPfChange('amount', 3000, true)}
                          className={`px-2 py-0.5 rounded text-[9px] font-bold border transition-colors ${
                            employerPfValue === 3000 ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          ₹3,000
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEmployerPfChange('amount', 2500, true)}
                          className={`px-2 py-0.5 rounded text-[9px] font-bold border transition-colors ${
                            employerPfValue === 2500 ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          ₹2,500
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEmployerPfChange('amount', 1800, true)}
                          className={`px-2 py-0.5 rounded text-[9px] font-bold border transition-colors ${
                            employerPfValue === 1800 ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          ₹1,800
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEmployerPfChange('amount', 0, true)}
                          className={`px-2 py-0.5 rounded text-[9px] font-bold border transition-colors ${
                            employerPfValue === 0 ? 'bg-rose-50 border-rose-300 text-rose-800' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          ₹0 Exempt
                        </button>
                      </div>
                    ) : (
                      <p className="text-[10px] text-emerald-800 pt-0.5">
                        Rule: Basic ≥ ₹25,000: fixed ₹3,250 | Basic &lt; ₹25,000: 13% of Basic
                      </p>
                    )}

                    {/* Statutory Split Preview: EPF 3.67% + EPS 8.33% */}
                    <div className="p-2 rounded-lg bg-emerald-50/70 border border-emerald-100 space-y-1 text-[10px]">
                      <div className="flex justify-between text-emerald-900 font-medium">
                        <span>• Account 01: EPF Share (3.67%):</span>
                        <span className="font-bold">₹{Math.round(calculatedEmployerPF * (3.67 / 12)).toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between text-emerald-900 font-medium">
                        <span>• Account 10: EPS Pension (8.33%):</span>
                        <span className="font-bold">₹{(calculatedEmployerPF - Math.round(calculatedEmployerPF * (3.67 / 12))).toLocaleString('en-IN')}</span>
                      </div>
                      <div className="pt-1 border-t border-emerald-200/60 text-[9px] text-emerald-800">
                        ✂️ Deducted from Gross: Gross ₹{grossSalary.toLocaleString('en-IN')} − ₹{calculatedEmployerPF.toLocaleString('en-IN')} ER PF − ₹{calculatedEmployeePF.toLocaleString('en-IN')} EE PF = Net Pay
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <span className="text-secondaryText font-medium">Employer PF Cut:</span>
                <span className="font-extrabold text-emerald-800">
                  {employerPfApplicable ? `₹${calculatedEmployerPF.toLocaleString('en-IN')}/mo (Cut from Gross)` : '₹0 (Exempt)'}
                </span>
              </div>
            </div>

            {/* GRATUITY / GECHUVITY (Edit option for HR based on Fixed or Percentage) */}
            <div className="p-3.5 rounded-xl bg-white border border-emerald-200 space-y-2 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-extrabold text-primaryText text-xs flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-purple-600" />
                    <span>Gratuity (Gechuvity)</span>
                  </span>
                  <label className="flex items-center gap-1 cursor-pointer text-[10px] font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={gratuityApplicable}
                      onChange={(e) => setGratuityApplicable(e.target.checked)}
                      className="w-4 h-4 accent-[#18191E] border border-slate-300 dark:border-zinc-600 rounded cursor-pointer"
                    />
                    <span>Applicable</span>
                  </label>
                </div>

                {gratuityApplicable && (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                      <button
                        type="button"
                        onClick={() => {
                          setGratuityType('percentage');
                          setGratuityValue(4.81);
                        }}
                        className={`flex-1 py-1 rounded text-[10px] font-bold transition-all flex items-center justify-center gap-0.5 cursor-pointer ${
                          gratuityType === 'percentage'
                            ? 'bg-[#111214] text-[#A3E635] shadow-xs'
                            : 'text-slate-600 hover:text-black'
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
                        className={`flex-1 py-1 rounded text-[10px] font-bold transition-all flex items-center justify-center gap-0.5 cursor-pointer ${
                          gratuityType === 'amount'
                            ? 'bg-[#111214] text-[#A3E635] shadow-xs'
                            : 'text-slate-600 hover:text-black'
                        }`}
                      >
                        <Coins className="w-3 h-3" />
                        <span>Fixed Amount (₹)</span>
                      </button>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-secondaryText mb-1">
                        {gratuityType === 'percentage'
                          ? 'Gratuity Rate (% of Basic, standard 15/26 days = 4.81%)'
                          : 'Fixed Monthly Gratuity Accrual (₹)'}
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          step={gratuityType === 'percentage' ? '0.01' : '50'}
                          min="0"
                          value={gratuityValue}
                          onChange={(e) => setGratuityValue(Number(e.target.value))}
                          className="w-full bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 font-bold text-xs outline-none focus:border-[#111214]"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">
                          {gratuityType === 'percentage' ? '%' : '₹'}
                        </span>
                      </div>
                    </div>

                    <div className="p-2 rounded-lg bg-purple-50/70 border border-purple-100 text-[10px] text-purple-900 leading-tight">
                      Statutory provision per Payment of Gratuity Act, 1972 (15 days wages for every completed year of continuous service).
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <span className="text-secondaryText font-medium">Monthly Gratuity Provision:</span>
                <span className="font-extrabold text-purple-800">
                  {gratuityApplicable ? `₹${calculatedGratuity.toLocaleString('en-IN')}` : '₹0 (None)'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 4. LOAN OPTION FOR EMPLOYEE (HR CAN ADD LOAN & EDIT MONTHLY DEDUCTION) */}
        <div className="p-4 rounded-2xl bg-purple-50/50 border border-purple-200/80 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center font-bold">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-extrabold text-purple-950 text-xs">Employee Loan & Monthly Salary Deduction</h4>
                <p className="text-[10px] text-purple-800">
                  Staff cannot apply directly; HR manages loans and can edit monthly EMI deduction
                </p>
              </div>
            </div>

            {!activeLoan && !isAddingLoan && (
              <button
                type="button"
                onClick={() => setIsAddingLoan(true)}
                className="px-2.5 py-1 rounded-lg bg-purple-700 hover:bg-purple-800 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Loan to Employee</span>
              </button>
            )}
          </div>

          {/* If Employee Has Active Loan: Edit Monthly Deduction */}
          {activeLoan ? (
            <div className="p-3.5 rounded-xl bg-white border border-purple-200 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-purple-100 text-purple-800 uppercase">
                    {activeLoan.loanType?.replace('_', ' ') || 'Personal Loan'}
                  </span>
                  <span className="text-slate-500 font-medium text-[11px]">
                    Progress: {activeLoan.paidMonths || 0} of {activeLoan.tenureMonths || 12} mos
                  </span>
                </div>
                <span className="text-[11px] font-mono font-bold text-rose-600">
                  Remaining Balance: ₹{Number(activeLoan.balanceAmount || 0).toLocaleString('en-IN')}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-purple-50/40 p-2.5 rounded-xl border border-purple-100 text-xs">
                <div>
                  <span className="text-[10px] font-bold text-slate-500 block">Sanctioned Principal</span>
                  <span className="font-black text-primaryText">₹{Number(activeLoan.amount || 0).toLocaleString('en-IN')}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-500 block">Total Recovered</span>
                  <span className="font-black text-emerald-700">₹{Number(activeLoan.totalPaid || 0).toLocaleString('en-IN')}</span>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-purple-900 mb-0.5">
                    Edit Monthly EMI Deduction (₹) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-2 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">₹</span>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={loanMonthlyEmi}
                      onChange={(e) => setLoanMonthlyEmi(Number(e.target.value))}
                      className="w-full bg-white pl-5 pr-2 py-1 rounded-lg border border-purple-300 font-bold text-xs text-purple-900 outline-none focus:ring-1 focus:ring-purple-500"
                      placeholder="e.g. 3000"
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : isAddingLoan ? (
            /* Inline Form to Add / Issue Loan to Employee */
            <div className="p-3.5 rounded-xl bg-white border border-purple-300 shadow-xs space-y-3 animate-in fade-in duration-150">
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs text-purple-950 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                  <span>Issue New Company Loan to {emp?.name || 'Staff Member'}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setIsAddingLoan(false)}
                  className="text-slate-400 hover:text-black font-bold text-xs"
                >
                  ✕
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold text-secondaryText mb-1">Loan Category</label>
                  <select
                    value={newLoanType}
                    onChange={(e) => setNewLoanType(e.target.value)}
                    className="w-full bg-slate-50 px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold outline-none"
                  >
                    <option value="personal">Personal Loan</option>
                    <option value="festival_advance">Festival Advance</option>
                    <option value="emergency">Emergency Assistance</option>
                    <option value="medical">Medical Relief</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-secondaryText mb-1">Principal Amount (₹)</label>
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
                    className="w-full bg-slate-50 px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-bold outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-secondaryText mb-1">Tenure (Months)</label>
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
                    className="w-full bg-slate-50 px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-bold outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-purple-900 mb-1">Monthly Deduction (₹)</label>
                  <input
                    type="number"
                    min="100"
                    step="50"
                    value={newLoanMonthlyEmi}
                    onChange={(e) => setNewLoanMonthlyEmi(Number(e.target.value))}
                    className="w-full bg-purple-50 px-2 py-1.5 rounded-lg border border-purple-300 text-xs font-bold text-purple-900 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-secondaryText mb-1">Reason / HR Notes</label>
                <input
                  type="text"
                  value={newLoanReason}
                  onChange={(e) => setNewLoanReason(e.target.value)}
                  placeholder="e.g. Approved medical advance / festive staff loan"
                  className="w-full bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsAddingLoan(false)}>
                  Cancel
                </Button>
                <span className="text-[10px] text-slate-500 self-center">
                  Will be activated upon saving compensation
                </span>
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-white border border-purple-100 text-center text-slate-500 text-xs">
              No active loan running for this employee. Click <strong className="text-purple-700">"Add Loan to Employee"</strong> above if HR wants to assign an advance.
            </div>
          )}
        </div>

        {/* 5. WORKING SITE: PLANT / OFFICE / ADD NEW SITE */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold">
                <Factory className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-extrabold text-primaryText text-xs">Employee Working Site</h4>
                <p className="text-[10px] text-secondaryText">Assign staff member to Plant, Office, or facility location</p>
              </div>
            </div>

            {!isAddingSite && (
              <button
                type="button"
                onClick={() => setIsAddingSite(true)}
                className="text-[11px] font-bold text-[#111214] hover:text-[#65A30D] flex items-center gap-1 cursor-pointer bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Working Site</span>
              </button>
            )}
          </div>

          {/* Active Site Selection Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'bg-[#111214] text-white border-[#111214] shadow-md ring-2 ring-[#A3E635]/40'
                      : 'bg-white text-primaryText border-slate-200/80 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    {site.name.toLowerCase().includes('plant') || site.name.toLowerCase().includes('factory') ? (
                      <Factory className={`w-4 h-4 ${isSelected ? 'text-[#A3E635]' : 'text-amber-600'}`} />
                    ) : site.name.toLowerCase().includes('warehouse') ? (
                      <Warehouse className={`w-4 h-4 ${isSelected ? 'text-[#A3E635]' : 'text-sky-600'}`} />
                    ) : (
                      <Building2 className={`w-4 h-4 ${isSelected ? 'text-[#A3E635]' : 'text-blue-600'}`} />
                    )}
                    {isSelected && <Check className="w-3.5 h-3.5 text-[#A3E635] stroke-[3]" />}
                  </div>
                  <div>
                    <p className={`font-black text-xs ${isSelected ? 'text-white' : 'text-primaryText'}`}>
                      {site.name}
                    </p>
                    <span className={`text-[9px] font-semibold uppercase ${isSelected ? 'text-slate-400' : 'text-slate-500'}`}>
                      {site.type || 'site'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Inline Site Creator */}
          {isAddingSite && (
            <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-2.5 animate-in fade-in duration-150">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-primaryText flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#65A30D]" />
                  <span>Create New Working Site</span>
                </span>
                <button
                  type="button"
                  onClick={() => setIsAddingSite(false)}
                  className="text-slate-400 hover:text-black font-bold text-xs"
                >
                  ✕
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="sm:col-span-2">
                  <input
                    type="text"
                    value={newSiteName}
                    onChange={(e) => setNewSiteName(e.target.value)}
                    placeholder="e.g. Sanand Plant Unit 2, Warehouse, Surat Hub"
                    className="w-full bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none focus:bg-white focus:border-[#111214]"
                  />
                </div>
                <div>
                  <select
                    value={newSiteType}
                    onChange={(e) => setNewSiteType(e.target.value as any)}
                    className="w-full bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold outline-none focus:bg-white focus:border-[#111214]"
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

        {/* 6. LIVE SUMMARY BANNER: CTC, EMPLOYER PF CUT, GROSS & TAKE-HOME PAY */}
        <div className="p-4 rounded-2xl bg-[#111214] text-white border border-slate-800 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#A3E635] flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-[#A3E635]" />
                Projected Monthly Net In-Hand Pay
              </span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-2xl sm:text-3xl font-black text-white">
                  ₹{estimatedNetPay.toLocaleString('en-IN')}
                </span>
                <span className="text-xs text-slate-400 font-medium">/ month</span>
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs">
              <div className="text-right">
                <span className="text-[10px] font-semibold text-slate-400 block uppercase tracking-wider">Annual CTC</span>
                <span className="text-sm font-black text-emerald-400">₹{annualCtc.toLocaleString('en-IN')}</span>
              </div>
              <div className="h-7 w-px bg-white/15" />
              <div className="text-right">
                <span className="text-[10px] font-semibold text-slate-400 block uppercase tracking-wider">Monthly CTC</span>
                <span className="text-sm font-black text-white">₹{monthlyCtc.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          {/* Waterfall Steps */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] pt-1">
            <div className="bg-emerald-500/10 rounded-xl p-2 border border-emerald-500/20">
              <span className="text-[9px] text-emerald-300 font-bold block uppercase">1. Gross Salary</span>
              <span className="font-extrabold text-emerald-300">₹{grossSalary.toLocaleString('en-IN')}</span>
            </div>
            <div className="bg-rose-500/10 rounded-xl p-2 border border-rose-500/20">
              <span className="text-[9px] text-rose-300 font-bold block uppercase">2. Less Employee PF</span>
              <span className="font-extrabold text-rose-400">-₹{calculatedEmployeePF.toLocaleString('en-IN')}</span>
            </div>
            <div className="bg-amber-500/10 rounded-xl p-2 border border-amber-500/20">
              <span className="text-[9px] text-amber-300 font-bold block uppercase">3. Less Employer PF Cut</span>
              <span className="font-extrabold text-amber-400">-₹{calculatedEmployerPF.toLocaleString('en-IN')}</span>
            </div>
            <div className="bg-purple-500/10 rounded-xl p-2 border border-purple-500/20">
              <span className="text-[9px] text-purple-300 font-bold block uppercase">4. Other (PT/Diwali/Loans)</span>
              <span className="font-extrabold text-purple-400">-₹{(totalMonthlyDeductions - calculatedEmployeePF - calculatedEmployerPF).toLocaleString('en-IN')}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between text-[10px] text-slate-400 pt-1 gap-2 border-t border-white/5">
            <span>
              All Deductions: Employee PF ₹{calculatedEmployeePF.toLocaleString('en-IN')} • Employer PF ₹{calculatedEmployerPF.toLocaleString('en-IN')} • PT ₹{calculatedPT} • Diwali ₹{calculatedDiwaliBonus} {activeLoan ? `• Loan EMI ₹${loanMonthlyEmi}` : ''} = Total Deductions: ₹{totalMonthlyDeductions.toLocaleString('en-IN')}
            </span>
            <span className="flex items-center gap-1.5 text-slate-300">
              <ShieldCheck className="w-3 h-3 text-[#A3E635]" />
              Employer PF Split: EPS ₹{calculatedEps} + EPF ₹{calculatedEmployerEpf} (Cut from Gross)
            </span>
          </div>
        </div>

      </form>
    </MasterModal>
  );
};
