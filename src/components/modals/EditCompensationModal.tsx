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
} from 'lucide-react';
import { useHRMS } from '../../context/HRMSContext';
import { loanService } from '../../services/api';
import { Modal } from '../common/Modal';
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

  // Gross and Wage breakdown
  const [grossSalary, setGrossSalary] = useState<number>(45000);
  const [basicSalary, setBasicSalary] = useState<number>(22500);
  const [hra, setHra] = useState<number>(9000);
  const [conveyance, setConveyance] = useState<number>(1600);
  const [specialAllowance, setSpecialAllowance] = useState<number>(11900);
  const [isCustomBreakdown, setIsCustomBreakdown] = useState<boolean>(false);

  // Employee PF settings
  const [pfApplicable, setPfApplicable] = useState<boolean>(true);
  const [pfType, setPfType] = useState<'percentage' | 'amount'>('percentage');
  const [pfValue, setPfValue] = useState<number>(12);

  // Employer PF settings
  const [employerPfApplicable, setEmployerPfApplicable] = useState<boolean>(true);
  const [employerPfType, setEmployerPfType] = useState<'percentage' | 'amount'>('percentage');
  const [employerPfValue, setEmployerPfValue] = useState<number>(12);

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
      setGrossSalary(gross);
      setBasicSalary(struct?.basicSalary || Math.round(gross * 0.5));
      setHra(struct?.hra || Math.round(gross * 0.2));
      setConveyance(struct?.conveyance || 1600);
      setSpecialAllowance(struct?.specialAllowance || Math.max(0, gross - (Math.round(gross * 0.5) + Math.round(gross * 0.2) + 1600)));

      // Employee PF
      setPfApplicable(struct?.pfApplicable ?? true);
      setPfType((struct?.pfType as any) || 'percentage');
      setPfValue(struct?.pfValue ?? 12);

      // Employer PF
      setEmployerPfApplicable(struct?.employerPfApplicable ?? true);
      setEmployerPfType((struct?.employerPfType as any) || 'percentage');
      setEmployerPfValue(struct?.employerPfValue ?? 12);

      // Professional Tax (Default 200)
      setPtApplicable(struct?.ptApplicable ?? (gross >= 12000));
      setPtAmount(struct?.ptAmount !== undefined ? Number(struct.ptAmount) : 200);

      // Gratuity
      setGratuityApplicable(struct?.gratuityApplicable ?? false);
      setGratuityType((struct?.gratuityType as any) || 'percentage');
      setGratuityValue(struct?.gratuityValue !== undefined ? Number(struct.gratuityValue) : 4.81);

      // Diwali Bonus
      setDiwaliBonusApplicable(struct?.diwaliBonusApplicable ?? true);
      setDiwaliBonusType((struct?.diwaliBonusType as any) || 'percentage');
      setDiwaliBonusValue(struct?.diwaliBonusValue ?? 8.33);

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

  // Handle Gross Salary change & standard Indian auto-split
  const handleGrossChange = (val: number) => {
    const gross = Math.max(0, val);
    setGrossSalary(gross);
    if (!isCustomBreakdown) {
      const basic = Math.round(gross * 0.5);
      const computedHra = Math.round(basic * 0.4);
      const conv = 1600;
      const special = Math.max(0, gross - (basic + computedHra + conv));
      setBasicSalary(basic);
      setHra(computedHra);
      setConveyance(conv);
      setSpecialAllowance(special);
    }
  };

  // Calculations
  const calculatedEmployeePF = pfApplicable
    ? pfType === 'amount'
      ? Math.round(pfValue)
      : Math.round(Math.min(basicSalary, 15000) * (pfValue / 100))
    : 0;

  const calculatedEmployerPF = employerPfApplicable
    ? employerPfType === 'amount'
      ? Math.round(employerPfValue)
      : Math.round(Math.min(basicSalary, 15000) * (employerPfValue / 100))
    : 0;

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
  const totalMonthlyDeductions =
    calculatedEmployeePF + calculatedESIC + calculatedPT + calculatedDiwaliBonus + effectiveLoanEmi;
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
      // 1. Update Compensation Structure with Gratuity, PT, and Employer PF
      await updateEmployeeCompensation(emp.id, {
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
    <Modal
      isOpen={isOpen}
      onClose={() => setModalState((prev) => ({ ...prev, editCompensation: null }))}
      title="Configure Compensation, Statutory & Loans"
      subtitle={`Configure wage structure, Professional Tax, Employer PF, Gratuity, and Loan deductions for ${emp?.name || 'Staff Member'} (${emp?.employee_code || ''})`}
      maxWidth="3xl"
    >
      <form onSubmit={handleSave} className="space-y-5 text-xs max-h-[78vh] overflow-y-auto pr-1">
        {/* 1. GROSS SALARY & BREAKDOWN SECTION */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-brandGreen-50 text-brandGreen-700 flex items-center justify-center font-bold">
                <DollarSign className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-extrabold text-primaryText text-xs">Gross Salary & Wage Breakdown</h4>
                <p className="text-[10px] text-secondaryText">Standard Indian wage formula (Basic 50%, HRA 40% of Basic, Allowances)</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsCustomBreakdown(!isCustomBreakdown)}
              className="text-[11px] font-bold text-slate-700 hover:text-black flex items-center gap-1 cursor-pointer bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs"
            >
              <Sliders className="w-3 h-3 text-[#65A30D]" />
              <span>{isCustomBreakdown ? 'Auto-Split Active' : 'Custom Override'}</span>
            </button>
          </div>

          <div>
            <label className="block font-bold text-primaryText mb-1">
              Monthly Gross Salary (₹) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-400">₹</span>
              <input
                type="number"
                min="0"
                step="500"
                value={grossSalary || ''}
                onChange={(e) => handleGrossChange(Number(e.target.value))}
                placeholder="e.g. 45000"
                className="w-full pl-8 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl font-bold text-sm text-primaryText outline-none focus:border-[#111214] transition-colors"
                required
              />
            </div>
          </div>

          {/* Breakdown items */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
            <div className="bg-white p-2.5 rounded-xl border border-slate-100">
              <span className="text-[10px] font-bold text-secondaryText block">Basic (50%)</span>
              {isCustomBreakdown ? (
                <input
                  type="number"
                  value={basicSalary}
                  onChange={(e) => setBasicSalary(Number(e.target.value))}
                  className="w-full font-bold text-xs border border-slate-200 rounded p-1 mt-0.5 outline-none"
                />
              ) : (
                <p className="font-extrabold text-primaryText text-xs mt-0.5">₹{basicSalary.toLocaleString('en-IN')}</p>
              )}
            </div>

            <div className="bg-white p-2.5 rounded-xl border border-slate-100">
              <span className="text-[10px] font-bold text-secondaryText block">HRA (40% Basic)</span>
              {isCustomBreakdown ? (
                <input
                  type="number"
                  value={hra}
                  onChange={(e) => setHra(Number(e.target.value))}
                  className="w-full font-bold text-xs border border-slate-200 rounded p-1 mt-0.5 outline-none"
                />
              ) : (
                <p className="font-extrabold text-primaryText text-xs mt-0.5">₹{hra.toLocaleString('en-IN')}</p>
              )}
            </div>

            <div className="bg-white p-2.5 rounded-xl border border-slate-100">
              <span className="text-[10px] font-bold text-secondaryText block">Conveyance</span>
              {isCustomBreakdown ? (
                <input
                  type="number"
                  value={conveyance}
                  onChange={(e) => setConveyance(Number(e.target.value))}
                  className="w-full font-bold text-xs border border-slate-200 rounded p-1 mt-0.5 outline-none"
                />
              ) : (
                <p className="font-extrabold text-primaryText text-xs mt-0.5">₹{conveyance.toLocaleString('en-IN')}</p>
              )}
            </div>

            <div className="bg-white p-2.5 rounded-xl border border-slate-100">
              <span className="text-[10px] font-bold text-secondaryText block">Special Allowance</span>
              {isCustomBreakdown ? (
                <input
                  type="number"
                  value={specialAllowance}
                  onChange={(e) => setSpecialAllowance(Number(e.target.value))}
                  className="w-full font-bold text-xs border border-slate-200 rounded p-1 mt-0.5 outline-none"
                />
              ) : (
                <p className="font-extrabold text-primaryText text-xs mt-0.5">₹{specialAllowance.toLocaleString('en-IN')}</p>
              )}
            </div>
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
                      className="w-3.5 h-3.5 accent-[#111214] rounded cursor-pointer"
                    />
                    <span>Active</span>
                  </label>
                </div>

                {pfApplicable && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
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
                      <button
                        type="button"
                        onClick={() => {
                          setPfType('amount');
                          setPfValue(1800);
                        }}
                        className={`flex-1 py-1 rounded text-[10px] font-bold transition-all flex items-center justify-center gap-0.5 cursor-pointer ${
                          pfType === 'amount'
                            ? 'bg-[#111214] text-[#A3E635] shadow-xs'
                            : 'text-slate-600 hover:text-black'
                        }`}
                      >
                        <Coins className="w-2.5 h-2.5" />
                        <span>Fixed ₹</span>
                      </button>
                    </div>

                    <div className="relative">
                      <input
                        type="number"
                        step={pfType === 'percentage' ? '0.1' : '50'}
                        min="0"
                        value={pfValue}
                        onChange={(e) => setPfValue(Number(e.target.value))}
                        className="w-full bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200 font-bold text-xs outline-none focus:border-[#111214]"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-[10px]">
                        {pfType === 'percentage' ? '%' : '₹'}
                      </span>
                    </div>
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
                      className="w-3.5 h-3.5 accent-[#111214] rounded cursor-pointer"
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

            {/* DIWALI BONUS RESERVE */}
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
                      className="w-3.5 h-3.5 accent-[#111214] rounded cursor-pointer"
                    />
                    <span>Active</span>
                  </label>
                </div>

                {diwaliBonusApplicable && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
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
                        <span>8.33%</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDiwaliBonusType('amount');
                          setDiwaliBonusValue(2499);
                        }}
                        className={`flex-1 py-1 rounded text-[10px] font-bold transition-all flex items-center justify-center gap-0.5 cursor-pointer ${
                          diwaliBonusType === 'amount'
                            ? 'bg-[#111214] text-[#A3E635] shadow-xs'
                            : 'text-slate-600 hover:text-black'
                        }`}
                      >
                        <Coins className="w-2.5 h-2.5" />
                        <span>Fixed ₹</span>
                      </button>
                    </div>

                    <div className="relative">
                      <input
                        type="number"
                        step={diwaliBonusType === 'percentage' ? '0.01' : '50'}
                        min="0"
                        value={diwaliBonusValue}
                        onChange={(e) => setDiwaliBonusValue(Number(e.target.value))}
                        className="w-full bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200 font-bold text-xs outline-none focus:border-[#111214]"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-[10px]">
                        {diwaliBonusType === 'percentage' ? '%' : '₹'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px]">
                <span className="text-secondaryText font-medium">Monthly Reserve:</span>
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
            {/* EMPLOYER PF (Option for HR & Edit option in employee edit details) */}
            <div className="p-3.5 rounded-xl bg-white border border-emerald-200 space-y-2 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-extrabold text-primaryText text-xs flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Employer Side PF</span>
                  </span>
                  <label className="flex items-center gap-1 cursor-pointer text-[10px] font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={employerPfApplicable}
                      onChange={(e) => setEmployerPfApplicable(e.target.checked)}
                      className="w-3.5 h-3.5 accent-[#111214] rounded cursor-pointer"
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
                          setEmployerPfType('percentage');
                          setEmployerPfValue(12);
                        }}
                        className={`flex-1 py-1 rounded text-[10px] font-bold transition-all flex items-center justify-center gap-0.5 cursor-pointer ${
                          employerPfType === 'percentage'
                            ? 'bg-[#111214] text-[#A3E635] shadow-xs'
                            : 'text-slate-600 hover:text-black'
                        }`}
                      >
                        <Percent className="w-3 h-3" />
                        <span>Percentage (12%)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEmployerPfType('amount');
                          setEmployerPfValue(1800);
                        }}
                        className={`flex-1 py-1 rounded text-[10px] font-bold transition-all flex items-center justify-center gap-0.5 cursor-pointer ${
                          employerPfType === 'amount'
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
                        {employerPfType === 'percentage'
                          ? 'Employer PF Rate (% of Basic up to ₹15k wage ceiling)'
                          : 'Fixed Monthly Employer PF Contribution (₹)'}
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          step={employerPfType === 'percentage' ? '0.1' : '50'}
                          min="0"
                          value={employerPfValue}
                          onChange={(e) => setEmployerPfValue(Number(e.target.value))}
                          className="w-full bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 font-bold text-xs outline-none focus:border-[#111214]"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">
                          {employerPfType === 'percentage' ? '%' : '₹'}
                        </span>
                      </div>
                    </div>

                    {/* Statutory Split Preview: EPF 3.67% + EPS 8.33% */}
                    <div className="p-2 rounded-lg bg-emerald-50/70 border border-emerald-100 space-y-1 text-[10px]">
                      <div className="flex justify-between text-emerald-900 font-medium">
                        <span>• EPF Share (3.67%):</span>
                        <span className="font-bold">₹{Math.round(calculatedEmployerPF * (3.67 / 12)).toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between text-emerald-900 font-medium">
                        <span>• EPS Pension (8.33%):</span>
                        <span className="font-bold">₹{Math.round(calculatedEmployerPF * (8.33 / 12)).toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <span className="text-secondaryText font-medium">Total Employer PF:</span>
                <span className="font-extrabold text-emerald-800">
                  {employerPfApplicable ? `₹${calculatedEmployerPF.toLocaleString('en-IN')}` : '₹0 (Exempt)'}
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
                      className="w-3.5 h-3.5 accent-[#111214] rounded cursor-pointer"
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

        {/* 6. LIVE SUMMARY BANNER: TAKE-HOME PAY & STATUTORY LIABILITY */}
        <div className="p-4 rounded-2xl bg-[#111214] text-white border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center sm:text-left">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#A3E635]">
              Projected Monthly Net In-Hand Pay
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-black text-white">
                ₹{estimatedNetPay.toLocaleString('en-IN')}
              </span>
              <span className="text-xs text-slate-400 font-medium">/ month</span>
            </div>
            <p className="text-[10px] text-slate-400">
              Gross: ₹{grossSalary.toLocaleString('en-IN')} • Deductions: ₹{totalMonthlyDeductions.toLocaleString('en-IN')} (PF: ₹{calculatedEmployeePF}, PT: ₹{calculatedPT}, Diwali: ₹{calculatedDiwaliBonus}{activeLoan ? `, Loan EMI: ₹${loanMonthlyEmi}` : ''})
            </p>
          </div>

          <div className="text-right space-y-1">
            <span className="text-[10px] font-bold text-slate-400 block">Employer Company Contribution</span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-white font-bold text-xs border border-white/15">
              <ShieldCheck className="w-3.5 h-3.5 text-[#A3E635]" />
              <span>PF: ₹{calculatedEmployerPF} • Gratuity: ₹{calculatedGratuity}</span>
            </span>
          </div>
        </div>

        {/* 7. FOOTER BUTTONS */}
        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setModalState((prev) => ({ ...prev, editCompensation: null }))}
          >
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={isSaving}>
            {isSaving ? 'Saving Changes...' : 'Save Compensation & Details'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
