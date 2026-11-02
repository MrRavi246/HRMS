import React, { useState, useMemo } from 'react';
import {
  Search,
  Download,
  Building,
  Sliders,
  Users,
  Coins,
  TrendingUp,
  CheckCircle2,
  HelpCircle,
  Info,
  Sparkles,
  Calculator,
  List,
  Grid,
  RotateCcw,
  Calendar,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { useHRMS } from '../../context/HRMSContext';
import { Card } from '../common/Card';
import { Avatar } from '../common/Avatar';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { MetricCard } from '../common/MetricCard';
import { Modal } from '../common/Modal';
import { getExtendedEmployeeDetails } from '../../utils/employeeExtendedData';
import {
  getISTCurrentPeriodKey,
  formatPeriodKeyToLabel,
  generateAvailablePeriods,
} from '../../utils/istDate';

const AVAILABLE_PF_CYCLES = generateAvailablePeriods('2025-01');
const PF_CYCLES = AVAILABLE_PF_CYCLES.map((p) => p.label);
const CURRENT_PF_CYCLE = formatPeriodKeyToLabel(getISTCurrentPeriodKey());

export const EmployerPFView: React.FC = () => {
  const { employees, setModalState, showToast, updateEmployeeCompensation } = useHRMS();

  const [layoutMode, setLayoutMode] = useState<'table' | 'card'>('table');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState<'all' | 'covered' | 'exempt'>('all');
  const [selectedCycle, setSelectedCycle] = useState(PF_CYCLES[1] || CURRENT_PF_CYCLE);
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

  // Aggregate totals for the active filtered table view
  const filteredTotals = useMemo(() => {
    return filteredRecords.reduce(
      (acc, r) => ({
        monthlyCtc: acc.monthlyCtc + r.monthlyCtc,
        grossSalary: acc.grossSalary + r.grossSalary,
        pfWageBase: acc.pfWageBase + r.pfWageBase,
        employeePf: acc.employeePf + r.employeePf,
        epfShare: acc.epfShare + r.epfShare,
        epsShare: acc.epsShare + r.epsShare,
        totalEmployerPf: acc.totalEmployerPf + r.totalEmployerPf,
        combinedRemittance: acc.combinedRemittance + r.combinedRemittance,
      }),
      {
        monthlyCtc: 0,
        grossSalary: 0,
        pfWageBase: 0,
        employeePf: 0,
        epfShare: 0,
        epsShare: 0,
        totalEmployerPf: 0,
        combinedRemittance: 0,
      }
    );
  }, [filteredRecords]);

  const handlePrevCycle = () => {
    const idx = PF_CYCLES.indexOf(selectedCycle);
    if (idx < PF_CYCLES.length - 1) {
      setSelectedCycle(PF_CYCLES[idx + 1]);
    }
  };

  const handleNextCycle = () => {
    const idx = PF_CYCLES.indexOf(selectedCycle);
    if (idx > 0) {
      setSelectedCycle(PF_CYCLES[idx - 1]);
    }
  };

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
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* Top Mode Switcher Pill Bar (TasksView inspired) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setSelectedStatus('all')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              selectedStatus === 'all'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                : 'bg-slate-100/80 text-slate-700 dark:bg-[var(--surface-2)] dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-[var(--surface-3)]'
            }`}
          >
            All Enrolled Staff ({pfRecords.length})
          </button>
          <button
            onClick={() => setSelectedStatus('covered')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
              selectedStatus === 'covered'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-emerald-50/70 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>PF Covered ({coveredCount})</span>
          </button>
          <button
            onClick={() => setSelectedStatus('exempt')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
              selectedStatus === 'exempt'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-amber-50/70 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60'
            }`}
          >
            <Building className="w-3.5 h-3.5" />
            <span>Exempted ({pfRecords.length - coveredCount})</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowGuidance(!showGuidance)}
            className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[var(--surface-2)] hover:bg-slate-200 dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-200 font-medium text-xs flex items-center gap-1.5 transition-colors border border-slate-200/60 dark:border-[var(--color-border)] cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>{showGuidance ? 'Hide Guide' : 'EPF Rule Guide'}</span>
          </button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleExportEcr}
            icon={<Download className="w-3.5 h-3.5" />}
            className="text-xs font-semibold rounded-xl"
          >
            Export ECR CSV
          </Button>
        </div>
      </div>

      {/* Statutory Rate Guidance */}
      {showGuidance && (
        <div className="p-4 rounded-2xl bg-slate-900 dark:bg-slate-950 text-white border border-slate-800 dark:border-white/10 space-y-3 animate-in fade-in duration-150">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-emerald-400" />
              <h4 className="font-bold text-xs text-white">EPFO Statutory & CTC Deduction Rules</h4>
            </div>
            <span className="text-[10px] text-slate-400 font-mono">EPF Act, 1952</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-white/5 p-3 rounded-xl border border-white/10">
              <span className="text-[10px] font-bold text-emerald-400 uppercase block">ER PF Cut From Gross</span>
              <p className="text-sm font-bold text-white mt-0.5">Gross Less ER PF</p>
              <span className="text-[10px] text-slate-400">Subtracted from Gross to establish Net Disbursal</span>
            </div>
            <div className="bg-white/5 p-3 rounded-xl border border-white/10">
              <span className="text-[10px] font-bold text-blue-400 uppercase block">Account 01: EPF</span>
              <p className="text-sm font-bold text-white mt-0.5">3.67% or Custom</p>
              <span className="text-[10px] text-slate-400">Credited to employee PF ledger</span>
            </div>
            <div className="bg-white/5 p-3 rounded-xl border border-white/10">
              <span className="text-[10px] font-bold text-purple-400 uppercase block">Account 10: EPS</span>
              <p className="text-sm font-bold text-white mt-0.5">8.33% or Custom</p>
              <span className="text-[10px] text-slate-400">Pension fund (cap ₹1,250 on ₹15k wage)</span>
            </div>
            <div className="bg-white/5 p-3 rounded-xl border border-white/10">
              <span className="text-[10px] font-bold text-amber-400 uppercase block">Custom Amount</span>
              <p className="text-sm font-bold text-white mt-0.5">₹ Arbitrary</p>
              <span className="text-[10px] text-slate-400">Any fixed amount (₹1,800, ₹2,500, etc.)</span>
            </div>
          </div>
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Employer PF Liability"
          value={`₹${totalEmployerLiability.toLocaleString('en-IN')}`}
          subtitle={`${coveredCount} of ${pfRecords.length} staff enrolled`}
          icon={Building}
          accentColor="brand"
        />
        <MetricCard
          title="Workforce Monthly CTC"
          value={`₹${totalWorkforceMonthlyCtc.toLocaleString('en-IN')}`}
          subtitle={`Gross: ₹${(totalWorkforceMonthlyCtc - totalEmployerLiability).toLocaleString('en-IN')} after ER cut`}
          icon={Coins}
          accentColor="blue"
        />
        <MetricCard
          title="EPF & EPS Splits"
          value={`₹${totalEpfShare.toLocaleString('en-IN')} / ₹${totalEpsShare.toLocaleString('en-IN')}`}
          subtitle="EPF (3.67%) / EPS (8.33%)"
          icon={TrendingUp}
          accentColor="purple"
        />
        <MetricCard
          title="Total Remittance"
          value={`₹${totalCombinedRemittance.toLocaleString('en-IN')}`}
          subtitle={`EE ₹${totalEmployeeDeduction.toLocaleString('en-IN')} + ER ₹${totalEmployerLiability.toLocaleString('en-IN')}`}
          icon={CheckCircle2}
          accentColor="emerald"
        />
      </div>

      {/* Workforce PF Schedule */}
      <Card>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Workforce PF Schedule & Remittance</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Adjust PF to any custom amount or percentage per employee &middot; {filteredRecords.length} of {pfRecords.length} staff ({selectedCycle})
            </p>
          </div>

          <div className="flex items-center gap-2">
            {(searchTerm || selectedDept !== 'all' || selectedStatus !== 'all') && (
              <button
                onClick={() => {
                  setSearchTerm('');
                  setSelectedDept('all');
                  setSelectedStatus('all');
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-[var(--surface-2)] hover:bg-slate-200 dark:hover:bg-[var(--surface-3)] transition-colors flex items-center gap-1.5 cursor-pointer border border-slate-200/60 dark:border-[var(--color-border)]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}

            <div className="flex items-center p-1 bg-slate-100 dark:bg-[var(--surface-2)] rounded-xl border border-slate-200/60 dark:border-[var(--color-border)]">
              <button
                type="button"
                onClick={() => setLayoutMode('table')}
                title="Table View"
                className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                  layoutMode === 'table'
                    ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('card')}
                title="Card View"
                className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                  layoutMode === 'card'
                    ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Grid className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Filter Bar with Month/Cycle Navigation */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 pt-2 pb-4 border-t border-slate-100 dark:border-[var(--color-border)] text-xs mb-4 items-center">
          {/* Search Box */}
          <div className="lg:col-span-4 relative">
            <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search staff name, code, designation..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-7 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 text-xs transition-colors"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Department Filter */}
          <div className="lg:col-span-2">
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 text-xs focus:outline-none cursor-pointer"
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
              <option value="IT">IT</option>
            </select>
          </div>

          {/* PF Coverage Filter */}
          <div className="lg:col-span-2">
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 text-xs focus:outline-none cursor-pointer"
            >
              <option value="all">All Coverage</option>
              <option value="covered">PF Covered</option>
              <option value="exempt">PF Exempted</option>
            </select>
          </div>

          {/* Month / Pay Cycle Selector with Prev/Next Controls */}
          <div className="lg:col-span-3 flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrevCycle}
              title="Previous Pay Cycle"
              className="p-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] transition-colors cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <div className="relative flex-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={selectedCycle}
                onChange={(e) => setSelectedCycle(e.target.value)}
                className="w-full pl-8 pr-2.5 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 text-xs font-semibold focus:outline-none cursor-pointer"
              >
                {PF_CYCLES.map((cycle) => (
                  <option key={cycle} value={cycle}>
                    {cycle}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={handleNextCycle}
              title="Next Pay Cycle"
              className="p-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] transition-colors cursor-pointer shrink-0"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Active Staff Counter */}
          <div className="lg:col-span-1 flex items-center">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-[var(--surface-2)] px-2.5 py-2 rounded-xl border border-slate-200/60 dark:border-[var(--color-border)] w-full text-center truncate">
              <strong className="text-slate-800 dark:text-white tabular-nums">{filteredRecords.length}</strong> staff
            </span>
          </div>
        </div>

        {layoutMode === 'card' ? (
          /* Card View */
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredRecords.map((r) => (
                <div
                  key={r.id}
                  className="p-4 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs hover:shadow-xs transition-all space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Avatar
                        src={r.avatar}
                        name={r.name}
                        className="w-10 h-10 rounded-full ring-1 ring-slate-200/80 dark:ring-white/10"
                      />
                      <div>
                        <h4 className="font-semibold text-slate-900 dark:text-white text-sm leading-tight">{r.name}</h4>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">{r.employeeCode}</span>
                          <span className="text-[10px] text-slate-400 dark:text-slate-500">• {r.designation}</span>
                        </div>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-md text-[10px] bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 font-medium border border-slate-200/60 dark:border-[var(--color-border)]">
                      {r.department}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] text-center text-xs">
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-medium">Monthly CTC</span>
                      <span className="tabular-nums font-semibold text-slate-900 dark:text-white mt-0.5 block">
                        ₹{r.monthlyCtc.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-medium">Gross Wage</span>
                      <span className="tabular-nums font-semibold text-slate-900 dark:text-white mt-0.5 block">
                        ₹{r.grossSalary.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-medium">PF Wage Base</span>
                      <span className="tabular-nums font-medium text-slate-600 dark:text-slate-300 mt-0.5 block">
                        ₹{r.pfWageBase.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                      <span>Employee Share (EE):</span>
                      <span className="tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                        {r.isEmployeePfApplicable ? `₹${r.employeePf.toLocaleString('en-IN')}` : 'Exempted'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                      <span>Employer EPF (3.67%):</span>
                      <span className="tabular-nums text-blue-600 dark:text-blue-400 font-medium">
                        {r.isEmployerPfApplicable ? `₹${r.epfShare.toLocaleString('en-IN')}` : '₹0'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                      <span>Employer EPS (8.33%):</span>
                      <span className="tabular-nums text-purple-600 dark:text-purple-400 font-medium">
                        {r.isEmployerPfApplicable ? `₹${r.epsShare.toLocaleString('en-IN')}` : '₹0'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 dark:border-[var(--color-border)] font-semibold text-slate-900 dark:text-white">
                      <span>Total ER PF Cut:</span>
                      <span className="tabular-nums text-emerald-700 dark:text-emerald-400">
                        {r.isEmployerPfApplicable ? `₹${r.totalEmployerPf.toLocaleString('en-IN')}` : 'Exempted'}
                      </span>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 flex items-center justify-between text-xs font-semibold">
                    <span className="text-[11px] opacity-80">Combined EPFO Remittance:</span>
                    <span className="tabular-nums font-bold text-sm">₹{r.combinedRemittance.toLocaleString('en-IN')}</span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleOpenQuickPf(r)}
                      className="flex-1 py-1.5 px-3 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-[var(--surface-2)] text-slate-900 dark:text-white hover:bg-slate-200 dark:hover:bg-[var(--surface-3)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-slate-200/60 dark:border-[var(--color-border)]"
                    >
                      <Calculator className="w-3.5 h-3.5" />
                      Quick PF
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setModalState((prev) => ({
                          ...prev,
                          editCompensation: r.rawEmployee,
                        }))
                      }
                      className="flex-1 py-1.5 px-3 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[var(--surface-2)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-slate-200/60 dark:border-[var(--color-border)]"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      CTC Setup
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {filteredRecords.length === 0 && (
              <div className="py-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] flex items-center justify-center mx-auto">
                  <Users className="w-5 h-5 text-slate-400 dark:text-slate-500" />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">No records match the active filters.</p>
              </div>
            )}
          </div>
        ) : (
          /* Table View — Financial Grid Layout */
          <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs bg-white dark:bg-[var(--surface-1)]">
            <table className="w-full text-left text-xs border-collapse min-w-[1240px]">
              <thead>
                <tr className="bg-slate-50/90 dark:bg-[var(--surface-2)]/90 backdrop-blur-xs border-b border-slate-200 dark:border-[var(--color-border)] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3.5 px-4 text-left w-[220px]">Employee</th>
                  <th className="py-3.5 px-3 text-left w-[120px]">Department</th>
                  <th className="py-3.5 px-3 text-right">Monthly CTC</th>
                  <th className="py-3.5 px-3 text-right">Gross Wage</th>
                  <th className="py-3.5 px-3 text-right">PF Wage Base</th>
                  <th className="py-3.5 px-3 text-right">Employee PF</th>
                  <th className="py-3.5 px-3 text-right">ER EPF (3.67%)</th>
                  <th className="py-3.5 px-3 text-right">ER EPS (8.33%)</th>
                  <th className="py-3.5 px-3 text-right">Total ER PF</th>
                  <th className="py-3.5 px-3 text-right">Remittance</th>
                  <th className="py-3.5 px-4 text-right w-[160px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                {filteredRecords.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/80 dark:hover:bg-[var(--surface-2)]/60 transition-colors group">
                    {/* Employee Profile */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <Avatar
                          src={r.avatar}
                          name={r.name}
                          className="w-8 h-8 rounded-full ring-1 ring-slate-200/80 dark:ring-white/10 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 dark:text-white leading-tight truncate">{r.name}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">{r.employeeCode}</span>
                            <span className="text-[10px] text-slate-400 dark:text-slate-500 truncate">• {r.designation}</span>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Department */}
                    <td className="py-3.5 px-3">
                      <span className="inline-block px-2 py-0.5 rounded-md text-[10px] bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 font-medium border border-slate-200/50 dark:border-[var(--color-border)]">
                        {r.department}
                      </span>
                    </td>

                    {/* Monthly CTC */}
                    <td className="py-3.5 px-3 text-right">
                      <div className="flex flex-col items-end">
                        <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                          ₹{r.monthlyCtc.toLocaleString('en-IN')}
                        </span>
                        {r.isEmployerPfApplicable && r.totalEmployerPf > 0 ? (
                          <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
                            -₹{r.totalEmployerPf.toLocaleString('en-IN')} ER cut
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400">No ER cut</span>
                        )}
                      </div>
                    </td>

                    {/* Gross Wage */}
                    <td className="py-3.5 px-3 text-right">
                      <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                        ₹{r.grossSalary.toLocaleString('en-IN')}
                      </span>
                    </td>

                    {/* PF Wage Base */}
                    <td className="py-3.5 px-3 text-right">
                      <span className="font-medium tabular-nums text-slate-600 dark:text-slate-400">
                        ₹{r.pfWageBase.toLocaleString('en-IN')}
                      </span>
                    </td>

                    {/* Employee PF */}
                    <td className="py-3.5 px-3 text-right">
                      {r.isEmployeePfApplicable ? (
                        <div className="flex flex-col items-end">
                          <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                            ₹{r.employeePf.toLocaleString('en-IN')}
                          </span>
                          <span className="text-[10px] text-slate-400 dark:text-slate-500">
                            {r.employeePfType === 'amount' ? 'Fixed ₹' : `${r.employeePfVal}%`}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-400">Exempt</span>
                      )}
                    </td>

                    {/* ER EPF (3.67%) */}
                    <td className="py-3.5 px-3 text-right font-medium tabular-nums text-blue-600 dark:text-blue-400">
                      {r.isEmployerPfApplicable ? `₹${r.epfShare.toLocaleString('en-IN')}` : '₹0'}
                    </td>

                    {/* ER EPS (8.33%) */}
                    <td className="py-3.5 px-3 text-right font-medium tabular-nums text-purple-600 dark:text-purple-400">
                      {r.isEmployerPfApplicable ? `₹${r.epsShare.toLocaleString('en-IN')}` : '₹0'}
                    </td>

                    {/* Total ER PF */}
                    <td className="py-3.5 px-3 text-right">
                      {r.isEmployerPfApplicable ? (
                        <div className="flex flex-col items-end">
                          <span className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                            ₹{r.totalEmployerPf.toLocaleString('en-IN')}
                          </span>
                          <span className="text-[10px] text-slate-400 dark:text-slate-500">
                            {r.employerPfType === 'amount' ? 'Fixed ₹' : `${r.employerPfVal}%`}
                          </span>
                        </div>
                      ) : (
                        <Badge variant="neutral" className="text-[10px]">Exempted</Badge>
                      )}
                    </td>

                    {/* Remittance */}
                    <td className="py-3.5 px-3 text-right font-bold tabular-nums text-slate-900 dark:text-white">
                      ₹{r.combinedRemittance.toLocaleString('en-IN')}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleOpenQuickPf(r)}
                          className="px-2.5 py-1 rounded-xl text-[11px] font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 flex items-center gap-1 transition-all cursor-pointer shadow-2xs"
                        >
                          <Calculator className="w-3 h-3" />
                          <span>Quick PF</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setModalState((prev) => ({
                              ...prev,
                              editCompensation: r.rawEmployee,
                            }))
                          }
                          className="px-2.5 py-1 rounded-xl text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[var(--surface-2)] flex items-center gap-1 transition-colors cursor-pointer border border-slate-200/80 dark:border-[var(--color-border)]"
                          title="Open full wage structure configuration"
                        >
                          <Sliders className="w-3 h-3 text-slate-500" />
                          <span>CTC</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>

              {/* Comprehensive Summary Totals Footer */}
              <tfoot className="bg-slate-50/95 dark:bg-[var(--surface-2)]/95 border-t-2 border-slate-200 dark:border-[var(--color-border)] font-bold text-slate-900 dark:text-white text-xs">
                <tr>
                  <td className="py-3.5 px-4 font-bold" colSpan={2}>
                    Total Summary ({filteredRecords.length} Staff)
                  </td>
                  <td className="py-3.5 px-3 text-right tabular-nums">
                    ₹{filteredTotals.monthlyCtc.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-3 text-right tabular-nums">
                    ₹{filteredTotals.grossSalary.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-3 text-right tabular-nums text-slate-600 dark:text-slate-400 font-medium">
                    ₹{filteredTotals.pfWageBase.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-3 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                    ₹{filteredTotals.employeePf.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-3 text-right tabular-nums text-blue-600 dark:text-blue-400 font-medium">
                    ₹{filteredTotals.epfShare.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-3 text-right tabular-nums text-purple-600 dark:text-purple-400 font-medium">
                    ₹{filteredTotals.epsShare.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-3 text-right tabular-nums text-emerald-700 dark:text-emerald-400">
                    ₹{filteredTotals.totalEmployerPf.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-3 text-right tabular-nums text-slate-900 dark:text-white font-extrabold text-sm">
                    ₹{filteredTotals.combinedRemittance.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3.5 px-4 text-right"></td>
                </tr>
              </tfoot>
            </table>

            {filteredRecords.length === 0 && (
              <div className="py-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] flex items-center justify-center mx-auto">
                  <Users className="w-5 h-5 text-slate-400 dark:text-slate-500" />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">No records match the active filters.</p>
              </div>
            )}
          </div>
        )}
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
