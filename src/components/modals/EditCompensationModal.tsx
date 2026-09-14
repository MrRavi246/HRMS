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
  Calculator,
  Sliders,
  Warehouse,
  CheckCircle2,
} from 'lucide-react';
import { useHRMS } from '../../context/HRMSContext';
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

  const [grossSalary, setGrossSalary] = useState<number>(45000);
  const [basicSalary, setBasicSalary] = useState<number>(22500);
  const [hra, setHra] = useState<number>(9000);
  const [conveyance, setConveyance] = useState<number>(1600);
  const [specialAllowance, setSpecialAllowance] = useState<number>(11900);
  const [isCustomBreakdown, setIsCustomBreakdown] = useState<boolean>(false);

  // PF settings
  const [pfApplicable, setPfApplicable] = useState<boolean>(true);
  const [pfType, setPfType] = useState<'percentage' | 'amount'>('percentage');
  const [pfValue, setPfValue] = useState<number>(12);

  // Diwali Bonus settings
  const [diwaliBonusApplicable, setDiwaliBonusApplicable] = useState<boolean>(true);
  const [diwaliBonusType, setDiwaliBonusType] = useState<'percentage' | 'amount'>('percentage');
  const [diwaliBonusValue, setDiwaliBonusValue] = useState<number>(8.33);

  // Working site settings
  const [selectedSite, setSelectedSite] = useState<string>('Office');
  const [selectedSiteId, setSelectedSiteId] = useState<string | undefined>(undefined);

  // New site inline creator
  const [isAddingSite, setIsAddingSite] = useState<boolean>(false);
  const [newSiteName, setNewSiteName] = useState<string>('');
  const [newSiteType, setNewSiteType] = useState<'plant' | 'office' | 'warehouse' | 'other'>('plant');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Initialize values from employee structure when opened
  useEffect(() => {
    if (emp) {
      const struct = emp.salaryStructure;
      const gross = struct?.grossSalary || 45000;
      setGrossSalary(gross);
      setBasicSalary(struct?.basicSalary || Math.round(gross * 0.5));
      setHra(struct?.hra || Math.round(gross * 0.2));
      setConveyance(struct?.conveyance || 1600);
      setSpecialAllowance(struct?.specialAllowance || Math.max(0, gross - (Math.round(gross * 0.5) + Math.round(gross * 0.2) + 1600)));
      
      setPfApplicable(struct?.pfApplicable ?? true);
      setPfType((struct?.pfType as any) || 'percentage');
      setPfValue(struct?.pfValue ?? 12);

      setDiwaliBonusApplicable(struct?.diwaliBonusApplicable ?? true);
      setDiwaliBonusType((struct?.diwaliBonusType as any) || 'percentage');
      setDiwaliBonusValue(struct?.diwaliBonusValue ?? 8.33);

      setSelectedSite(emp.workingSite || 'Office');
      setSelectedSiteId(emp.workingSiteId);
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
  const calculatedPF = pfApplicable
    ? pfType === 'amount'
      ? Math.round(pfValue)
      : Math.round(Math.min(basicSalary, 15000) * (pfValue / 100))
    : 0;

  const calculatedESIC = grossSalary <= 21000 ? Math.round(grossSalary * 0.0075) : 0;
  const calculatedPT = grossSalary >= 12000 ? 200 : 0;

  const calculatedDiwaliBonus = diwaliBonusApplicable
    ? diwaliBonusType === 'amount'
      ? Math.round(diwaliBonusValue)
      : Math.round(basicSalary * (diwaliBonusValue / 100))
    : 0;

  const totalMonthlyDeductions = calculatedPF + calculatedESIC + calculatedPT + calculatedDiwaliBonus;
  const estimatedNetPay = Math.max(0, grossSalary - totalMonthlyDeductions);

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
      // 1. Update Compensation Structure
      await updateEmployeeCompensation(emp.id, {
        grossSalary,
        basicSalary,
        hra,
        conveyance,
        specialAllowance,
        pfApplicable,
        pfType,
        pfValue,
        esicApplicable: grossSalary <= 21000,
        ptApplicable: grossSalary >= 12000,
        diwaliBonusApplicable,
        diwaliBonusType,
        diwaliBonusValue,
      });

      // 2. Update Working Site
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
      title="Configure Salary, PF, Bonus & Working Site"
      subtitle={`Configure compensation structure and workplace assignment for ${emp?.name || 'Staff Member'} (${emp?.employee_code || ''})`}
      maxWidth="2xl"
    >
      <form onSubmit={handleSave} className="space-y-6 text-xs">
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
                <p className="font-extrabold text-primaryText text-xs mt-0.5">₹{basicSalary.toLocaleString()}</p>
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
                <p className="font-extrabold text-primaryText text-xs mt-0.5">₹{hra.toLocaleString()}</p>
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
                <p className="font-extrabold text-primaryText text-xs mt-0.5">₹{conveyance.toLocaleString()}</p>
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
                <p className="font-extrabold text-primaryText text-xs mt-0.5">₹{specialAllowance.toLocaleString()}</p>
              )}
            </div>
          </div>
        </div>

        {/* 2. STATUTORY PF & DIWALI BONUS DEDUCTIONS (Side-by-Side) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* PROVIDENT FUND (PF) */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3 flex flex-col justify-between">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-extrabold text-primaryText text-xs">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Provident Fund (PF)</span>
                </div>
                <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={pfApplicable}
                    onChange={(e) => setPfApplicable(e.target.checked)}
                    className="w-3.5 h-3.5 accent-[#111214] rounded cursor-pointer"
                  />
                  <span>Applicable</span>
                </label>
              </div>

              {pfApplicable && (
                <div className="space-y-2 pt-1">
                  {/* Mode switch: Percentage vs Fixed Amount */}
                  <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200">
                    <button
                      type="button"
                      onClick={() => {
                        setPfType('percentage');
                        setPfValue(12);
                      }}
                      className={`flex-1 py-1.5 rounded-lg font-bold text-[11px] transition-all flex items-center justify-center gap-1 cursor-pointer ${
                        pfType === 'percentage'
                          ? 'bg-[#111214] text-[#A3E635] shadow-xs'
                          : 'text-slate-600 hover:text-black'
                      }`}
                    >
                      <Percent className="w-3 h-3" />
                      <span>Percentage (%)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPfType('amount');
                        setPfValue(1800);
                      }}
                      className={`flex-1 py-1.5 rounded-lg font-bold text-[11px] transition-all flex items-center justify-center gap-1 cursor-pointer ${
                        pfType === 'amount'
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
                      {pfType === 'percentage' ? 'PF Rate (% of Basic Salary)' : 'Fixed Monthly PF Deduction (₹)'}
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        step={pfType === 'percentage' ? '0.1' : '50'}
                        min="0"
                        value={pfValue}
                        onChange={(e) => setPfValue(Number(e.target.value))}
                        className="w-full bg-white px-3 py-2 rounded-xl border border-slate-200 font-bold text-xs outline-none focus:border-[#111214]"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">
                        {pfType === 'percentage' ? '%' : '₹'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="p-2.5 rounded-xl bg-white border border-slate-100 flex items-center justify-between text-[11px]">
              <span className="text-secondaryText font-medium">Monthly PF Deduction:</span>
              <span className="font-extrabold text-primaryText">
                {pfApplicable ? `₹${calculatedPF.toLocaleString()}` : 'Exempted (₹0)'}
              </span>
            </div>
          </div>

          {/* DIWALI BONUS SAVINGS FUND */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3 flex flex-col justify-between">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-extrabold text-primaryText text-xs">
                  <Gift className="w-4 h-4 text-amber-600" />
                  <span>Diwali Bonus Reserve</span>
                </div>
                <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={diwaliBonusApplicable}
                    onChange={(e) => setDiwaliBonusApplicable(e.target.checked)}
                    className="w-3.5 h-3.5 accent-[#111214] rounded cursor-pointer"
                  />
                  <span>Monthly Fund</span>
                </label>
              </div>

              {diwaliBonusApplicable && (
                <div className="space-y-2 pt-1">
                  {/* Mode switch: Percentage vs Fixed Amount */}
                  <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200">
                    <button
                      type="button"
                      onClick={() => {
                        setDiwaliBonusType('percentage');
                        setDiwaliBonusValue(8.33);
                      }}
                      className={`flex-1 py-1.5 rounded-lg font-bold text-[11px] transition-all flex items-center justify-center gap-1 cursor-pointer ${
                        diwaliBonusType === 'percentage'
                          ? 'bg-[#111214] text-[#A3E635] shadow-xs'
                          : 'text-slate-600 hover:text-black'
                      }`}
                    >
                      <Percent className="w-3 h-3" />
                      <span>Percentage (%)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDiwaliBonusType('amount');
                        setDiwaliBonusValue(2499);
                      }}
                      className={`flex-1 py-1.5 rounded-lg font-bold text-[11px] transition-all flex items-center justify-center gap-1 cursor-pointer ${
                        diwaliBonusType === 'amount'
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
                      {diwaliBonusType === 'percentage'
                        ? 'Bonus Rate (% of Basic Salary, Std 8.33%)'
                        : 'Fixed Monthly Reserve Deduction (₹)'}
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        step={diwaliBonusType === 'percentage' ? '0.01' : '50'}
                        min="0"
                        value={diwaliBonusValue}
                        onChange={(e) => setDiwaliBonusValue(Number(e.target.value))}
                        className="w-full bg-white px-3 py-2 rounded-xl border border-slate-200 font-bold text-xs outline-none focus:border-[#111214]"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">
                        {diwaliBonusType === 'percentage' ? '%' : '₹'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="p-2.5 rounded-xl bg-white border border-slate-100 flex items-center justify-between text-[11px]">
              <span className="text-secondaryText font-medium">Monthly Bonus Reserve:</span>
              <span className="font-extrabold text-amber-700">
                {diwaliBonusApplicable ? `₹${calculatedDiwaliBonus.toLocaleString()}` : 'None (₹0)'}
              </span>
            </div>
          </div>
        </div>

        {/* 3. WORKING SITE: PLANT / OFFICE / ADD NEW SITE */}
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
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsAddingSite(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={handleCreateSite}
                >
                  Save & Select Site
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* 4. LIVE TAKE-HOME CALCULATION SUMMARY */}
        <div className="p-4 rounded-2xl bg-[#111214] text-white border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center sm:text-left">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#A3E635]">
              Projected Take-Home Pay
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-black text-white">
                ₹{estimatedNetPay.toLocaleString()}
              </span>
              <span className="text-xs text-slate-400 font-medium">/ month</span>
            </div>
            <p className="text-[10px] text-slate-400">
              Gross: ₹{grossSalary.toLocaleString()} • Total Deductions: ₹{totalMonthlyDeductions.toLocaleString()} (PF: ₹{calculatedPF.toLocaleString()}, Diwali: ₹{calculatedDiwaliBonus.toLocaleString()})
            </p>
          </div>

          <div className="text-right">
            <span className="text-[10px] font-bold text-slate-400 block">Assigned Facility</span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-white font-bold text-xs border border-white/15">
              <Factory className="w-3 h-3 text-[#A3E635]" />
              <span>{selectedSite}</span>
            </span>
          </div>
        </div>

        {/* 5. FOOTER BUTTONS */}
        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setModalState((prev) => ({ ...prev, editCompensation: null }))}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={isSaving}
          >
            {isSaving ? 'Saving Changes...' : 'Save Compensation & Site'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
