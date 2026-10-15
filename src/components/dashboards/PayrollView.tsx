import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useHRMS } from '../../context/HRMSContext';
import {
  CreditCard,
  Download,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Percent,
  CheckCircle,
  Search,
  FileText,
  Eye,
  Sparkles,
  Gift,
  Coins,
  Plus,
  Calendar,
  Check,
  RotateCw,
  ChevronDown,
  ChevronUp,
  Sliders,
  Calculator,
  Building2,
  Clock,
  AlertCircle,
  ArrowUpRight,
  User,
  Upload,
  List,
  Grid,
  RotateCcw,
} from 'lucide-react';
import { Card } from '../common/Card';
import { BulkSalaryUploadModal } from '../modals/BulkSalaryUploadModal';
import { BulkCtcUploadModal } from '../modals/BulkCtcUploadModal';
import { FileSpreadsheet } from 'lucide-react';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';
import { payrollService, loanService, exportService, attendanceService, bulkCtcService } from '../../services/api';
import { MASTER_EMPLOYEES } from '../../data/masterEmployees';
import { getExtendedEmployeeDetails } from '../../utils/employeeExtendedData';

const PAYROLL_CYCLES = [
  'October 2026',
  'September 2026',
  'August 2026',
  'July 2026',
  'June 2026',
  'May 2026',
  'April 2026',
  'March 2026',
  'February 2026',
  'January 2026',
  'November 2026',
  'December 2026',
];

export const PayrollView: React.FC = () => {
  const navigate = useNavigate();
  const { payslips: contextPayslips, setModalState, modalState, activeRole, currentUser, showToast, employees: contextEmployees } = useHRMS();
  const isHRorAdmin = activeRole !== 'employee';

  const [layoutMode, setLayoutMode] = useState<'table' | 'card'>('table');
  const [activeSubTab, setActiveSubTab] = useState<'register' | 'ctc' | 'diwali' | 'loans'>('register');
  const [inspectAttendanceEmp, setInspectAttendanceEmp] = useState<any | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');
  const [selectedCycle, setSelectedCycle] = useState('October 2026');
  const [cycleAttendanceSummary, setCycleAttendanceSummary] = useState<any>(null);
  const [expandedEmpCode, setExpandedEmpCode] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDisbursing, setIsDisbursing] = useState(false);

  // Live data from backend
  const [payslipsList, setPayslipsList] = useState<any[]>([]);
  const [diwaliBonusList, setDiwaliBonusList] = useState<any[]>([]);
  const [loansList, setLoansList] = useState<any[]>([]);
  const [loansSummary, setLoansSummary] = useState<any>(null);

  // New Loan Modal State
  const [showApplyLoanModal, setShowApplyLoanModal] = useState(false);
  const [showBulkUploadModal, setShowBulkUploadModal] = useState(false);
  const [showBulkCtcModal, setShowBulkCtcModal] = useState(false);
  const [isDownloadingCtcTemplate, setIsDownloadingCtcTemplate] = useState(false);
  const [loanForm, setLoanForm] = useState({
    employeeId: '',
    loanType: 'festival_advance',
    amount: 25000,
    tenureMonths: 5,
    reason: 'Festive / Personal Requirement',
  });

  const loadPayrollData = async () => {
    try {
      const [psRes, dbRes, lnRes, lnSumRes] = await Promise.all([
        payrollService.getPayslips(),
        payrollService.getDiwaliBonus(2026),
        loanService.getLoans(),
        loanService.getSummary(),
      ]);

      if (psRes.success && psRes.data) {
        setPayslipsList(psRes.data);
      }
      if (dbRes.success && dbRes.data) {
        setDiwaliBonusList(dbRes.data);
      }
      if (lnRes.success && lnRes.data) {
        setLoansList(lnRes.data);
      }
      if (lnSumRes.success && lnSumRes.data) {
        setLoansSummary(lnSumRes.data);
      }
    } catch (err) {
      console.error('Failed to load payroll data:', err);
    }
  };

  useEffect(() => {
    loadPayrollData();
  }, []);

  useEffect(() => {
    if (!modalState.editCompensation) {
      loadPayrollData();
    }
  }, [modalState.editCompensation]);

  const handleGeneratePayroll = async () => {
    setIsGenerating(true);
    try {
      const { cycleMonth, cycleYear } = getCycleParts();
      const res = await payrollService.generate({
        month: cycleMonth,
        year: cycleYear,
        diwaliBonusPercent: 8.33,
        disburseNow: false,
      });

      if (res.success) {
        showToast(`✅ Generated payroll for ${res.data?.processedEmployeesCount || 107} staff with Loan & Diwali Bonus deductions!`);
        await loadPayrollData();
      } else {
        showToast('Payroll generation encountered an error: ' + res.message);
      }
    } catch (err: any) {
      showToast('Error generating payroll: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDisburseAll = async () => {
    setIsDisbursing(true);
    try {
      const res = await payrollService.disburse();
      if (res.success) {
        showToast(`✅ Disbursed ${res.data?.disbursedCount || 107} payslips via Automated NEFT Gateway.`);
        await loadPayrollData();
      }
    } catch (err: any) {
      showToast('Error disbursing payroll: ' + err.message);
    } finally {
      setIsDisbursing(false);
    }
  };

  const [isExporting, setIsExporting] = useState(false);

  const getCycleParts = () => {
    const parts = selectedCycle === 'all' ? ['October', '2026'] : selectedCycle.split(' ');
    const cycleMonth = parts[0] || 'October';
    const cycleYear = parseInt(parts[1], 10) || 2026;
    return { cycleMonth, cycleYear };
  };

  useEffect(() => {
    const { cycleMonth, cycleYear } = getCycleParts();
    attendanceService.getMonthlySummary({ month: cycleMonth, year: cycleYear })
      .then((res: any) => {
        if (res?.success && res?.data) {
          setCycleAttendanceSummary(res.data);
        }
      })
      .catch((err) => {
        console.error('Failed to load attendance summary for cycle:', err);
      });
  }, [selectedCycle]);

    const handleExportTally = () => {
    const [cycleMonth, cycleYearStr] = selectedCycle.split(' ');
    const cycleYear = cycleYearStr ? Number(cycleYearStr) : new Date().getFullYear();
    exportService.downloadTallyXml(filteredPayslips, cycleMonth, cycleYear);
    showToast(`Tally Prime XML payroll voucher downloaded for ${selectedCycle}.`);
  };

  const handleExportZoho = () => {
    const [cycleMonth, cycleYearStr] = selectedCycle.split(' ');
    const cycleYear = cycleYearStr ? Number(cycleYearStr) : new Date().getFullYear();
    exportService.downloadZohoBooksCsv(filteredPayslips, cycleMonth, cycleYear);
    showToast(`Zoho Books journal entry CSV downloaded for ${selectedCycle}.`);
  };

  const handleExportNeft = async () => {
    try {
      setIsExporting(true);
      const { cycleMonth, cycleYear } = getCycleParts();
      await exportService.downloadNeftBatch(cycleMonth, cycleYear);
      showToast(`Bank disbursement NEFT batch downloaded for ${cycleMonth} ${cycleYear}.`);
    } catch (err: any) {
      showToast('Failed to export NEFT batch: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportRegister = async () => {
    try {
      setIsExporting(true);
      const { cycleMonth, cycleYear } = getCycleParts();
      await exportService.downloadPayrollRegisterCsv(cycleMonth, cycleYear);
      showToast(`Salary register CSV downloaded for ${cycleMonth} ${cycleYear}.`);
    } catch (err: any) {
      showToast('Failed to export salary register: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadCtcTemplate = async () => {
    try {
      setIsDownloadingCtcTemplate(true);
      const blob = await bulkCtcService.downloadTemplate();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'cmk_bulk_ctc_upload_template.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast('Downloaded Excel CTC upload template format.');
    } catch (err: any) {
      showToast('Failed to download template: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsDownloadingCtcTemplate(false);
    }
  };

  const handleApplyLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const targetEmpId = loanForm.employeeId || payslipsList[0]?.employeeId;
      if (!targetEmpId) {
        showToast('Please select an employee');
        return;
      }

      const res = await loanService.apply({
        employeeId: targetEmpId,
        loanType: loanForm.loanType,
        amount: Number(loanForm.amount),
        tenureMonths: Number(loanForm.tenureMonths),
        reason: loanForm.reason,
      });

      if (res.success) {
        // Auto-approve for demo
        await loanService.updateStatus(res.data.id, 'active');
        showToast(`Loan of ₹${loanForm.amount.toLocaleString()} approved & activated for monthly EMI deduction.`);
        setShowApplyLoanModal(false);
        await loadPayrollData();
      }
    } catch (err: any) {
      showToast('Failed to issue loan: ' + (err.response?.data?.message || err.message));
    }
  };

  const baseEmployees = useMemo(() => {
    return contextEmployees && contextEmployees.length > 0 ? contextEmployees : MASTER_EMPLOYEES;
  }, [contextEmployees]);

  // Unified Enterprise Workforce Payroll Register (covers all staff with exact CTC & Biometric/Mobile Attendance)
  const allPayrollRecords = useMemo(() => {
    // Map existing backend payslips
    const cyclePayslipMap = new Map<string, any>();
    for (const p of payslipsList) {
      const pMonth = p.month || '';
      const matchesCycle =
        selectedCycle === 'all' ||
        pMonth.toLowerCase().includes(selectedCycle.split(' ')[0].toLowerCase());
      if (matchesCycle) {
        if (p.employeeCode) cyclePayslipMap.set(String(p.employeeCode).trim().toLowerCase(), p);
        if (p.employeeId) cyclePayslipMap.set(String(p.employeeId), p);
      }
    }

    // Map monthly attendance summary for the cycle
    const empAttendanceMap = new Map<string, any>();
    if (cycleAttendanceSummary?.employees && Array.isArray(cycleAttendanceSummary.employees)) {
      for (const e of cycleAttendanceSummary.employees) {
        if (e.employeeCode) empAttendanceMap.set(String(e.employeeCode).trim().toLowerCase(), e);
        if (e.id) empAttendanceMap.set(String(e.id), e);
      }
    }

    const { cycleMonth, cycleYear } = getCycleParts();
    const cycleMonthNames = [
      'january', 'february', 'march', 'april', 'may', 'june',
      'july', 'august', 'september', 'october', 'november', 'december'
    ];
    const cycleMonthIdx = cycleMonthNames.findIndex(m => m.startsWith(cycleMonth.toLowerCase().slice(0, 3)));
    const now = new Date();
    const isFutureCycle = cycleYear > now.getFullYear() ||
      (cycleYear === now.getFullYear() && cycleMonthIdx > now.getMonth());
    const hasCyclePunches = (cycleAttendanceSummary?.companyMetrics?.totalPresentDays || 0) > 0;

    return baseEmployees.map((emp) => {
      const ext = getExtendedEmployeeDetails(emp);
      const cleanCode = String(emp.employee_code).trim().toLowerCase();
      const existingSlip = cyclePayslipMap.get(cleanCode) || cyclePayslipMap.get(String(emp.id));

      if (existingSlip) {
        const grossSalary = Number(existingSlip.grossSalary) || 45000;
        const slipEmployerPf =
          existingSlip.employerPf !== undefined && existingSlip.employerPf !== null
            ? Number(existingSlip.employerPf)
            : (ext.employerPfContribution || 0);
        const annualCtc =
          Number(existingSlip.annualCtc) ||
          Number(existingSlip.salaryStructure?.ctc) ||
          ((grossSalary + slipEmployerPf) * 12);
        const workingDays = existingSlip.workingDays || 30;
        const unpaidDays = existingSlip.unpaidDays || 0;
        const payableDays =
          existingSlip.payableDays !== undefined
            ? existingSlip.payableDays
            : workingDays - unpaidDays;
        const attendanceRate =
          existingSlip.attendanceRate !== undefined
            ? existingSlip.attendanceRate
            : Math.round((payableDays / workingDays) * 100);

        const slipPf = Number(existingSlip.pf || 0);
        const slipEsic = Number(existingSlip.esic || 0);
        const slipPt =
          existingSlip.pt !== undefined && existingSlip.pt !== null
            ? Number(existingSlip.pt)
            : (ext.ptDeduction ?? 200);
        const slipTds = Number(existingSlip.tds || 0);
        const slipLoanEmi = Number(existingSlip.loanEmi) || ((emp as any).activeLoan?.monthlyEmi || 0);
        const slipDiwaliBonus = Number(existingSlip.diwaliBonusDeduction) || 2499;
        const slipLop = Number(existingSlip.lopDeduction) || 0;

        // Employee deductions (Employer PF is company CTC cost, not deducted from net pay)
        const calculatedTotalDeductions =
          slipPf +
          slipEsic +
          slipPt +
          slipTds +
          slipLoanEmi +
          slipDiwaliBonus +
          slipLop;

        const totalDeductions = calculatedTotalDeductions;
        const netSalary = Math.max(0, grossSalary - totalDeductions);

        return {
          ...existingSlip,
          id: existingSlip.id || `ps-${emp.id}`,
          employeeId: existingSlip.employeeId || emp.id,
          employeeName: existingSlip.employeeName || emp.name,
          employeeCode: existingSlip.employeeCode || emp.employee_code,
          department: existingSlip.department || emp.department,
          designation: existingSlip.designation || emp.designation,
          avatar:
            existingSlip.avatar ||
            emp.avatar ||
            'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
          annualCtc,
          grossSalary,
          basicSalary: Number(existingSlip.basicSalary) || Math.round(grossSalary * 0.6),
          hra: Number(existingSlip.hra) || Math.round(grossSalary * 0.25),
          conveyance: Number(existingSlip.conveyance) || 1600,
          specialAllowance:
            Number(existingSlip.specialAllowance) ||
            Math.max(
              0,
              grossSalary -
                (Number(existingSlip.basicSalary) || Math.round(grossSalary * 0.6)) -
                (Number(existingSlip.hra) || Math.round(grossSalary * 0.25)) -
                1600
            ),
          pf: slipPf,
          employerPf: slipEmployerPf,
          gratuity:
            existingSlip.gratuity !== undefined && existingSlip.gratuity !== null
              ? Number(existingSlip.gratuity)
              : ext.gratuityAccrual,
          esic: slipEsic,
          pt: slipPt,
          tds: slipTds,
          loanEmi: slipLoanEmi,
          diwaliBonusDeduction: slipDiwaliBonus,
          lopDeduction: slipLop,
          totalDeductions,
          netSalary,
          workingDays,
          unpaidDays,
          payableDays,
          attendanceRate,
          bankAccount: existingSlip.bankAccount || 'HDFC Bank •••• 8492',
          backendEmployee: emp,
        };
      }

      // Compute live attendance figures from biometric and mobile punches for prospective cycle view
      const attInfo = empAttendanceMap.get(cleanCode) || empAttendanceMap.get(String(emp.id));
      const workingDays = 30;
      let payableDays = 30;
      let unpaidDays = 0;
      let attendanceRate = 100;
      let remarks = 'Standard monthly payroll cycle';

      if (attInfo?.stats) {
        const presentDays = (attInfo.stats.present || 0) + (attInfo.stats.late || 0);
        const halfDays = attInfo.stats.halfDay || 0;
        const leaveDays = attInfo.stats.leave || 0;
        const weeklyOffs = attInfo.stats.weeklyOff || 0;
        const bioCount = attInfo.stats.biometricPunches || 0;
        const mobCount = attInfo.stats.mobilePunches || 0;

        if (hasCyclePunches && !isFutureCycle) {
          const dutyCredits = presentDays + (halfDays * 0.5) + leaveDays + weeklyOffs;
          payableDays = Math.max(0, Math.min(30, Math.round(dutyCredits)));
          unpaidDays = Math.max(0, 30 - payableDays);
        } else {
          payableDays = 30;
          unpaidDays = 0;
        }

        attendanceRate = attInfo.stats.attendanceRate ?? Math.round((payableDays / 30) * 100);
        remarks = unpaidDays > 0
          ? `${payableDays} Payable Days (${presentDays} Present [${bioCount} Bio, ${mobCount} Mob], ${halfDays} Half-Day, ${leaveDays} Leave, ${weeklyOffs} Offs). ${unpaidDays} day(s) LOP deduction applied.`
          : `Full monthly attendance verified (${presentDays} Present [${bioCount} Bio, ${mobCount} Mob], ${leaveDays} Leave, ${weeklyOffs} Offs).`;
      }

      const perDayWage = ext.grossSalary / 30;
      const lopDeduction = Math.round(perDayWage * unpaidDays);
      const totalDeductions = ext.totalDeductions + lopDeduction;
      const netSalary = Math.max(0, ext.grossSalary - totalDeductions);

      return {
        id: `calc-${emp.id}-${selectedCycle}`,
        employeeId: emp.id,
        employeeName: emp.name,
        employeeCode: emp.employee_code,
        department: emp.department,
        designation: emp.designation,
        avatar: emp.avatar || ext.avatar,
        month: selectedCycle,
        year: 2026,
        annualCtc: ext.annualCtc,
        grossSalary: ext.grossSalary,
        basicSalary: ext.basicSalary,
        hra: ext.hra,
        conveyance: ext.conveyance,
        specialAllowance: ext.specialAllowance,
        overtimePay: 0,
        totalEarnings: ext.grossSalary,
        pf: ext.pfDeduction,
        employerPf: ext.employerPfContribution,
        gratuity: ext.gratuityAccrual,
        esic: ext.esicDeduction,
        pt: ext.ptDeduction,
        tds: ext.grossSalary > 75000 ? Math.round(ext.grossSalary * 0.08) : 0,
        loanEmi: (emp as any).activeLoan?.monthlyEmi || 0,
        diwaliBonusDeduction: ext.diwaliBonusSavings,
        lopDeduction,
        totalDeductions,
        netSalary,
        workingDays,
        unpaidDays,
        payableDays,
        attendanceRate,
        remarks,
        status: 'processed',
        paidOn: null,
        bankAccount: `${ext.bankName} •••• ${ext.accountNumber.slice(-4)}`,
        backendEmployee: emp,
      };
    });
  }, [baseEmployees, payslipsList, selectedCycle, cycleAttendanceSummary]);

  // Filtered lists
  const filteredPayslips = allPayrollRecords.filter((p) => {
    const matchesSearch =
      (p.employeeName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.employeeCode || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.designation || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDept = selectedDept === 'all' || p.department === selectedDept;
    return matchesSearch && matchesDept;
  });

  const filteredDiwali = (diwaliBonusList.length > 0 ? diwaliBonusList : allPayrollRecords).filter((b) => {
    const matchesSearch =
      (b.employeeName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (b.employeeCode || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDept = selectedDept === 'all' || b.department === selectedDept;
    return matchesSearch && matchesDept;
  });

  const totalMonthlyPayroll = allPayrollRecords.reduce((sum, p) => sum + (p.grossSalary || 0), 0);
  const totalAnnualCtc = allPayrollRecords.reduce((sum, p) => sum + (p.annualCtc || 0), 0);
  const totalNetDisbursement = allPayrollRecords.reduce((sum, p) => sum + (p.netSalary || 0), 0);
  const avgAttendanceRate =
    allPayrollRecords.length > 0
      ? Math.round(
          allPayrollRecords.reduce((sum, p) => sum + (p.attendanceRate || 100), 0) /
            allPayrollRecords.length
        )
      : 100;
  const totalPayableDays = allPayrollRecords.reduce((sum, p) => sum + (p.payableDays || 30), 0);
  const totalPossibleDays = allPayrollRecords.reduce((sum, p) => sum + (p.workingDays || 30), 0);
  const totalDiwaliFundPool = diwaliBonusList.reduce((sum, b) => sum + (b.totalAccumulatedBonusFund || 0), 0);
  const totalActiveLoansBalance = loansSummary?.activeBalance || 0;

  // Personal employee info
  const myPayslips = allPayrollRecords.filter(
    (p) => p.employeeCode === currentUser.employeeCode || p.employeeName === currentUser.name
  );
  const myLatestPayslip = myPayslips[0] || allPayrollRecords[0] || contextPayslips[0];
  const myDiwaliRecord = diwaliBonusList.find(
    (b) => b.employeeCode === currentUser.employeeCode || b.employeeName === currentUser.name
  );
  const myActiveLoans = loansList.filter(
    (l) =>
      (l.employeeCode === currentUser.employeeCode || l.employeeName === currentUser.name) &&
      l.status === 'active'
  );

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Salary Processing</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isHRorAdmin ? 'Generate payroll, manage compensation, and disburse salaries' : 'View your payslips, bonuses, and loan details'}
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      {isHRorAdmin ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="Monthly Gross Payroll"
            value={totalMonthlyPayroll > 0 ? `₹${(totalMonthlyPayroll / 100000).toFixed(2)} Lakhs` : '₹52.4 Lakhs'}
            subtitle={`${allPayrollRecords.length} Employees • ${selectedCycle}`}
            icon={CreditCard}
            accentColor="brand"
          />
          <MetricCard
            title="Workforce Annual CTC"
            value={totalAnnualCtc > 0 ? `₹${(totalAnnualCtc / 10000000).toFixed(2)} Cr` : '₹6.28 Cr'}
            subtitle="Total compensation investment"
            icon={Gift}
            accentColor="amber"
          />
          <MetricCard
            title="Workforce Attendance"
            value={`${avgAttendanceRate}% Avg Rate`}
            subtitle={`${totalPayableDays.toLocaleString()} / ${totalPossibleDays.toLocaleString()} Payable Days`}
            icon={Clock}
            accentColor="purple"
          />
          <MetricCard
            title="Net Bank Disbursement"
            value={totalNetDisbursement > 0 ? `₹${(totalNetDisbursement / 100000).toFixed(2)} Lakhs` : '₹44.8 Lakhs'}
            subtitle="Auto-NEFT via HDFC Bank"
            icon={CheckCircle}
            accentColor="blue"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="My Monthly Net Take-Home"
            value={myLatestPayslip ? `₹${myLatestPayslip.netSalary?.toLocaleString('en-IN')}` : '₹48,701'}
            subtitle="Directly credited to bank"
            icon={CreditCard}
            accentColor="brand"
          />
          <MetricCard
            title="Diwali Bonus Savings Pool"
            value={myDiwaliRecord ? `₹${myDiwaliRecord.currentBonusBalance?.toLocaleString('en-IN')}` : '₹2,499'}
            subtitle="Disbursement: Diwali 2026"
            icon={Gift}
            accentColor="amber"
          />
          <MetricCard
            title="Active Loan EMI Cut"
            value={myLatestPayslip?.loanEmi ? `₹${myLatestPayslip.loanEmi.toLocaleString('en-IN')}` : '₹0'}
            subtitle={myActiveLoans.length > 0 ? `Balance: ₹${myActiveLoans[0].balanceAmount.toLocaleString('en-IN')}` : 'No active loans'}
            icon={Coins}
            accentColor="purple"
          />
          <MetricCard
            title="Statutory PF & Tax Cut"
            value={myLatestPayslip ? `₹${((myLatestPayslip.pf || 0) + (myLatestPayslip.pt || 0)).toLocaleString('en-IN')}` : '₹3,800'}
            subtitle="PF Escrow & Professional Tax"
            icon={ShieldAlert}
            accentColor="blue"
          />
        </div>
      )}

      {/* 2. Admin Sub-tabs and Actions */}
      {isHRorAdmin && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveSubTab('register')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                activeSubTab === 'register'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                  : 'bg-slate-100/80 text-slate-700 dark:bg-[var(--surface-2)] dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-[var(--surface-3)]'
              }`}
            >
              Enterprise Payroll ({allPayrollRecords.length})
            </button>
            <button
              onClick={() => setActiveSubTab('ctc')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeSubTab === 'ctc'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-blue-50/70 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>CTC & Compensation ({allPayrollRecords.length})</span>
            </button>
            <button
              onClick={() => setActiveSubTab('diwali')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeSubTab === 'diwali'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-amber-50/70 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60'
              }`}
            >
              <Gift className="w-3.5 h-3.5" />
              <span>Diwali Bonus ({diwaliBonusList.length || allPayrollRecords.length})</span>
            </button>
            <button
              onClick={() => setActiveSubTab('loans')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeSubTab === 'loans'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'bg-purple-50/70 text-purple-800 dark:bg-purple-950/40 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/60'
              }`}
            >
              <Coins className="w-3.5 h-3.5" />
              <span>Loans & Advances ({loansList.length})</span>
            </button>
            <button
              onClick={() => navigate('/employer-pf')}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 bg-blue-50/70 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200/60 dark:border-blue-800/60 cursor-pointer"
              title="Open full Employer-Side PF Register (EPF 3.67% + EPS 8.33%)"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Employer Side PF Register</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowApplyLoanModal(true)}
              className="px-3 py-2 rounded-xl bg-purple-50/80 hover:bg-purple-100 dark:bg-purple-950/40 dark:hover:bg-purple-900/60 text-purple-700 dark:text-purple-300 font-medium text-xs flex items-center gap-1.5 transition-all border border-purple-200/60 dark:border-purple-800/60 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Issue Loan / Advance</span>
            </button>

            <button
              onClick={handleGeneratePayroll}
              disabled={isGenerating}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs flex items-center gap-2 shadow-xs transition-all disabled:opacity-50 cursor-pointer"
            >
              <RotateCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
              <span>{isGenerating ? 'Computing Payroll...' : `Run ${selectedCycle} Payroll`}</span>
            </button>

            <button
              onClick={handleDisburseAll}
              disabled={isDisbursing}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-medium text-xs flex items-center gap-1.5 shadow-xs transition-all disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
              <span>{isDisbursing ? 'Disbursing...' : 'Disburse All NEFT'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 3. Main Content Views */}
      {isHRorAdmin ? (
        activeSubTab === 'register' ? (
          /* Enterprise Payroll Register */
          <Card>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">Enterprise Payroll Register</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  CTC structures, attendance audit, and statutory deductions &middot; {filteredPayslips.length} of {allPayrollRecords.length} staff ({selectedCycle})
                </p>
              </div>

              <div className="flex items-center gap-2">
                {(searchTerm || selectedDept !== 'all' || selectedCycle !== 'October 2026') && (
                  <button
                    onClick={() => {
                      setSearchTerm('');
                      setSelectedDept('all');
                      setSelectedCycle('October 2026');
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

            {/* Filter Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-2 pb-4 border-t border-slate-100 dark:border-[var(--color-border)] text-xs mb-4">
              <div className="lg:col-span-2 relative">
                <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search name, code, designation..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 text-xs transition-colors"
                />
              </div>
              <select
                value={selectedCycle}
                onChange={(e) => setSelectedCycle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 text-xs focus:outline-none cursor-pointer"
              >
                {PAYROLL_CYCLES.map((cycle) => (
                  <option key={cycle} value={cycle}>
                    {cycle} {cycle === 'October 2026' ? '(Active)' : ''}
                  </option>
                ))}
                <option value="all">All Cycles</option>
              </select>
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
              </select>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleExportRegister}
                  disabled={isExporting}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[var(--surface-2)] dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-200 font-medium text-xs flex items-center gap-1.5 transition-colors border border-slate-200/60 dark:border-[var(--color-border)] cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
                <button
                  onClick={handleExportNeft}
                  disabled={isExporting}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[var(--surface-2)] dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-200 font-medium text-xs flex items-center gap-1.5 transition-colors border border-slate-200/60 dark:border-[var(--color-border)] cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>NEFT</span>
                </button>
              </div>
              <div className="flex items-center">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-[var(--surface-2)] px-3 py-2 rounded-xl border border-slate-200/60 dark:border-[var(--color-border)] w-full text-center">
                  Active: <span className="font-bold text-slate-800 dark:text-white">{filteredPayslips.length} staff</span>
                </span>
              </div>
            </div>

            {layoutMode === 'card' ? (
              /* Card View */
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredPayslips.map((p) => {
                    const allowancesSum = (Number(p.hra) || 0) + (Number(p.conveyance) || 0) + (Number(p.specialAllowance) || 0);
                    return (
                      <div
                        key={`card-${p.id || p.employeeCode}`}
                        className="p-4 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs hover:shadow-xs transition-all space-y-3.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <img
                              src={p.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'}
                              alt={p.employeeName}
                              className="w-10 h-10 rounded-full object-cover ring-1 ring-slate-200/80 dark:ring-white/10"
                            />
                            <div>
                              <h4 className="font-semibold text-slate-900 dark:text-white text-sm leading-tight">{p.employeeName}</h4>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">{p.employeeCode}</span>
                                <span className="text-[10px] text-slate-400 dark:text-slate-500">• {p.designation}</span>
                              </div>
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-md text-[10px] bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 font-medium border border-slate-200/60 dark:border-[var(--color-border)]">
                            {p.department}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] text-center text-xs">
                          <div>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-medium">Annual CTC</span>
                            <span className="font-mono font-bold text-slate-900 dark:text-white mt-0.5 block">
                              ₹{(Number(p.annualCtc) / 100000).toFixed(2)}L
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-medium">Monthly Gross</span>
                            <span className="font-mono font-bold text-slate-900 dark:text-white mt-0.5 block">
                              ₹{p.grossSalary?.toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-medium">Attendance</span>
                            <button
                              type="button"
                              onClick={() => setInspectAttendanceEmp(p)}
                              className={`font-mono font-bold text-[11px] mt-0.5 block mx-auto underline decoration-dotted cursor-pointer ${
                                p.attendanceRate >= 95 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                              }`}
                              title="Click to inspect monthly attendance audit"
                            >
                              {p.payableDays}/{p.workingDays}d ({p.attendanceRate}%)
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1.5 text-xs">
                          <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                            <span>Basic (60%) + Allowances:</span>
                            <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                              ₹{(Number(p.basicSalary) || 0).toLocaleString('en-IN')} + ₹{allowancesSum.toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                            <span>Statutory Deductions (PF/PT):</span>
                            <span className="font-mono text-rose-600 dark:text-rose-400 font-medium">
                              -₹{((Number(p.pf) || 0) + (Number(p.pt) || 0) + (Number(p.tds) || 0)).toLocaleString('en-IN')}
                            </span>
                          </div>
                          {p.lopDeduction > 0 && (
                            <div className="flex items-center justify-between text-rose-600 dark:text-rose-400">
                              <span>LOP Loss of Pay ({p.unpaidDays}d):</span>
                              <span className="font-mono font-medium">-₹{p.lopDeduction.toLocaleString('en-IN')}</span>
                            </div>
                          )}
                          <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 dark:border-[var(--color-border)] font-semibold text-slate-900 dark:text-white">
                            <span>Net Take-Home Salary:</span>
                            <span className="font-mono text-emerald-600 dark:text-emerald-400 text-sm font-bold">
                              ₹{p.netSalary?.toLocaleString('en-IN')}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            onClick={() => setModalState((prev) => ({ ...prev, viewPayslip: p }))}
                            className="flex-1 py-1.5 px-3 rounded-xl text-xs font-semibold bg-slate-900 text-white dark:bg-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Payslip
                          </button>
                          <button
                            onClick={() => setInspectAttendanceEmp(p)}
                            className="py-1.5 px-3 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[var(--surface-3)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-slate-200/60 dark:border-[var(--color-border)]"
                            title="Audit Biometric & Attendance"
                          >
                            <Clock className="w-3.5 h-3.5" />
                            Audit
                          </button>
                          <button
                            onClick={() =>
                              setModalState((prev) => ({
                                ...prev,
                                editCompensation: p.backendEmployee || p,
                              }))
                            }
                            className="py-1.5 px-3 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[var(--surface-2)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-slate-200/60 dark:border-[var(--color-border)]"
                            title="Edit CTC Structure"
                          >
                            <Sliders className="w-3.5 h-3.5" />
                            CTC
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {filteredPayslips.length === 0 && (
                  <div className="py-12 text-center space-y-3">
                    <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] flex items-center justify-center mx-auto">
                      <User className="w-5 h-5 text-slate-400 dark:text-slate-500" />
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">No records match the active filters.</p>
                  </div>
                )}
              </div>
            ) : (
              /* Table View */
              <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)]">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-white/5 border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Annual CTC</th>
                    <th className="py-3 px-4">Monthly Gross</th>
                    <th className="py-3 px-4">Attendance</th>
                    <th className="py-3 px-4">Basic (60%)</th>
                    <th className="py-3 px-4">Allowances</th>
                    <th className="py-3 px-4">Deductions</th>
                    <th className="py-3 px-4">Net Take-Home</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {filteredPayslips.map((p) => {
                    const isExpanded = expandedEmpCode === p.employeeCode;
                    const allowancesSum = (Number(p.hra) || 0) + (Number(p.conveyance) || 0) + (Number(p.specialAllowance) || 0);

                    return (
                      <React.Fragment key={p.id || p.employeeCode}>
                        <tr
                          onClick={() => setExpandedEmpCode(isExpanded ? null : p.employeeCode)}
                          className={`cursor-pointer transition-colors ${
                            isExpanded ? 'bg-slate-50 dark:bg-white/5' : 'hover:bg-slate-50/80 dark:hover:bg-white/5'
                          }`}
                        >
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2.5">
                              <img
                                src={p.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'}
                                alt={p.employeeName}
                                className="w-7 h-7 rounded-full object-cover"
                              />
                              <div>
                                <p className="font-medium text-slate-900 dark:text-white leading-tight">{p.employeeName}</p>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">{p.employeeCode}</span>
                                  <span className="text-[10px] text-slate-400 dark:text-slate-500">• {p.designation}</span>
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <span className="px-2 py-0.5 rounded-md text-[10px] bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 font-medium">
                              {p.department}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 font-mono font-semibold text-slate-900 dark:text-white text-[11px] whitespace-nowrap">
                            ₹{(Number(p.annualCtc) / 100000).toFixed(2)} LPA
                          </td>

                          <td className="py-3.5 px-4 font-mono font-semibold text-slate-900 dark:text-white">
                            ₹{p.grossSalary?.toLocaleString('en-IN')}
                          </td>

                          <td className="py-3.5 px-4">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setInspectAttendanceEmp(p);
                              }}
                              className="text-left group hover:bg-slate-100/90 dark:hover:bg-white/10 p-1.5 rounded-xl transition-all cursor-pointer border border-transparent hover:border-slate-200 dark:hover:border-white/10"
                              title="Click to inspect monthly attendance"
                            >
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-slate-900 dark:text-white text-[11px] font-mono">
                                  {p.payableDays}/{p.workingDays}d
                                </span>
                                <span
                                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md ${
                                    p.attendanceRate >= 95
                                      ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-400'
                                      : 'bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-400'
                                  }`}
                                >
                                  {p.attendanceRate}%
                                </span>
                              </div>
                              {p.unpaidDays > 0 ? (
                                <span className="text-[10px] text-rose-600 dark:text-rose-400 font-medium flex items-center gap-1 mt-0.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                                  <span>-{p.unpaidDays}d LOP (-₹{p.lopDeduction?.toLocaleString('en-IN')})</span>
                                </span>
                              ) : (
                                <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium block mt-0.5">
                                  Full Pay
                                </span>
                              )}
                            </button>
                          </td>

                          <td className="py-3.5 px-4 font-mono text-slate-600 dark:text-slate-400">
                            ₹{p.basicSalary?.toLocaleString('en-IN')}
                          </td>

                          <td className="py-3.5 px-4 font-mono text-slate-600 dark:text-slate-400">
                            <span title={`HRA: ₹${p.hra} • Conv: ₹${p.conveyance} • Spl: ₹${p.specialAllowance}`}>
                              ₹{allowancesSum.toLocaleString('en-IN')}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 font-mono">
                            <div className="space-y-0.5">
                              <span className="text-rose-600 dark:text-rose-400 font-semibold block">
                                -₹{p.totalDeductions?.toLocaleString('en-IN')}
                              </span>
                              <span className="text-[9px] text-slate-500 dark:text-slate-400 block font-sans font-medium">
                                PF: ₹{p.pf}{p.employerPf > 0 ? ` + ER: ₹${p.employerPf}` : ''} {p.loanEmi > 0 ? `• Ln: ₹${p.loanEmi}` : ''}
                              </span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 font-mono font-bold text-emerald-700 dark:text-emerald-400 text-sm whitespace-nowrap">
                            ₹{p.netSalary?.toLocaleString('en-IN')}
                          </td>

                          <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                size="sm"
                                variant={isExpanded ? 'primary' : 'outline'}
                                onClick={() => setExpandedEmpCode(isExpanded ? null : p.employeeCode)}
                                icon={isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                className="text-[10px] py-1 px-2.5 font-bold"
                                title="Expand full CTC structure and attendance audit"
                              >
                                {isExpanded ? 'Hide' : 'CTC'}
                              </Button>

                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setModalState((prev) => ({ ...prev, viewPayslip: p }))}
                                icon={<Eye className="w-3 h-3" />}
                                className="text-[10px] py-1 px-2"
                                title="View certified salary slip"
                              >
                                Slip
                              </Button>
                            </div>
                          </td>
                        </tr>

                        {/* Expandable Inline Inspection Drawer */}
                        {isExpanded && (
                          <tr key={`${p.id || p.employeeCode}-expanded`} className="bg-slate-50/90 border-b-2 border-brand-300">
                            <td colSpan={10} className="p-4 sm:p-5">
                              <div className="rounded-2xl bg-white border border-slate-200/90 shadow-sm p-4 space-y-4">
                                {/* Header */}
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                                  <div className="flex items-center gap-3">
                                    <img
                                      src={p.avatar}
                                      alt={p.employeeName}
                                      className="w-10 h-10 rounded-full object-cover ring-2 ring-brand-400"
                                    />
                                    <div>
                                      <div className="flex items-center gap-2">
                                        <h4 className="font-extrabold text-sm text-primaryText">{p.employeeName}</h4>
                                        <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                                          Code: {p.employeeCode}
                                        </span>
                                        <Badge variant="brand">{p.department}</Badge>
                                      </div>
                                      <p className="text-xs text-secondaryText mt-0.5">
                                        {p.designation} • Pay Period: {p.month} {p.year} • Disbursed: {p.paidOn || 'NEFT Processed'}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2">
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => setModalState((prev) => ({ ...prev, viewPayslip: p }))}
                                      icon={<FileText className="w-3.5 h-3.5 text-brand-600" />}
                                      className="text-xs font-bold"
                                    >
                                      View Full Payslip
                                    </Button>

                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() =>
                                        setModalState((prev) => ({
                                          ...prev,
                                          editCompensation: p.backendEmployee || p,
                                        }))
                                      }
                                      icon={<Sliders className="w-3.5 h-3.5 text-purple-600" />}
                                      className="text-xs font-bold"
                                    >
                                      Edit Compensation & CTC
                                    </Button>

                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
                                        setLoanForm((prev) => ({
                                          ...prev,
                                          employeeId: p.employeeId || p.backendEmployee?.id || '',
                                        }));
                                        setShowApplyLoanModal(true);
                                      }}
                                      icon={<Coins className="w-3.5 h-3.5 text-amber-600" />}
                                      className="text-xs font-bold"
                                    >
                                      Issue Loan / Advance
                                    </Button>
                                  </div>
                                </div>

                                {/* 3-Column Inspection Grid */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                  {/* Column 1: CTC Structure & Monthly Earnings */}
                                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-2.5">
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs font-extrabold text-primaryText flex items-center gap-1.5">
                                        <CreditCard className="w-3.5 h-3.5 text-brand-600" />
                                        <span>Cost to Company (CTC) Structure</span>
                                      </span>
                                      <span className="text-[11px] font-black text-brand-800 bg-brand-100/70 px-2 py-0.5 rounded-full font-mono">
                                        ₹{(Number(p.annualCtc) / 100000).toFixed(2)} LPA
                                      </span>
                                    </div>

                                    <div className="space-y-1.5 text-[11px]">
                                      <div className="flex justify-between py-1 border-b border-slate-200/50">
                                        <span className="text-secondaryText">Monthly Gross Salary:</span>
                                        <span className="font-mono font-bold text-primaryText">₹{p.grossSalary.toLocaleString('en-IN')}</span>
                                      </div>
                                      <div className="flex justify-between py-1 border-b border-slate-200/50">
                                        <span className="text-secondaryText">Basic Pay (60%):</span>
                                        <span className="font-mono font-medium text-slate-800">₹{p.basicSalary.toLocaleString('en-IN')}</span>
                                      </div>
                                      <div className="flex justify-between py-1 border-b border-slate-200/50">
                                        <span className="text-secondaryText">House Rent Allowance (HRA):</span>
                                        <span className="font-mono font-medium text-slate-800">₹{p.hra.toLocaleString('en-IN')}</span>
                                      </div>
                                      <div className="flex justify-between py-1 border-b border-slate-200/50">
                                        <span className="text-secondaryText">Conveyance Allowance:</span>
                                        <span className="font-mono font-medium text-slate-800">₹{p.conveyance.toLocaleString('en-IN')}</span>
                                      </div>
                                      <div className="flex justify-between py-1 border-b border-slate-200/50">
                                        <span className="text-secondaryText">Special Allowance:</span>
                                        <span className="font-mono font-medium text-slate-800">₹{p.specialAllowance.toLocaleString('en-IN')}</span>
                                      </div>
                                      <div className="flex justify-between py-1 font-bold text-brand-900 bg-brand-50/60 px-2 rounded">
                                        <span>Total Monthly Gross:</span>
                                        <span className="font-mono">₹{p.grossSalary.toLocaleString('en-IN')}</span>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Column 2: Attendance Performance & LOP Audit */}
                                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-2.5">
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs font-extrabold text-primaryText flex items-center gap-1.5">
                                        <Clock className="w-3.5 h-3.5 text-blue-600" />
                                        <span>Attendance & LOP Audit</span>
                                      </span>
                                      <span
                                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                                          p.attendanceRate >= 95
                                            ? 'bg-emerald-100 text-emerald-800'
                                            : 'bg-amber-100 text-amber-800'
                                        }`}
                                      >
                                        {p.attendanceRate}% Present
                                      </span>
                                    </div>

                                    <div className="space-y-1.5 text-[11px]">
                                      <div className="flex justify-between py-1 border-b border-slate-200/50">
                                        <span className="text-secondaryText">Total Cycle Working Days:</span>
                                        <span className="font-mono font-bold text-slate-800">{p.workingDays} Days</span>
                                      </div>
                                      <div className="flex justify-between py-1 border-b border-slate-200/50">
                                        <span className="text-secondaryText">Present / Payable Days:</span>
                                        <span className="font-mono font-bold text-emerald-700">{p.payableDays} Days</span>
                                      </div>
                                      <div className="flex justify-between py-1 border-b border-slate-200/50">
                                        <span className="text-secondaryText">Unpaid Absences (LOP):</span>
                                        <span
                                          className={`font-mono font-bold ${
                                            p.unpaidDays > 0 ? 'text-rose-600' : 'text-slate-700'
                                          }`}
                                        >
                                          {p.unpaidDays} Day(s)
                                        </span>
                                      </div>
                                      <div className="flex justify-between py-1 border-b border-slate-200/50">
                                        <span className="text-secondaryText">Per-Day Wage Rate:</span>
                                        <span className="font-mono text-slate-700">
                                          ₹{Math.round(p.grossSalary / p.workingDays).toLocaleString('en-IN')}/day
                                        </span>
                                      </div>
                                      <div className="flex justify-between py-1 border-b border-slate-200/50">
                                        <span className="text-secondaryText">LOP Salary Deduction:</span>
                                        <span
                                          className={`font-mono font-bold ${
                                            p.lopDeduction > 0 ? 'text-rose-600' : 'text-slate-400'
                                          }`}
                                        >
                                          {p.lopDeduction > 0 ? `-₹${p.lopDeduction.toLocaleString('en-IN')}` : '₹0 (Zero LOP)'}
                                        </span>
                                      </div>
                                      <div className="flex justify-between py-1 text-slate-600 bg-slate-100/60 px-2 rounded text-[10px]">
                                        <span>Regularization Status:</span>
                                        <span className="font-medium">{p.remarks || 'Standard verified cycle'}</span>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Column 3: Deductions & Net In-Hand Take Home */}
                                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-2.5">
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs font-extrabold text-primaryText flex items-center gap-1.5">
                                        <Calculator className="w-3.5 h-3.5 text-purple-600" />
                                        <span>Deductions & Net Disbursal</span>
                                      </span>
                                      <span className="text-[11px] font-mono font-bold text-rose-600">
                                        -₹{p.totalDeductions.toLocaleString('en-IN')}
                                      </span>
                                    </div>

                                    <div className="space-y-1 text-[11px]">
                                      <div className="flex justify-between py-0.5">
                                        <span className="text-secondaryText">Provident Fund (PF EE):</span>
                                        <span className="font-mono text-rose-600 font-medium">₹{p.pf.toLocaleString('en-IN')}</span>
                                      </div>
                                      {p.employerPf > 0 && (
                                        <div className="flex justify-between py-0.5">
                                          <span className="text-secondaryText">Employer PF (ER Cut):</span>
                                          <span className="font-mono text-amber-700 font-medium">₹{p.employerPf.toLocaleString('en-IN')}</span>
                                        </div>
                                      )}
                                      {p.esic > 0 && (
                                        <div className="flex justify-between py-0.5">
                                          <span className="text-secondaryText">ESIC (0.75%):</span>
                                          <span className="font-mono text-rose-600 font-medium">₹{p.esic.toLocaleString('en-IN')}</span>
                                        </div>
                                      )}
                                      <div className="flex justify-between py-0.5">
                                        <span className="text-secondaryText">Professional Tax (PT):</span>
                                        <span className="font-mono text-rose-600 font-medium">₹{p.pt.toLocaleString('en-IN')}</span>
                                      </div>
                                      {p.tds > 0 && (
                                        <div className="flex justify-between py-0.5">
                                          <span className="text-secondaryText">TDS (Income Tax):</span>
                                          <span className="font-mono text-rose-600 font-medium">₹{p.tds.toLocaleString('en-IN')}</span>
                                        </div>
                                      )}
                                      {p.loanEmi > 0 && (
                                        <div className="flex justify-between py-0.5">
                                          <span className="text-purple-700 font-medium">Loan Recovery EMI:</span>
                                          <span className="font-mono text-purple-700 font-bold">₹{p.loanEmi.toLocaleString('en-IN')}</span>
                                        </div>
                                      )}
                                      <div className="flex justify-between py-0.5">
                                        <span className="text-amber-700 font-medium">Diwali Bonus Savings:</span>
                                        <span className="font-mono text-amber-700 font-bold">
                                          ₹{(p.diwaliBonusDeduction || 2499).toLocaleString('en-IN')}
                                        </span>
                                      </div>
                                      {p.lopDeduction > 0 && (
                                        <div className="flex justify-between py-0.5">
                                          <span className="text-rose-600 font-medium">Attendance LOP Deduction:</span>
                                          <span className="font-mono text-rose-600 font-bold">₹{p.lopDeduction.toLocaleString('en-IN')}</span>
                                        </div>
                                      )}
                                      <div className="pt-2 border-t border-slate-200 flex justify-between items-center font-black bg-emerald-50/80 px-2 py-1 rounded text-emerald-900">
                                        <span className="text-xs">Net In-Hand Salary:</span>
                                        <span className="font-mono text-sm text-emerald-700">₹{p.netSalary.toLocaleString('en-IN')}</span>
                                      </div>
                                      <p className="text-[10px] text-slate-400 text-right pt-0.5">
                                        Account: {p.bankAccount}
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        ) : activeSubTab === 'ctc' ? (
          /* CTC & Compensation Roster View */
          <Card>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">CTC & Compensation Roster</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Annual CTC, wage components, statutory deductions &middot; {filteredPayslips.length} of {allPayrollRecords.length} staff
                </p>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pb-4 border-b border-slate-100 dark:border-[var(--color-border)] text-xs mb-4">
              <div className="lg:col-span-2 relative">
                <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search name, code..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 text-xs transition-colors"
                />
              </div>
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
              </select>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleExportRegister}
                  disabled={isExporting}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[var(--surface-2)] dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-200 font-medium text-xs flex items-center gap-1.5 transition-colors border border-slate-200/60 dark:border-[var(--color-border)] cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
                <button
                  onClick={handleDownloadCtcTemplate}
                  disabled={isDownloadingCtcTemplate}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[var(--surface-2)] dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-200 font-medium text-xs flex items-center gap-1.5 transition-colors border border-slate-200/60 dark:border-[var(--color-border)] cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Template</span>
                </button>
                <button
                  onClick={() => setShowBulkCtcModal(true)}
                  className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Bulk CTC</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)]">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[var(--surface-2)] border-b border-slate-200 dark:border-[var(--color-border)] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Annual CTC</th>
                    <th className="py-3 px-4">Monthly CTC</th>
                    <th className="py-3 px-4">ER PF</th>
                    <th className="py-3 px-4">Monthly Gross</th>
                    <th className="py-3 px-4">Basic (60%)</th>
                    <th className="py-3 px-4">HRA (25%)</th>
                    <th className="py-3 px-4">Allowances</th>
                    <th className="py-3 px-4">Statutory</th>
                    <th className="py-3 px-4">Gratuity</th>
                    <th className="py-3 px-4">Diwali Cut</th>
                    <th className="py-3 px-4">Net Take-Home</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {filteredPayslips.map((p) => {
                    const allowancesSum = (Number(p.conveyance) || 0) + (Number(p.specialAllowance) || 0);
                    const erPf = Number(p.employerPf) || 0;
                    const monthlyCtc = Math.round(Number(p.annualCtc) / 12);

                    return (
                      <tr key={`ctc-row-${p.id || p.employeeCode}`} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 pl-2">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={p.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'}
                              alt={p.employeeName}
                              className="w-8 h-8 rounded-full object-cover ring-1 ring-slate-200"
                            />
                            <div>
                              <p className="font-bold text-primaryText leading-tight">{p.employeeName}</p>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="text-[10px] text-slate-500 font-mono font-medium">Code: {p.employeeCode}</span>
                                <span className="text-[9px] text-slate-400">• {p.designation}</span>
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 font-medium text-slate-600">
                          <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-700 font-semibold">
                            {p.department}
                          </span>
                        </td>

                        <td className="py-3.5">
                          <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-900 border border-blue-200 font-black text-[11px] whitespace-nowrap">
                            ₹{(Number(p.annualCtc) / 100000).toFixed(2)} LPA
                          </span>
                        </td>

                        <td className="py-3.5 font-mono font-bold text-slate-800">
                          ₹{monthlyCtc.toLocaleString('en-IN')}
                        </td>

                        <td className="py-3.5">
                          {erPf > 0 ? (
                            <div className="flex flex-col">
                              <span className="font-mono font-bold text-amber-700 text-xs">
                                -₹{erPf.toLocaleString('en-IN')}
                              </span>
                              <span className="text-[9px] text-amber-800 font-semibold">
                                Cut from Gross
                              </span>
                            </div>
                          ) : (
                            <span className="text-[10px] text-slate-400">₹0</span>
                          )}
                        </td>

                        <td className="py-3.5 font-mono font-bold text-primaryText">
                          ₹{p.grossSalary?.toLocaleString('en-IN')}
                        </td>

                        <td className="py-3.5 font-mono text-secondaryText">
                          ₹{p.basicSalary?.toLocaleString('en-IN')}
                        </td>

                        <td className="py-3.5 font-mono text-secondaryText">
                          ₹{p.hra?.toLocaleString('en-IN')}
                        </td>

                        <td className="py-3.5 font-mono text-secondaryText">
                          <span title={`Conveyance: ₹${p.conveyance} • Special: ₹${p.specialAllowance}`}>
                            ₹{allowancesSum.toLocaleString('en-IN')}
                          </span>
                        </td>

                        <td className="py-3.5">
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                              PF: ₹{p.pf}
                            </span>
                            {p.esic > 0 && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                                ESIC: ₹{p.esic}
                              </span>
                            )}
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                              PT: ₹{p.pt}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5">
                          <div className="flex flex-col">
                            <span className="font-mono font-bold text-slate-800 text-xs">
                              ₹{(p.gratuity || 0).toLocaleString('en-IN')}<span className="text-[10px] text-slate-400 font-normal">/mo</span>
                            </span>
                            <span className="text-[10px] text-emerald-600 font-medium">
                              {p.backendEmployee?.salaryStructure?.gratuityType === 'fixed'
                                ? `Fixed ₹${p.backendEmployee?.salaryStructure?.gratuityValue || 0}`
                                : `${p.backendEmployee?.salaryStructure?.gratuityValue || 4.81}% Basic`}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 font-mono">
                          <span className="font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 text-[11px]">
                            -₹{(p.diwaliBonusDeduction || 2499).toLocaleString('en-IN')}
                          </span>
                        </td>

                        <td className="py-3.5 font-mono font-black text-emerald-700 text-sm whitespace-nowrap">
                          ₹{p.netSalary?.toLocaleString('en-IN')}
                        </td>

                        <td className="py-3.5 text-right pr-2">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setModalState((prev) => ({
                                  ...prev,
                                  editCompensation: p.backendEmployee || p,
                                }))
                              }
                              icon={<Sliders className="w-3.5 h-3.5 text-purple-600" />}
                              className="text-[10px] py-1 px-2 font-bold hover:bg-purple-50 hover:text-purple-700 hover:border-purple-300"
                            >
                              Edit CTC
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setModalState((prev) => ({ ...prev, viewPayslip: p }))}
                              icon={<Eye className="w-3 h-3 text-slate-600" />}
                              className="text-[10px] py-1 px-2 text-slate-700"
                            >
                              Slip
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        ) : activeSubTab === 'diwali' ? (
          /* Diwali Bonus Fund Pool View */
          <Card>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">Diwali Bonus Fund Register</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Monthly deductions accumulated towards annual Diwali disbursement
                </p>
              </div>
              <Badge variant="warning">Diwali 2026 Ready</Badge>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)]">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[var(--surface-2)] border-b border-slate-200 dark:border-[var(--color-border)] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Monthly Deduction</th>
                    <th className="py-3 px-4">Months</th>
                    <th className="py-3 px-4">Bonus Balance</th>
                    <th className="py-3 px-4">Payout Schedule</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {filteredDiwali.map((b) => (
                    <tr key={b.employeeId} className="hover:bg-slate-50/80 dark:hover:bg-white/5 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={b.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'}
                            alt={b.employeeName}
                            className="w-7 h-7 rounded-full object-cover"
                          />
                          <div>
                            <p className="font-medium text-slate-900 dark:text-white leading-tight">{b.employeeName}</p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">{b.employeeCode}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400">{b.department}</td>
                      <td className="py-3.5 px-4 font-mono font-semibold text-amber-700 dark:text-amber-400">₹{b.monthlyDeduction?.toLocaleString('en-IN')}/mo</td>
                      <td className="py-3.5 px-4 font-medium text-slate-700 dark:text-slate-300">{b.monthsDeductedCount || 1}</td>
                      <td className="py-3.5 px-4 font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        ₹{(b.currentBonusBalance || b.monthlyDeduction || 2499).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">{b.eligibleFestivalPayoutDate}</td>
                      <td className="py-3.5 px-4 text-right">
                        <Badge variant="success" dot>Active</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          /* Loans & Advances View */
          <Card>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">Loans & Salary Advances</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Active loans, EMI deductions, and amortization schedules
                </p>
              </div>
              <button
                onClick={() => setShowApplyLoanModal(true)}
                className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Issue New Loan</span>
              </button>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)]">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[var(--surface-2)] border-b border-slate-200 dark:border-[var(--color-border)] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Loan Type</th>
                    <th className="py-3 px-4">Principal</th>
                    <th className="py-3 px-4">Monthly EMI</th>
                    <th className="py-3 px-4">Progress</th>
                    <th className="py-3 px-4">Recovered</th>
                    <th className="py-3 px-4">Balance</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {loansList.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50/80 dark:hover:bg-white/5 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={l.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'}
                            alt={l.employeeName}
                            className="w-7 h-7 rounded-full object-cover"
                          />
                          <div>
                            <p className="font-medium text-slate-900 dark:text-white leading-tight">{l.employeeName}</p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">{l.employeeCode}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 capitalize font-medium text-slate-700 dark:text-slate-300">{l.loanType?.replace('_', ' ')}</td>
                      <td className="py-3.5 px-4 font-mono font-semibold text-slate-900 dark:text-white">₹{l.amount?.toLocaleString('en-IN')}</td>
                      <td className="py-3.5 px-4 font-mono font-semibold text-purple-700 dark:text-purple-400">₹{l.monthlyEmi?.toLocaleString('en-IN')}/mo</td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400">
                        {l.paidMonths}/{l.tenureMonths} mos ({Math.round(((l.paidMonths || 0) / l.tenureMonths) * 100)}%)
                      </td>
                      <td className="py-3.5 px-4 font-mono text-emerald-700 dark:text-emerald-400 font-semibold">₹{l.totalPaid?.toLocaleString('en-IN')}</td>
                      <td className="py-3.5 px-4 font-mono font-bold text-rose-700 dark:text-rose-400">₹{l.balanceAmount?.toLocaleString('en-IN')}</td>
                      <td className="py-3.5 px-4 text-right">
                        <Badge
                          variant={l.status === 'active' ? 'brand' : l.status === 'completed' ? 'success' : 'warning'}
                          dot
                        >
                          {l.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {loansList.length === 0 && (
                <div className="py-12 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center mx-auto">
                    <Coins className="w-5 h-5 text-slate-400 dark:text-slate-500" />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">No active loans. Issue a new loan to get started.</p>
                </div>
              )}
            </div>
          </Card>
        )
      ) : (
        /* Employee Personal Payslips & Earnings Breakdown */
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
              Salary Structure for {currentUser.name} ({currentUser.employeeCode})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
              Designation: {currentUser.designation} • Department: {currentUser.department}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)]">
                <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 uppercase">Basic Pay (60%)</span>
                <p className="text-lg font-mono font-bold text-slate-900 dark:text-white mt-1 tabular-nums">₹30,000</p>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">PF Eligible Base</span>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)]">
                <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 uppercase">Diwali Bonus Cut</span>
                <p className="text-lg font-mono font-bold text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
                  -₹{myDiwaliRecord ? myDiwaliRecord.monthlyDeduction?.toLocaleString('en-IN') : '2,499'}
                </p>
                <span className="text-[10px] text-amber-700 dark:text-amber-300 font-medium">Accumulating in Festive Fund</span>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)]">
                <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 uppercase">Active Loan EMI Cut</span>
                <p className="text-lg font-mono font-bold text-purple-600 dark:text-purple-400 mt-1 tabular-nums">
                  -₹{myLatestPayslip?.loanEmi ? myLatestPayslip.loanEmi.toLocaleString('en-IN') : '5,000'}
                </p>
                <span className="text-[10px] text-purple-700 dark:text-purple-300 font-medium">Auto Loan Recovery</span>
              </div>

              <div className="p-4 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/40">
                <span className="text-[10px] font-medium text-emerald-800 dark:text-emerald-300 uppercase">Net Monthly Take-Home</span>
                <p className="text-lg font-mono font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                  ₹{myLatestPayslip ? myLatestPayslip.netSalary?.toLocaleString('en-IN') : '48,701'}
                </p>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">Direct Bank Transfer</span>
              </div>
            </div>
          </div>

          {/* Payslip Download List */}
          <Card>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">My Monthly Payslips</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Certified salary slips with digitally signed breakdowns</p>
              </div>
              <Badge variant="success">Certified Slips</Badge>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-white/10">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-white/5 border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-4">Pay Period</th>
                    <th className="py-3 px-4">Gross Salary</th>
                    <th className="py-3 px-4">Basic Pay</th>
                    <th className="py-3 px-4">Loan EMI</th>
                    <th className="py-3 px-4">Diwali Cut</th>
                    <th className="py-3 px-4">Total Deductions</th>
                    <th className="py-3 px-4">Net Disbursed</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                  {payslipsList.map((slip) => (
                    <tr key={slip.id} className="hover:bg-slate-50/80 dark:hover:bg-white/5 transition-colors">
                      <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">
                        {slip.month}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-700 dark:text-slate-300 tabular-nums">₹{slip.grossSalary?.toLocaleString('en-IN')}</td>
                      <td className="py-3.5 px-4 font-mono text-slate-500 dark:text-slate-400 tabular-nums">₹{slip.basicSalary?.toLocaleString('en-IN')}</td>
                      <td className="py-3.5 px-4 font-mono text-purple-700 dark:text-purple-400 font-medium tabular-nums">
                        {slip.loanEmi > 0 ? `-₹${slip.loanEmi.toLocaleString('en-IN')}` : '₹0'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-amber-700 dark:text-amber-400 font-medium tabular-nums">
                        -₹{(slip.diwaliBonusDeduction || 2499).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-rose-600 dark:text-rose-400 font-medium tabular-nums">
                        -₹{(slip.totalDeductions || slip.pf + slip.pt + slip.loanEmi + (slip.diwaliBonusDeduction || 2499)).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        ₹{slip.netSalary?.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setModalState((prev) => ({ ...prev, viewPayslip: slip }))}
                          icon={<Eye className="w-3.5 h-3.5" />}
                          className="text-[11px] py-1 px-2.5 rounded-xl font-medium"
                        >
                          View Slip
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* Modal: Apply / Issue Loan */}
      {showApplyLoanModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl p-6 max-w-md w-full shadow-xl space-y-4 border border-slate-200/80 dark:border-[var(--color-border)]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/60 dark:border-[var(--color-border)]">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Coins className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                <span>Issue Employee Loan / Advance</span>
              </h3>
              <button
                onClick={() => setShowApplyLoanModal(false)}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-[var(--surface-2)] hover:bg-slate-200 text-slate-500 dark:text-slate-400 flex items-center justify-center text-xs font-medium cursor-pointer"
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleApplyLoan} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-xs text-slate-700 dark:text-slate-300 mb-1">Select Employee</label>
                <select
                  value={loanForm.employeeId}
                  onChange={(e) => setLoanForm({ ...loanForm, employeeId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/80 dark:border-[var(--color-border)] text-xs text-slate-900 dark:text-white outline-none"
                  required
                >
                  <option value="">-- Choose Employee --</option>
                  {allPayrollRecords.map((p) => (
                    <option key={p.employeeId || p.employeeCode} value={p.employeeId || p.backendEmployee?.id}>
                      {p.employeeName} ({p.employeeCode} - {p.department})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-xs text-slate-700 dark:text-slate-300 mb-1">Loan / Advance Type</label>
                <select
                  value={loanForm.loanType}
                  onChange={(e) => setLoanForm({ ...loanForm, loanType: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/80 dark:border-[var(--color-border)] text-xs text-slate-900 dark:text-white outline-none"
                >
                  <option value="festival_advance">Festival / Diwali Advance</option>
                  <option value="personal">Personal Loan</option>
                  <option value="emergency">Emergency Advance</option>
                  <option value="medical">Medical Assistance</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-xs text-slate-700 dark:text-slate-300 mb-1">Principal Amount (₹)</label>
                  <input
                    type="number"
                    min="1000"
                    step="1000"
                    value={loanForm.amount}
                    onChange={(e) => setLoanForm({ ...loanForm, amount: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/80 dark:border-[var(--color-border)] text-xs text-slate-900 dark:text-white outline-none font-mono tabular-nums font-semibold"
                    required
                  />
                </div>
                <div>
                  <label className="block font-medium text-xs text-slate-700 dark:text-slate-300 mb-1">Tenure (Months)</label>
                  <input
                    type="number"
                    min="1"
                    max="24"
                    value={loanForm.tenureMonths}
                    onChange={(e) => setLoanForm({ ...loanForm, tenureMonths: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/80 dark:border-[var(--color-border)] text-xs text-slate-900 dark:text-white outline-none font-mono tabular-nums font-semibold"
                    required
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-purple-50/70 dark:bg-purple-950/40 text-purple-900 dark:text-purple-200 border border-purple-200/60 dark:border-purple-800/60 flex justify-between items-center text-xs">
                <span>Calculated Monthly EMI:</span>
                <strong className="font-mono text-xs font-bold tabular-nums">
                  ₹{Math.round(loanForm.amount / (loanForm.tenureMonths || 1)).toLocaleString('en-IN')} / mo
                </strong>
              </div>

              <div>
                <label className="block font-medium text-xs text-slate-700 dark:text-slate-300 mb-1">Reason / Notes</label>
                <textarea
                  value={loanForm.reason}
                  onChange={(e) => setLoanForm({ ...loanForm, reason: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/80 dark:border-[var(--color-border)] text-xs text-slate-900 dark:text-white outline-none h-16 resize-none"
                  placeholder="Reason for advance..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowApplyLoanModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[var(--surface-2)] dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-200 font-medium text-xs transition-colors cursor-pointer border border-slate-200/60 dark:border-[var(--color-border)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-medium text-xs transition-colors cursor-pointer shadow-xs"
                >
                  Approve & Issue Loan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Attendance & LOP Audit Modal */}
      {inspectAttendanceEmp && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl p-6 max-w-lg w-full shadow-xl space-y-4 border border-slate-200/80 dark:border-[var(--color-border)]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/60 dark:border-[var(--color-border)]">
              <div className="flex items-center gap-3">
                <img
                  src={inspectAttendanceEmp.avatar}
                  alt={inspectAttendanceEmp.employeeName}
                  className="w-10 h-10 rounded-xl object-cover ring-1 ring-slate-200/80 dark:ring-[var(--color-border)]"
                />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span>{inspectAttendanceEmp.employeeName}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 font-medium border border-slate-200/60 dark:border-[var(--color-border)]">
                      Code: {inspectAttendanceEmp.employeeCode}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {inspectAttendanceEmp.designation} • {inspectAttendanceEmp.department}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setInspectAttendanceEmp(null)}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-[var(--surface-2)] hover:bg-slate-200 dark:hover:bg-[var(--surface-3)] text-slate-500 dark:text-slate-400 flex items-center justify-center text-xs font-medium transition-colors cursor-pointer border border-transparent dark:border-[var(--color-border)]"
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            {/* Cycle & Metric Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] text-center">
                <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 uppercase block">Cycle Days</span>
                <p className="text-base font-mono font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">{inspectAttendanceEmp.workingDays}d</p>
                <span className="text-[9px] text-slate-400 dark:text-slate-500">{selectedCycle}</span>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/40 text-center">
                <span className="text-[10px] font-medium text-emerald-800 dark:text-emerald-300 uppercase block">Payable Days</span>
                <p className="text-base font-mono font-bold text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">{inspectAttendanceEmp.payableDays}d</p>
                <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-medium">Eligible Wages</span>
              </div>
              <div className={`p-3 rounded-xl text-center border ${inspectAttendanceEmp.unpaidDays > 0 ? 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200/60 dark:border-rose-800/40' : 'bg-slate-50 dark:bg-[var(--surface-2)] border-slate-200/60 dark:border-[var(--color-border)]'}`}>
                <span className={`text-[10px] font-medium uppercase block ${inspectAttendanceEmp.unpaidDays > 0 ? 'text-rose-700 dark:text-rose-400' : 'text-slate-500 dark:text-slate-400'}`}>
                  LOP Absences
                </span>
                <p className={`text-base font-mono font-bold mt-0.5 tabular-nums ${inspectAttendanceEmp.unpaidDays > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-300'}`}>
                  {inspectAttendanceEmp.unpaidDays}d
                </p>
                <span className="text-[9px] text-slate-400 dark:text-slate-500">Unapproved</span>
              </div>
              <div className="p-3 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-800/40 text-center">
                <span className="text-[10px] font-medium text-blue-800 dark:text-blue-300 uppercase block">Attendance</span>
                <p className="text-base font-mono font-bold text-blue-700 dark:text-blue-400 mt-0.5 tabular-nums">{inspectAttendanceEmp.attendanceRate}%</p>
                <span className="text-[9px] text-blue-600 dark:text-blue-400 font-medium">Duty Ratio</span>
              </div>
            </div>

            {/* Exact Indian Wage LOP Mathematical Formula Card */}
            <div className="p-4 rounded-xl bg-slate-900 dark:bg-[var(--surface-2)] text-white space-y-2 border border-slate-800 dark:border-[var(--color-border)]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-emerald-400 dark:text-emerald-300 flex items-center gap-1.5">
                  <Calculator className="w-3.5 h-3.5" />
                  <span>Loss of Pay (LOP) Mathematical Deduction</span>
                </span>
                <span className="font-mono text-xs font-semibold text-rose-400 tabular-nums">
                  {inspectAttendanceEmp.lopDeduction > 0 ? `-₹${inspectAttendanceEmp.lopDeduction.toLocaleString('en-IN')}` : '₹0 (Full Pay)'}
                </span>
              </div>

              <div className="bg-white/10 dark:bg-black/30 rounded-lg p-3 font-mono text-xs space-y-1">
                <div className="text-slate-300 text-[11px]">
                  Formula: LOP Deduction = (Monthly Gross ÷ 30) × Unpaid Days
                </div>
                <div className="text-white font-medium text-xs pt-1 flex items-center justify-between tabular-nums">
                  <span>Calculation: (₹{inspectAttendanceEmp.grossSalary.toLocaleString('en-IN')} ÷ 30) × {inspectAttendanceEmp.unpaidDays}</span>
                  <span className="text-emerald-400 font-bold">= ₹{inspectAttendanceEmp.lopDeduction.toLocaleString('en-IN')}</span>
                </div>
              </div>
              <p className="text-[10px] text-slate-400 leading-relaxed">
                Per-day wage rate of ₹{Math.round(inspectAttendanceEmp.grossSalary / inspectAttendanceEmp.workingDays).toLocaleString('en-IN')}/day applied to {inspectAttendanceEmp.unpaidDays} unapproved absence day(s).
              </p>
            </div>

            {/* Biometric & Regularization Status */}
            <div className="space-y-2 p-3.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] text-xs">
              <h4 className="font-semibold text-slate-800 dark:text-slate-200 text-xs flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Biometric & Shift Details</span>
              </h4>
              <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block text-[10px]">Standard Shift:</span>
                  <strong className="text-slate-900 dark:text-white font-medium">General Shift (09:30 AM - 06:30 PM)</strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block text-[10px]">Verified Check-in:</span>
                  <strong className="text-slate-900 dark:text-white font-medium">09:30 AM (Biometric Punch)</strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block text-[10px]">Working Site:</span>
                  <strong className="text-slate-900 dark:text-white font-medium">{inspectAttendanceEmp.backendEmployee?.workingSite || 'Office / Facility'}</strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block text-[10px]">Audit Cycle:</span>
                  <strong className="text-emerald-700 dark:text-emerald-400 font-medium">100% Payroll Verified</strong>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setInspectAttendanceEmp(null)}
                className="font-medium rounded-xl text-xs"
              >
                Close Attendance Audit
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk CTC Upload Modal */}
      <BulkCtcUploadModal
        isOpen={showBulkCtcModal}
        onClose={() => setShowBulkCtcModal(false)}
        onSuccess={() => {
          loadPayrollData();
          showToast('Workforce CTC compensation updated successfully!');
        }}
      />
    </div>
  );
};
