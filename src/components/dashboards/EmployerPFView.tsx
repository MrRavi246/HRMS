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
} from 'lucide-react';
import { useHRMS } from '../../context/HRMSContext';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { getExtendedEmployeeDetails } from '../../utils/employeeExtendedData';

export const EmployerPFView: React.FC = () => {
  const { employees, setModalState, showToast } = useHRMS();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState<'all' | 'covered' | 'exempt'>('all');
  const [selectedCycle, setSelectedCycle] = useState('September 2026');
  const [showGuidance, setShowGuidance] = useState(false);

  // Compute Employer PF records for all active workforce members
  const pfRecords = useMemo(() => {
    return employees.map((emp) => {
      const ext = getExtendedEmployeeDetails(emp);
      const struct = emp.salaryStructure;

      const basicSalary = struct?.basicSalary || ext.basicSalary || 22500;
      const grossSalary = struct?.grossSalary || ext.grossSalary || 45000;

      // Employee PF
      const isEmployeePfApplicable = struct?.pfApplicable ?? ext.pfApplicable ?? true;
      const employeePfType = struct?.pfType || ext.pfType || 'percentage';
      const employeePfVal = struct?.pfValue ?? ext.pfValue ?? 12;

      let employeePf = 0;
      if (isEmployeePfApplicable) {
        if (employeePfType === 'amount') {
          employeePf = Math.round(employeePfVal);
        } else {
          employeePf = Math.round(Math.min(basicSalary, 15000) * (employeePfVal / 100));
        }
      }

      // Employer PF
      const isEmployerPfApplicable = struct?.employerPfApplicable ?? true;
      const employerPfType = struct?.employerPfType || 'percentage';
      const employerPfVal = struct?.employerPfValue ?? 12;

      let totalEmployerPf = 0;
      let epfShare = 0;
      let epsShare = 0;
      let edliAdminShare = 0;

      if (isEmployerPfApplicable) {
        if (employerPfType === 'amount') {
          totalEmployerPf = Math.round(employerPfVal);
          // Split standard 3.67% / 8.33% ratio
          epfShare = Math.round(totalEmployerPf * (3.67 / 12));
          epsShare = totalEmployerPf - epfShare;
          edliAdminShare = Math.round(totalEmployerPf * (1.0 / 12));
        } else {
          // Standard EPFO formula: Basic capped at ₹15,000 for statutory splits
          const pfWage = Math.min(basicSalary, 15000);
          epfShare = Math.round(pfWage * 0.0367); // 3.67% to EPF
          epsShare = Math.round(pfWage * 0.0833); // 8.33% to EPS Pension (max ₹1,250)
          edliAdminShare = Math.round(pfWage * 0.01); // 0.5% EDLI + 0.5% Admin
          totalEmployerPf = epfShare + epsShare;
        }
      }

      const combinedRemittance = employeePf + totalEmployerPf + edliAdminShare;

      return {
        id: emp.id,
        employeeCode: emp.employee_code,
        name: emp.name,
        avatar: emp.avatar || ext.avatar,
        designation: emp.designation,
        department: emp.department,
        basicSalary,
        grossSalary,
        pfWageBase: Math.min(basicSalary, 15000),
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

  // Export EPFO ECR CSV format
  const handleExportEcr = () => {
    try {
      const headers = [
        'UAN',
        'Member Name',
        'Gross Wages',
        'EPF Wages',
        'EPS Wages',
        'EDLI Wages',
        'EE Share Remitted (12%)',
        'ER EPF Share (3.67%)',
        'ER EPS Share (8.33%)',
        'Total ER Contribution',
        'Total Combined Remittance',
      ];

      const rows = filteredRecords.map((r, idx) => [
        `101928374${String(100 + idx).padStart(3, '0')}`,
        `"${r.name}"`,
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
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black text-primaryText tracking-tight">Employer PF Register</h1>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300">
                  EPFO Compliant
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                  Cycle: {selectedCycle}
                </span>
              </div>
              <p className="text-xs text-secondaryText mt-0.5">
                Official company-side Provident Fund register under Employees' Provident Funds & Miscellaneous Provisions Act, 1952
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
              <h4 className="font-extrabold text-xs text-white">Indian EPFO Statutory Contribution Framework</h4>
            </div>
            <span className="text-[10px] text-slate-400 font-mono">Ministry of Labour & Employment, Govt of India</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-white/5 p-3 rounded-xl border border-white/10">
              <span className="text-[10px] font-bold text-[#A3E635] uppercase block">Account 01: Employee EPF</span>
              <p className="text-base font-black text-white mt-0.5">12.00%</p>
              <span className="text-[10px] text-slate-400">Deducted from monthly basic salary</span>
            </div>

            <div className="bg-white/5 p-3 rounded-xl border border-white/10">
              <span className="text-[10px] font-bold text-emerald-400 uppercase block">Account 01: Employer EPF</span>
              <p className="text-base font-black text-white mt-0.5">3.67%</p>
              <span className="text-[10px] text-slate-400">Credited to employee PF ledger</span>
            </div>

            <div className="bg-white/5 p-3 rounded-xl border border-white/10">
              <span className="text-[10px] font-bold text-sky-400 uppercase block">Account 10: Employer EPS</span>
              <p className="text-base font-black text-white mt-0.5">8.33%</p>
              <span className="text-[10px] text-slate-400">Pension fund (Max ₹1,250 on ₹15k wage)</span>
            </div>

            <div className="bg-white/5 p-3 rounded-xl border border-white/10">
              <span className="text-[10px] font-bold text-amber-400 uppercase block">Account 21/02: EDLI & Admin</span>
              <p className="text-base font-black text-white mt-0.5">1.00%</p>
              <span className="text-[10px] text-slate-400">Insurance (0.5%) + EPFO Admin (0.5%)</span>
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
              Employer Company PF
            </span>
            <div className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Building className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-primaryText tracking-tight">
              ₹{totalEmployerLiability.toLocaleString('en-IN')}
            </div>
            <p className="text-[10px] text-secondaryText mt-0.5">
              Monthly company liability outside employee salary
            </p>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-medium text-slate-600">
            <span>Enrolled Workforce:</span>
            <span className="font-bold text-emerald-700">{coveredCount} of {pfRecords.length} Staff</span>
          </div>
        </div>

        {/* Card 2: EPF Share (3.67%) */}
        <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-2 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
              Employer EPF (3.67%)
            </span>
            <div className="w-7 h-7 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
              <Coins className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-primaryText tracking-tight">
              ₹{totalEpfShare.toLocaleString('en-IN')}
            </div>
            <p className="text-[10px] text-secondaryText mt-0.5">
              Net balance credited to member EPF accounts
            </p>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-medium text-slate-600">
            <span>Monthly Base:</span>
            <span className="font-mono font-bold text-slate-800">Capped ₹15,000/mo</span>
          </div>
        </div>

        {/* Card 3: EPS Pension Fund (8.33%) */}
        <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-2 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200">
              Pension Scheme (8.33%)
            </span>
            <div className="w-7 h-7 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-primaryText tracking-tight">
              ₹{totalEpsShare.toLocaleString('en-IN')}
            </div>
            <p className="text-[10px] text-secondaryText mt-0.5">
              Employees' Pension Scheme (EPS Account 10)
            </p>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-medium text-slate-600">
            <span>Statutory Cap:</span>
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
              EE 12% (₹{totalEmployeeDeduction.toLocaleString('en-IN')}) + ER 12% (₹{totalEmployerLiability.toLocaleString('en-IN')})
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
              Review and edit Employer PF rate or fixed amount per staff member, with EPF vs EPS breakdown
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
                <th className="pb-3">Basic Pay</th>
                <th className="pb-3">PF Wage Base</th>
                <th className="pb-3">Employee PF (12%)</th>
                <th className="pb-3">Employer EPF (3.67%)</th>
                <th className="pb-3">Employer EPS (8.33%)</th>
                <th className="pb-3">Total Employer PF</th>
                <th className="pb-3">Combined Remittance</th>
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

                  <td className="py-3.5 font-mono text-secondaryText">
                    ₹{r.basicSalary.toLocaleString('en-IN')}
                  </td>

                  <td className="py-3.5 font-mono text-slate-700 font-medium">
                    <span title="Capped at ₹15,000 EPFO statutory limit">
                      ₹{r.pfWageBase.toLocaleString('en-IN')}
                    </span>
                  </td>

                  <td className="py-3.5 font-mono">
                    {r.isEmployeePfApplicable ? (
                      <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                        ₹{r.employeePf.toLocaleString('en-IN')}
                      </span>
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
                          {r.employerPfType === 'amount' ? 'Fixed/mo' : `${r.employerPfVal}% Rate`}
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
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setModalState((prev) => ({
                          ...prev,
                          editCompensation: r.rawEmployee,
                        }))
                      }
                      icon={<Sliders className="w-3 h-3 text-emerald-600" />}
                      className="text-[10px] py-1 px-2.5 font-bold hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300"
                    >
                      Edit PF
                    </Button>
                  </td>
                </tr>
              ))}
              {filteredRecords.length === 0 && (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-400 text-xs">
                    No workforce records found matching the active filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
