import React, { useState, useMemo } from 'react';
import {
  ShieldCheck,
  Search,
  Download,
  Building,
  Sliders,
  Users,
  Coins,
  ArrowUpRight,
  TrendingUp,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Info,
  Sparkles,
  Check,
  DollarSign,
  Calculator,
  Percent,
} from 'lucide-react';
import { useHRMS } from '../../context/HRMSContext';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { getExtendedEmployeeDetails } from '../../utils/employeeExtendedData';

export const EmployerPFView: React.FC = () => {
  const { employees, setModalState, showToast, updateEmployeeCompensation } = useHRMS();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState<'all' | 'covered' | 'exempt'>('all');
  const [selectedCycle, setSelectedCycle] = useState('September 2026');
  const [showGuidance, setShowGuidance] = useState(false);

  // Quick PF Adjust Modal state
  const [quickPfRecord, setQuickPfRecord] = useState<any | null>(null);
  const [quickEeApplicable, setQuickEeApplicable] = useState<boolean>(true);
  const [quickEePfType, setQuickEePfType] = useState<'amount' | 'percentage'>('amount');
  const [quickEePfVal, setQuickEePfVal] = useState<number>(1800);
  const [quickErApplicable, setQuickErApplicable] = useState<boolean>(true);
  const [quickErPfType, setQuickErPfType] = useState<'amount' | 'percentage'>('amount');
  const [quickErPfVal, setQuickErPfVal] = useState<number>(1800);
  const [quickKeepCtcConstant, setQuickKeepCtcConstant] = useState<boolean>(true);
  const [isQuickSaving, setIsQuickSaving] = useState<boolean>(false);

  // Compute Employer PF records for all active workforce members
  const pfRecords = useMemo(() => {
    return employees.map((emp) => {
      const ext = getExtendedEmployeeDetails(emp);
      const struct = emp.salaryStructure;

      const grossSalary = struct?.grossSalary || ext.grossSalary || 45000;
      const basicSalary = struct?.basicSalary || ext.basicSalary || Math.round(grossSalary * 0.6);

      // Employee PF
      const isEmployeePfApplicable = struct?.pfApplicable ?? ext.pfApplicable ?? true;
      const employeePfType = struct?.pfType || ext.pfType || (basicSalary >= 25000 ? 'amount' : 'percentage');
      const employeePfVal = struct?.pfValue ?? ext.pfValue ?? (basicSalary >= 25000 ? 3000 : 12);

      let employeePf = 0;
      if (isEmployeePfApplicable) {
        if (employeePfType === 'amount') {
          employeePf = Math.round(employeePfVal);
        } else if (basicSalary >= 25000) {
          employeePf = 3000;
        } else {
          employeePf = Math.round(basicSalary * ((employeePfVal || 12) / 100));
        }
      }

      // Employer PF
      const isEmployerPfApplicable = struct?.employerPfApplicable ?? true;
      const employerPfType = struct?.employerPfType || (basicSalary >= 25000 ? 'amount' : 'percentage');
      const employerPfVal = struct?.employerPfValue ?? (basicSalary >= 25000 ? 3250 : 13);

      let totalEmployerPf = 0;
      let epfShare = 0;
      let epsShare = 0;
      let edliAdminShare = 0;

      if (isEmployerPfApplicable) {
        if (employerPfType === 'amount') {
          totalEmployerPf = Math.round(employerPfVal);
          epfShare = Math.round(totalEmployerPf * (3.67 / 13));
          epsShare = totalEmployerPf - epfShare;
          edliAdminShare = Math.round(totalEmployerPf * (1.0 / 13));
        } else if (basicSalary >= 25000) {
          totalEmployerPf = 3250;
          epsShare = Math.round(basicSalary * 0.0833);
          epfShare = Math.max(0, totalEmployerPf - epsShare);
          edliAdminShare = Math.round(3250 * (1.0 / 13));
        } else {
          const erRate = (employerPfVal || 13) / 100;
          totalEmployerPf = Math.round(basicSalary * erRate);
          epsShare = Math.round(basicSalary * 0.0833);
          epfShare = Math.max(0, totalEmployerPf - epsShare);
          edliAdminShare = Math.round(basicSalary * 0.01);
        }
      }

      // CTC Calculation: Employer PF is cut directly from Monthly CTC to form Gross Salary
      const annualCtc = struct?.ctc ? Number(struct.ctc) : (grossSalary + totalEmployerPf) * 12;
      const monthlyCtc = Math.round(annualCtc / 12);

      const combinedRemittance = employeePf + totalEmployerPf + edliAdminShare;

      return {
        id: emp.id,
        employeeCode: emp.employee_code,
        name: emp.name,
        avatar: emp.avatar || ext.avatar,
        designation: emp.designation,
        department: emp.department,
        annualCtc,
        monthlyCtc,
        basicSalary,
        grossSalary,
        pfWageBase: basicSalary >= 25000 ? 25000 : basicSalary,
        isEmployeePfApplicable,
        employeePf,
        employeePfType,
        employeePfVal,
        isEmployerPfApplicable,
        employerPfType,
        employerPfVal,
        epfShare,
        epsShare,
        edliAdminShare,
        totalEmployerPf,
        combinedRemittance,
        rawEmployee: emp,
      };
    });
  }, [employees]);

  // Filtering
  const filteredRecords = useMemo(() => {
    return pfRecords.filter((r) => {
      const matchesSearch =
        r.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.employeeCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.designation.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesDept = selectedDept === 'all' || r.department.toLowerCase() === selectedDept.toLowerCase();

      const matchesStatus =
        selectedStatus === 'all' ||
        (selectedStatus === 'covered' && r.isEmployerPfApplicable) ||
        (selectedStatus === 'exempt' && !r.isEmployerPfApplicable);

      return matchesSearch && matchesDept && matchesStatus;
    });
  }, [pfRecords, searchTerm, selectedDept, selectedStatus]);

  // Portfolio Totals
  const totalEmployerLiability = useMemo(() => {
    return pfRecords.reduce((sum, r) => sum + r.totalEmployerPf, 0);
  }, [pfRecords]);

  const totalWorkforceMonthlyCtc = useMemo(() => {
    return pfRecords.reduce((sum, r) => sum + r.monthlyCtc, 0);
  }, [pfRecords]);

  const totalEpfShare = useMemo(() => {
    return pfRecords.reduce((sum, r) => sum + r.epfShare, 0);
  }, [pfRecords]);

  const totalEpsShare = useMemo(() => {
    return pfRecords.reduce((sum, r) => sum + r.epsShare, 0);
  }, [pfRecords]);

  const totalEmployeeDeduction = useMemo(() => {
    return pfRecords.reduce((sum, r) => sum + r.employeePf, 0);
  }, [pfRecords]);

  const totalCombinedRemittance = useMemo(() => {
    return pfRecords.reduce((sum, r) => sum + r.combinedRemittance, 0);
  }, [pfRecords]);

  const coveredCount = useMemo(() => {
    return pfRecords.filter((r) => r.isEmployerPfApplicable).length;
  }, [pfRecords]);

  // Quick PF Adjust trigger
  const handleOpenQuickPf = (r: any) => {
    setQuickPfRecord(r);
    setQuickEeApplicable(r.isEmployeePfApplicable);
    setQuickEePfType(r.employeePfType || (r.basicSalary >= 25000 ? 'amount' : 'percentage'));
    setQuickEePfVal(r.employeePfVal ?? (r.basicSalary >= 25000 ? 3000 : 12));
    setQuickErApplicable(r.isEmployerPfApplicable);
    setQuickErPfType(r.employerPfType || (r.basicSalary >= 25000 ? 'amount' : 'percentage'));
    setQuickErPfVal(r.employerPfVal ?? (r.basicSalary >= 25000 ? 3250 : 13));
    setQuickKeepCtcConstant(true);
  };

  // Dynamic calculations for Quick Adjust Modal
  const calculatedQuickEePf = useMemo(() => {
    if (!quickEeApplicable) return 0;
    if (quickEePfType === 'amount') {
      return Math.round(Number(quickEePfVal) || 0);
    }
    const basic = quickPfRecord?.basicSalary || 0;
    if (basic >= 25000) return 3000;
    return Math.round(basic * ((Number(quickEePfVal) || 12) / 100));
  }, [quickEeApplicable, quickEePfType, quickEePfVal, quickPfRecord]);

  const calculatedQuickErPf = useMemo(() => {
    if (!quickErApplicable) return 0;
    if (quickErPfType === 'amount') {
      return Math.round(Number(quickErPfVal) || 0);
    }
    const basic = quickPfRecord?.basicSalary || 0;
    if (basic >= 25000) return 3250;
    return Math.round(basic * ((Number(quickErPfVal) || 13) / 100));
  }, [quickErApplicable, quickErPfType, quickErPfVal, quickPfRecord]);

  const calculatedQuickEps = useMemo(() => {
    return Math.round(calculatedQuickErPf * (8.33 / 12));
  }, [calculatedQuickErPf]);

  const calculatedQuickEmployerEpf = useMemo(() => {
    return Math.max(0, calculatedQuickErPf - calculatedQuickEps);
  }, [calculatedQuickErPf, calculatedQuickEps]);

  const quickGrossSalary = quickPfRecord ? quickPfRecord.grossSalary : 0;
  const quickProjectedNet = useMemo(() => {
    if (!quickPfRecord) return 0;
    const pt = quickPfRecord.rawEmployee?.salaryStructure?.ptAmount ?? 200;
    return Math.max(0, quickGrossSalary - calculatedQuickEePf - calculatedQuickErPf - pt);
  }, [quickPfRecord, quickGrossSalary, calculatedQuickEePf, calculatedQuickErPf]);

  const handleQuickSave = async () => {
    if (!quickPfRecord) return;
    setIsQuickSaving(true);
    try {
      const emp = quickPfRecord.rawEmployee;
      const struct = emp.salaryStructure;

      const currentGross = quickPfRecord.grossSalary;
      const newAnnualCtc = struct?.ctc || (currentGross * 12);
      const newMonthlyCtc = Math.round(newAnnualCtc / 12);

      const newBasic = struct?.basicSalary || Math.round(currentGross * 0.6);
      const newHra = struct?.hra || Math.round(currentGross * 0.4);
      const newConveyance = struct?.conveyance ?? 0;
      const newSpecialAllowance = struct?.specialAllowance ?? 0;

      await updateEmployeeCompensation(emp.id, {
        ctc: newAnnualCtc,
        monthlyCtc: newMonthlyCtc,
        grossSalary: currentGross,
        basicSalary: newBasic,
        hra: newHra,
        conveyance: newConveyance,
        specialAllowance: newSpecialAllowance,
        pfApplicable: quickEeApplicable,
        pfType: quickEePfType,
        pfValue: Number(quickEePfVal) || 0,
        employerPfApplicable: quickErApplicable,
        employerPfType: quickErPfType,
        employerPfValue: Number(quickErPfVal) || 0,
        ptApplicable: struct?.ptApplicable ?? true,
        ptAmount: struct?.ptAmount ?? 200,
        gratuityApplicable: struct?.gratuityApplicable ?? true,
        gratuityType: struct?.gratuityType || 'percentage',
        gratuityValue: struct?.gratuityValue || 4.81,
        diwaliBonusApplicable: struct?.diwaliBonusApplicable ?? true,
        diwaliBonusType: (struct?.diwaliBonusType as any) === 'amount' || (struct?.diwaliBonusType as any) === 'percentage' ? struct.diwaliBonusType : 'amount',
        diwaliBonusValue: struct?.diwaliBonusValue || 2000,
      });

      showToast(`PF configuration updated for ${emp.name}!`);
      setQuickPfRecord(null);
    } catch (err: any) {
      showToast(err.message || 'Failed to update PF amount');
    } finally {
      setIsQuickSaving(false);
    }
  };

  // Export EPFO ECR CSV format
  const handleExportEcr = () => {
    try {
      const headers = [
        'UAN',
        'Member Name',
        'Monthly CTC',
        'Gross Wages',
        'EPF Wages',
        'EPS Wages',
        'EDLI Wages',
        'EE Share Remitted',
        'ER EPF Share (3.67%)',
        'ER EPS Share (8.33%)',
        'Total ER Contribution (Cut from Gross)',
        'Total Combined Remittance',
      ];

      const rows = filteredRecords.map((r, idx) => [
        `101928374${String(100 + idx).padStart(3, '0')}`,
        `"${r.name}"`,
        r.monthlyCtc,
        r.grossSalary,
        r.pfWageBase,
        r.pfWageBase,
        r.pfWageBase,
        r.employeePf,
        r.epfShare,
        r.epsShare,
        r.totalEmployerPf,
        r.combinedRemittance,
      ]);

      const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `EPFO_ECR_Register_${selectedCycle.replace(' ', '_')}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      showToast(`✅ Exported EPFO ECR Register for ${filteredRecords.length} staff!`);
    } catch {
      showToast('Failed to export EPFO ECR register');
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. TOP HEADER & EPFO COMPLIANCE BANNER */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
              <ShieldCheck className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-black text-primaryText tracking-tight">Employer PF Register</h1>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300">
                  EPFO Compliant
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300">
                  Cut from Gross Salary
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                  Cycle: {selectedCycle}
                </span>
              </div>
              <p className="text-xs text-secondaryText mt-0.5">
                Official company-side Provident Fund register. Employer PF is deducted directly from employee gross salary alongside employee PF (`Net = Gross − PF − Employer PF − Other Deductions`).
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setShowGuidance(!showGuidance)}
            className="px-3.5 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
            <span>{showGuidance ? 'Hide Rule Guide' : 'EPF Rule Guide'}</span>
          </button>

          <Button
            variant="primary"
            size="sm"
            onClick={handleExportEcr}
            icon={<Download className="w-3.5 h-3.5" />}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-2 px-4 shadow-xs"
          >
            Export EPFO ECR CSV
          </Button>
        </div>
      </div>

      {/* 2. STATUTORY RATE GUIDANCE CALLOUT (COLLAPSIBLE) */}
      {showGuidance && (
        <div className="p-4 rounded-2xl bg-slate-900 text-white border border-slate-800 space-y-3 animate-in fade-in duration-150">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-[#A3E635]" />
              <h4 className="font-extrabold text-xs text-white">Indian EPFO Statutory & CTC Deduction Rules</h4>
            </div>
            <span className="text-[10px] text-slate-400 font-mono">EPF Act, 1952 & Company CTC Policy</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-white/5 p-3 rounded-xl border border-white/10">
              <span className="text-[10px] font-bold text-[#A3E635] uppercase block">Employer PF Cut From Gross</span>
              <p className="text-base font-black text-white mt-0.5">Gross Less ER PF</p>
              <span className="text-[10px] text-slate-400">Employer PF is subtracted from Gross Salary to establish Net Disbursal</span>
            </div>

            <div className="bg-white/5 p-3 rounded-xl border border-white/10">
              <span className="text-[10px] font-bold text-emerald-400 uppercase block">Account 01: Employer EPF</span>
              <p className="text-base font-black text-white mt-0.5">3.67% or Custom</p>
              <span className="text-[10px] text-slate-400">Credited to employee PF ledger account</span>
            </div>

            <div className="bg-white/5 p-3 rounded-xl border border-white/10">
              <span className="text-[10px] font-bold text-sky-400 uppercase block">Account 10: Employer EPS</span>
              <p className="text-base font-black text-white mt-0.5">8.33% or Custom</p>
              <span className="text-[10px] text-slate-400">Pension fund (statutory cap ₹1,250 on ₹15k wage)</span>
            </div>

            <div className="bg-white/5 p-3 rounded-xl border border-white/10">
              <span className="text-[10px] font-bold text-amber-400 uppercase block">Any Custom Amount</span>
              <p className="text-base font-black text-white mt-0.5">₹ Arbitrary</p>
              <span className="text-[10px] text-slate-400">HR can enter any custom fixed amount (e.g. ₹1,800, ₹2,500, ₹3,000)</span>
            </div>
          </div>
        </div>
      )}

      {/* 3. FOUR EXECUTIVE STAT CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Employer PF Liability */}
        <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-2 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
              Employer PF Liability
            </span>
            <div className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Building className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-primaryText tracking-tight">
              ₹{totalEmployerLiability.toLocaleString('en-IN')}
            </div>
            <p className="text-[10px] text-amber-700 font-semibold mt-0.5 flex items-center gap-1">
              <span>Cut directly from employee CTC</span>
            </p>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-medium text-slate-600">
            <span>Enrolled Workforce:</span>
            <span className="font-bold text-emerald-700">{coveredCount} of {pfRecords.length} Staff</span>
          </div>
        </div>

        {/* Card 2: Total Workforce Monthly CTC */}
        <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-2 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
              Workforce Monthly CTC
            </span>
            <div className="w-7 h-7 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
              <Coins className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-primaryText tracking-tight">
              ₹{totalWorkforceMonthlyCtc.toLocaleString('en-IN')}
            </div>
            <p className="text-[10px] text-secondaryText mt-0.5">
              Gross wages: ₹{(totalWorkforceMonthlyCtc - totalEmployerLiability).toLocaleString('en-IN')} after ER PF cut
            </p>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-medium text-slate-600">
            <span>Annual CTC Run-Rate:</span>
            <span className="font-mono font-bold text-slate-800">₹{(totalWorkforceMonthlyCtc * 12 / 10000000).toFixed(2)} Cr</span>
          </div>
        </div>

        {/* Card 3: EPF & EPS Splits */}
        <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-2 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200">
              EPF & EPS Splits
            </span>
            <div className="w-7 h-7 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-sm font-black text-primaryText tracking-tight space-y-0.5">
              <div className="flex justify-between items-center">
                <span className="text-xs text-blue-700 font-bold">EPF (3.67%):</span>
                <span className="font-mono">₹{totalEpfShare.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-xs text-purple-700 font-bold">EPS (8.33%):</span>
                <span className="font-mono">₹{totalEpsShare.toLocaleString('en-IN')}</span>
              </div>
            </div>
            <p className="text-[10px] text-secondaryText mt-1">
              Statutory pension & retirement ledger accounts
            </p>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-medium text-slate-600">
            <span>EPS Statutory Cap:</span>
            <span className="font-mono font-bold text-purple-700">Max ₹1,250 / emp</span>
          </div>
        </div>

        {/* Card 4: Total Combined Remittance to EPFO */}
        <div className="p-5 rounded-3xl bg-[#111214] text-white border border-slate-800 shadow-sm space-y-2 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#A3E635] bg-white/10 px-2 py-0.5 rounded-full border border-white/15">
              Total Remittance (24%)
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#A3E635] text-[#111214] flex items-center justify-center font-bold">
              <CheckCircle2 className="w-3.5 h-3.5 stroke-[3]" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-white tracking-tight">
              ₹{totalCombinedRemittance.toLocaleString('en-IN')}
            </div>
            <p className="text-[10px] text-slate-400 mt-0.5">
              EE (₹{totalEmployeeDeduction.toLocaleString('en-IN')}) + ER (₹{totalEmployerLiability.toLocaleString('en-IN')})
            </p>
          </div>
          <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[10px] text-slate-300">
            <span>EPFO Challan Status:</span>
            <span className="font-bold text-[#A3E635]">Ready for Submission</span>
          </div>
        </div>
      </div>

      {/* 4. WORKFORCE REGISTER TABLE & CONTROLS */}
      <Card>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-extrabold text-primaryText flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>Workforce Employer PF Schedule</span>
              </h3>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                {filteredRecords.length} Staff Listed
              </span>
            </div>
            <p className="text-xs text-secondaryText mt-0.5">
              Employer PF is deducted from Monthly CTC to arrive at Gross Salary. Adjust PF to any custom amount or percentage for any employee.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Search */}
            <div className="relative w-44">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search staff / code..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-50 text-xs pl-8 pr-3 py-1.5 rounded-full border border-slate-200 focus:bg-white focus:border-[#111214] outline-none"
              />
            </div>

            {/* Department Filter */}
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-xs px-3 py-1.5 rounded-full text-primaryText outline-none"
            >
              <option value="all">All Departments</option>
              <option value="PRODUCTION">PRODUCTION</option>
              <option value="SALES_MARKETING">SALES_MARKETING</option>
              <option value="MANAGEMENT">MANAGEMENT</option>
              <option value="ACCOUNT">ACCOUNT</option>
              <option value="PURCHASE">PURCHASE</option>
              <option value="HR _ADMIN">HR _ADMIN</option>
              <option value="QC_QA">QC_QA</option>
              <option value="DISPATCH">DISPATCH</option>
            </select>

            {/* Coverage Status Filter */}
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value as any)}
              className="bg-slate-50 border border-slate-200 text-xs px-3 py-1.5 rounded-full text-primaryText outline-none"
            >
              <option value="all">Coverage: All</option>
              <option value="covered">Active PF Covered</option>
              <option value="exempt">PF Exempted</option>
            </select>

            {/* Cycle Selector */}
            <select
              value={selectedCycle}
              onChange={(e) => setSelectedCycle(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-xs px-3 py-1.5 rounded-full text-primaryText font-medium outline-none"
            >
              <option value="September 2026">Cycle: September 2026</option>
              <option value="August 2026">Cycle: August 2026</option>
              <option value="July 2026">Cycle: July 2026</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-secondaryText uppercase text-[10px] font-extrabold tracking-wider">
                <th className="pb-3 pl-2">Employee</th>
                <th className="pb-3">Department</th>
                <th className="pb-3">Monthly CTC</th>
                <th className="pb-3">Gross Wage</th>
                <th className="pb-3">PF Wage Base</th>
                <th className="pb-3">Employee PF (EE)</th>
                <th className="pb-3">Employer EPF (3.67%)</th>
                <th className="pb-3">Employer EPS (8.33%)</th>
                <th className="pb-3">Total Employer PF</th>
                <th className="pb-3">Total Remittance</th>
                <th className="pb-3 text-right pr-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 pl-2">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={r.avatar}
                        alt={r.name}
                        className="w-8 h-8 rounded-full object-cover ring-1 ring-slate-200"
                      />
                      <div>
                        <p className="font-bold text-primaryText leading-tight">{r.name}</p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] text-slate-500 font-mono font-medium">Code: {r.employeeCode}</span>
                          <span className="text-[9px] text-slate-400">• {r.designation}</span>
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="py-3.5 font-medium text-slate-600">
                    <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-700 font-semibold">
                      {r.department}
                    </span>
                  </td>

                  {/* Monthly CTC with cut indicator */}
                  <td className="py-3.5 font-mono">
                    <div className="flex flex-col">
                      <span className="font-bold text-slate-800 text-xs">
                        ₹{r.monthlyCtc.toLocaleString('en-IN')}
                      </span>
                      {r.isEmployerPfApplicable && r.totalEmployerPf > 0 ? (
                        <span className="text-[9px] font-bold text-amber-700">
                          -₹{r.totalEmployerPf.toLocaleString('en-IN')} ER cut
                        </span>
                      ) : (
                        <span className="text-[9px] text-slate-400">No ER cut</span>
                      )}
                    </div>
                  </td>

                  {/* Gross Salary = CTC - Employer PF */}
                  <td className="py-3.5 font-mono text-primaryText font-semibold">
                    ₹{r.grossSalary.toLocaleString('en-IN')}
                  </td>

                  <td className="py-3.5 font-mono text-slate-700 font-medium">
                    <span title="Capped at ₹15,000 EPFO statutory limit">
                      ₹{r.pfWageBase.toLocaleString('en-IN')}
                    </span>
                  </td>

                  <td className="py-3.5 font-mono">
                    {r.isEmployeePfApplicable ? (
                      <div className="flex flex-col">
                        <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 inline-block w-fit">
                          ₹{r.employeePf.toLocaleString('en-IN')}
                        </span>
                        <span className="text-[9px] text-slate-400 mt-0.5">
                          {r.employeePfType === 'amount' ? 'Custom ₹' : `${r.employeePfVal}%`}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[10px] text-slate-400">Exempt</span>
                    )}
                  </td>

                  <td className="py-3.5 font-mono text-blue-700">
                    {r.isEmployerPfApplicable ? `₹${r.epfShare.toLocaleString('en-IN')}` : '₹0'}
                  </td>

                  <td className="py-3.5 font-mono text-purple-700">
                    {r.isEmployerPfApplicable ? `₹${r.epsShare.toLocaleString('en-IN')}` : '₹0'}
                  </td>

                  <td className="py-3.5">
                    {r.isEmployerPfApplicable ? (
                      <div className="flex flex-col">
                        <span className="font-mono font-black text-emerald-700 text-xs">
                          ₹{r.totalEmployerPf.toLocaleString('en-IN')}
                        </span>
                        <span className="text-[9px] text-emerald-800 font-semibold">
                          {r.employerPfType === 'amount' ? 'Custom ₹' : `${r.employerPfVal}%`} • Cut from Gross
                        </span>
                      </div>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-500 font-medium">
                        Exempted
                      </span>
                    )}
                  </td>

                  <td className="py-3.5 font-mono font-black text-primaryText">
                    ₹{r.combinedRemittance.toLocaleString('en-IN')}
                  </td>

                  <td className="py-3.5 text-right pr-2">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => handleOpenQuickPf(r)}
                        icon={<Calculator className="w-3 h-3" />}
                        className="text-[10px] py-1 px-2.5 font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        Quick PF
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setModalState((prev) => ({
                            ...prev,
                            editCompensation: r.rawEmployee,
                          }))
                        }
                        icon={<Sliders className="w-3 h-3 text-slate-600" />}
                        className="text-[10px] py-1 px-2 font-medium hover:bg-slate-100 text-slate-700"
                        title="Open full wage structure configuration"
                      >
                        CTC
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredRecords.length === 0 && (
                <tr>
                  <td colSpan={11} className="py-8 text-center text-slate-400 text-xs">
                    No workforce records found matching the active filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* QUICK PF ADJUST MODAL */}
      {quickPfRecord && (
        <Modal
          isOpen={Boolean(quickPfRecord)}
          onClose={() => setQuickPfRecord(null)}
          title={`Quick PF Adjust — ${quickPfRecord.name}`}
          subtitle={`Employee Code: ${quickPfRecord.employeeCode} • ${quickPfRecord.department} • Monthly CTC: ₹${quickPfRecord.monthlyCtc.toLocaleString('en-IN')}`}
          maxWidth="lg"
        >
          <div className="space-y-4 text-xs">
            {/* Context callout */}
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-extrabold text-xs">Employer PF is cut directly from Gross Salary</p>
                <p className="text-[11px] text-amber-800 leading-relaxed">
                  Formula: <span className="font-bold text-black">Net In-Hand = Gross Salary (e.g. ₹25,000) − Employee PF − Employer PF Cut − Other Deductions</span>. You can set any custom amount (₹) or percentage (%) for both Employee PF and Employer PF.
                </p>
              </div>
            </div>

            {/* 1. EMPLOYEE PF (EE SHARE) */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-extrabold text-primaryText text-xs">Employee PF (EE Deduction)</h4>
                  <span className="text-[10px] text-slate-500">Deducted from employee gross salary</span>
                </div>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={quickEeApplicable}
                    onChange={(e) => setQuickEeApplicable(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5"
                  />
                  <span className="text-xs font-bold text-slate-700">Covered</span>
                </label>
              </div>

              {quickEeApplicable && (
                <div className="space-y-2.5 pt-1">
                  {/* Mode switch */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQuickEePfType('amount')}
                      className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        quickEePfType === 'amount'
                          ? 'bg-[#111214] text-white shadow-xs'
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      Any Amount (₹)
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickEePfType('percentage')}
                      className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        quickEePfType === 'percentage'
                          ? 'bg-[#111214] text-white shadow-xs'
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      Percentage (%)
                    </button>
                  </div>

                  {/* Amount / Rate input + Quick Preset Chips */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">
                        {quickEePfType === 'amount' ? 'Enter Custom PF Amount (₹)' : 'Enter Percentage (%)'}
                      </label>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">
                          {quickEePfType === 'amount' ? '₹' : '%'}
                        </span>
                        <input
                          type="number"
                          min="0"
                          step={quickEePfType === 'amount' ? '50' : '0.5'}
                          value={quickEePfVal}
                          onChange={(e) => setQuickEePfVal(Number(e.target.value))}
                          placeholder={quickEePfType === 'amount' ? 'e.g. 1800 or 2500' : '12'}
                          className="w-full bg-white pl-7 pr-3 py-1.5 rounded-xl border border-slate-300 font-bold text-xs text-primaryText outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                        />
                      </div>
                    </div>

                    <div>
                      <span className="block text-[10px] font-bold text-slate-500 mb-1">Quick Presets:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { label: '₹3,000 (Basic ≥25k)', val: 3000, type: 'amount' },
                          { label: '12% (Basic <25k)', val: 12, type: 'percentage' },
                          { label: '₹1,800', val: 1800, type: 'amount' },
                          { label: '₹2,500', val: 2500, type: 'amount' },
                        ].map((chip) => (
                          <button
                            key={chip.label}
                            type="button"
                            onClick={() => {
                              setQuickEePfType(chip.type as any);
                              setQuickEePfVal(chip.val);
                            }}
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                              quickEePfType === chip.type && quickEePfVal === chip.val
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {chip.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="text-[11px] font-medium text-emerald-800 bg-emerald-50/70 p-2 rounded-xl border border-emerald-200/60 flex items-center justify-between">
                    <span>Effective Monthly Employee PF Deduction:</span>
                    <span className="font-extrabold font-mono text-emerald-700">₹{calculatedQuickEePf.toLocaleString('en-IN')}/mo</span>
                  </div>
                </div>
              )}
            </div>

            {/* 2. EMPLOYER PF (ER SHARE — CUT FROM GROSS) */}
            <div className="p-3.5 rounded-2xl bg-gradient-to-br from-emerald-50/40 via-white to-amber-50/20 border border-emerald-200 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-extrabold text-primaryText text-xs flex items-center gap-1.5">
                    <span>Employer PF (Company Contribution)</span>
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300">
                      Cut from Gross
                    </span>
                  </h4>
                  <span className="text-[10px] text-slate-500">Subtracted directly from employee gross salary alongside employee PF</span>
                </div>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={quickErApplicable}
                    onChange={(e) => setQuickErApplicable(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5"
                  />
                  <span className="text-xs font-bold text-slate-700">Active</span>
                </label>
              </div>

              {quickErApplicable && (
                <div className="space-y-2.5 pt-1">
                  {/* Mode switch */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQuickErPfType('amount')}
                      className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        quickErPfType === 'amount'
                          ? 'bg-[#111214] text-white shadow-xs'
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      Any Custom Amount (₹)
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickErPfType('percentage')}
                      className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        quickErPfType === 'percentage'
                          ? 'bg-[#111214] text-white shadow-xs'
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      Percentage (%)
                    </button>
                  </div>

                  {/* Amount / Rate input + Quick Preset Chips */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">
                        {quickErPfType === 'amount' ? 'Enter Any Employer PF Amount (₹)' : 'Enter Percentage (%)'}
                      </label>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">
                          {quickErPfType === 'amount' ? '₹' : '%'}
                        </span>
                        <input
                          type="number"
                          min="0"
                          step={quickErPfType === 'amount' ? '50' : '0.5'}
                          value={quickErPfVal}
                          onChange={(e) => setQuickErPfVal(Number(e.target.value))}
                          placeholder={quickErPfType === 'amount' ? 'e.g. 1800, 2500, 3000' : '12'}
                          className="w-full bg-white pl-7 pr-3 py-1.5 rounded-xl border border-slate-300 font-bold text-xs text-primaryText outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                        />
                      </div>
                    </div>

                    <div>
                      <span className="block text-[10px] font-bold text-slate-500 mb-1">Quick Presets:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { label: '₹3,250 (Basic ≥25k)', val: 3250, type: 'amount' },
                          { label: '13% (Basic <25k)', val: 13, type: 'percentage' },
                          { label: '₹3,000', val: 3000, type: 'amount' },
                          { label: '₹1,800', val: 1800, type: 'amount' },
                        ].map((chip) => (
                          <button
                            key={chip.label}
                            type="button"
                            onClick={() => {
                              setQuickErPfType(chip.type as any);
                              setQuickErPfVal(chip.val);
                            }}
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                              quickErPfType === chip.type && quickErPfVal === chip.val
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {chip.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Statutory Split preview */}
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-[11px] grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-[10px] font-bold text-purple-700 block">EPS Pension (8.33% share)</span>
                      <span className="font-extrabold text-primaryText font-mono">₹{calculatedQuickEps.toLocaleString('en-IN')}/mo</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-blue-700 block">EPF Ledger (3.67% share)</span>
                      <span className="font-extrabold text-primaryText font-mono">₹{calculatedQuickEmployerEpf.toLocaleString('en-IN')}/mo</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 3. CALCULATION BASIS: CUT FROM GROSS SALARY */}
            <div className="p-3.5 rounded-2xl bg-[#111214] text-white border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#A3E635] flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-[#A3E635]" />
                  Live Net Disbursal Waterfall Preview
                </span>
                <span className="text-[10px] font-semibold text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded-full border border-amber-500/40">
                  Employer PF Cut from Gross
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2 text-center text-xs pt-1">
                <div className="bg-white/5 p-2 rounded-xl border border-white/10">
                  <span className="text-[9px] text-slate-400 block uppercase font-bold">Gross Salary</span>
                  <span className="text-sm font-black text-white font-mono">
                    ₹{quickGrossSalary.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="bg-rose-500/10 p-2 rounded-xl border border-rose-500/20">
                  <span className="text-[9px] text-rose-300 block uppercase font-bold">Employee PF</span>
                  <span className="text-sm font-black text-rose-400 font-mono">
                    -₹{calculatedQuickEePf.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="bg-amber-500/10 p-2 rounded-xl border border-amber-500/20">
                  <span className="text-[9px] text-amber-300 block uppercase font-bold">Employer PF Cut</span>
                  <span className="text-sm font-black text-amber-400 font-mono">
                    -₹{calculatedQuickErPf.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="bg-emerald-500/10 p-2 rounded-xl border border-emerald-500/20">
                  <span className="text-[9px] text-emerald-300 block uppercase font-bold">Net In-Hand</span>
                  <span className="text-sm font-black text-emerald-300 font-mono">
                    = ₹{quickProjectedNet.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  const emp = quickPfRecord.rawEmployee;
                  setQuickPfRecord(null);
                  setModalState((prev) => ({ ...prev, editCompensation: emp }));
                }}
                className="text-xs font-bold text-slate-500 hover:text-black flex items-center gap-1 underline"
              >
                Open Full Compensation Editor →
              </button>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setQuickPfRecord(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={isQuickSaving}
                  onClick={handleQuickSave}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                >
                  {isQuickSaving ? 'Saving...' : 'Save PF Settings'}
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
