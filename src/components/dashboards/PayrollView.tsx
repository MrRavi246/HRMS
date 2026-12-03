import React, { useState, useEffect, useMemo, useRef } from 'react';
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
  CheckCircle2,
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
  ChevronLeft,
  ChevronRight,
  Sliders,
  Calculator,
  Building2,
  Briefcase,
  Clock,
  AlertCircle,
  ArrowUpRight,
  User,
  Upload,
  List,
  Grid,
  RotateCcw,
  FileSpreadsheet,
  X,
  Wallet,
  Users,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Avatar } from '../common/Avatar';
import { BulkSalaryUploadModal } from '../modals/BulkSalaryUploadModal';
import { BulkCtcUploadModal } from '../modals/BulkCtcUploadModal';
import { SpineReconciliationModal } from '../modals/SpineReconciliationModal';
import { PayrollEligibilityModal } from '../modals/PayrollEligibilityModal';
import { BulkBonusUploadModal } from '../modals/BulkBonusUploadModal';
import { MonthlyCtcModal } from '../modals/MonthlyCtcModal';
import { RecalculateCtcModal } from '../modals/RecalculateCtcModal';
import { LoansAdvancesView } from './LoansAdvancesView';
import { DailyWageWorkersSection } from './DailyWageWorkersSection';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';
import { PaginationControl } from '../common/PaginationControl';
import { useDebounce } from '../../hooks/useDebounce';
import { PayslipItem } from '../../types/hrms';
import { payrollService, loanService, exportService, attendanceService, bulkCtcService, bonusUploadService, BackendEmployee } from '../../services/api';
import { useEmployeesQuery } from '../../hooks/useHRMSQueries';
import { queryClient } from '../../queryClient';
import { formatDate, formatCurrency, formatCurrencyShort, formatPercent, formatStatusLabel } from '../../utils/formatters';
import { MASTER_EMPLOYEES } from '../../data/masterEmployees';
import { getExtendedEmployeeDetails } from '../../utils/employeeExtendedData';
import {
  getISTCurrentPeriodKey,
  formatPeriodKeyToLabel,
  parsePeriodLabelToKey,
  generateAvailablePeriods,
  useISTPeriodInfo,
} from '../../utils/istDate';

export interface PayrollRecordItem extends PayslipItem {
  backendEmployee: BackendEmployee;
  attendanceRate: number;
  payableDays: number;
  workingDays: number;
  unpaidDays: number;
  payableDaysToDate?: number;
  netSalaryTillToday?: number;
  grossSalaryTillToday?: number;
  daysElapsed?: number;
  isCurrentCycle?: boolean;
  lopDeduction: number;
  totalDeductions: number;
  employerPf: number;
  employerEsic: number;
  esic: number;
  employeeCode: string;
  employeeName: string;
  department: string;
  designation: string;
  annualCtc: number;
  remarks: string;
  bankAccount: string;
  grossSalary: number;
  netSalary: number;
  basicSalary: number;
  hra: number;
  conveyance: number;
  specialAllowance: number;
  pf: number;
  pt: number;
  tds: number;
  loanEmi: number;
  diwaliBonusDeduction: number;
  gratuity: number;
  month: string;
  year: number;
  status: 'paid' | 'processed' | 'pending';
  paidOn: string;
  exitDate?: string | null;
  payType?: 'monthly' | 'daily_wage';
  dailyWageRate?: number | null;
  paidDays?: number;
  payBreakdown?: any;
}

const AVAILABLE_PERIOD_OPTIONS = generateAvailablePeriods('2025-01');
const PAYROLL_CYCLES = AVAILABLE_PERIOD_OPTIONS.map((p) => p.label);
const CURRENT_IST_PERIOD_KEY = getISTCurrentPeriodKey();
const CURRENT_IST_PERIOD_LABEL = formatPeriodKeyToLabel(CURRENT_IST_PERIOD_KEY);

const ALWAYS_PRESENT_CODES = new Set([
  '1001',
  '1101',
  '10022',
  '112',
  '111',
  'DIR-111',
  'DIR-112',
]);

function isAlwaysPresentEmp(emp?: {
  employee_code?: string | null;
  employeeCode?: string | null;
  id?: string | null;
  alwaysPresent?: boolean | number | null;
  isAlwaysPresent?: boolean | number | null;
  [key: string]: any;
} | null): boolean {
  if (!emp) return false;
  if (
    emp.alwaysPresent === true ||
    emp.alwaysPresent === 1 ||
    emp.isAlwaysPresent === true ||
    emp.isAlwaysPresent === 1
  ) {
    return true;
  }
  const rawCode = String(emp.employeeCode || emp.employee_code || '').trim().toUpperCase();
  const stripped = rawCode.replace(/^(?:EMP|DIR)[-_]?/i, '').trim();
  if (ALWAYS_PRESENT_CODES.has(rawCode) || ALWAYS_PRESENT_CODES.has(stripped)) return true;
  const rawId = String(emp.id || '').trim().toLowerCase();
  if (
    rawId.includes('1001') ||
    rawId.includes('1101') ||
    rawId.includes('10022') ||
    rawId.includes('112') ||
    rawId.includes('111')
  ) {
    return true;
  }
  return false;
}

export const PayrollView: React.FC = () => {
  const navigate = useNavigate();
  const {
    payslips: contextPayslips,
    setModalState,
    modalState,
    activeRole,
    currentUser,
    dashboardViewMode,
    showToast,
    employees: contextEmployees,
  } = useHRMS();
  const { data: dbEmployees = [] } = useEmployeesQuery({ status: 'all' });
  const baseEmployees = useMemo(() => {
    if (dbEmployees && dbEmployees.length > 0) return dbEmployees;
    return contextEmployees && contextEmployees.length > 0 ? contextEmployees : MASTER_EMPLOYEES;
  }, [dbEmployees, contextEmployees]);
  const isHRorAdmin = (activeRole === 'super_admin' || activeRole === 'hr_manager') && dashboardViewMode !== 'ess';

  const [layoutMode, setLayoutMode] = useState<'table' | 'card'>('table');
  const [activeSubTab, setActiveSubTab] = useState<'register' | 'workers' | 'ctc' | 'diwali' | 'loans'>(() => {
    try {
      const saved = sessionStorage.getItem('cmk_payroll_subtab');
      if (saved === 'workers' || saved === 'ctc' || saved === 'diwali' || saved === 'loans' || saved === 'register') {
        return saved;
      }
    } catch {
      // ignore storage access issues
    }
    return 'register';
  });

  useEffect(() => {
    try {
      sessionStorage.removeItem('cmk_payroll_subtab');
    } catch {
      // ignore
    }
  }, []);
  const [inspectAttendanceEmp, setInspectAttendanceEmp] = useState<any | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 350);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [selectedDept, setSelectedDept] = useState('all');
  const [selectedCycle, setSelectedCycle] = useState<string>(CURRENT_IST_PERIOD_LABEL);
  const selectedPeriodKey = useMemo(() => parsePeriodLabelToKey(selectedCycle), [selectedCycle]);
  const periodInfo = useISTPeriodInfo(selectedPeriodKey);
  const [showMonthlyCtcModal, setShowMonthlyCtcModal] = useState(false);
  const [monthlyCtcEmployee, setMonthlyCtcEmployee] = useState<any | null>(null);
  const [showRecalculateModal, setShowRecalculateModal] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<string>('');

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, selectedDept, selectedStatus, selectedDate, selectedCycle, activeSubTab]);
  const [cycleAttendanceSummary, setCycleAttendanceSummary] = useState<any>(null);
  const [expandedEmpCode, setExpandedEmpCode] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDisbursing, setIsDisbursing] = useState(false);
  const [generationSummaryNotice, setGenerationSummaryNotice] = useState<{
    processedEmployeesCount: number;
    skippedExitedCount: number;
    staleExitedPayslips: any[];
    exitedEmployeesWithActiveLoan: any[];
  } | null>(null);

  // Live data from backend
  const [payslipsList, setPayslipsList] = useState<any[]>([]);
  const [diwaliBonusList, setDiwaliBonusList] = useState<any[]>([]);
  const [loansList, setLoansList] = useState<any[]>([]);
  const [loansSummary, setLoansSummary] = useState<any>(null);

  // Modals State
  const [showApplyLoanModal, setShowApplyLoanModal] = useState(false);
  const [showBulkUploadModal, setShowBulkUploadModal] = useState(false);
  const [showBulkCtcModal, setShowBulkCtcModal] = useState(false);
  const [showSpineReconcileModal, setShowSpineReconcileModal] = useState(false);
  const [showEligibilityModal, setShowEligibilityModal] = useState(false);
  const [eligibilitySummary, setEligibilitySummary] = useState<any | null>(null);
  const [pendingConfirmInProgress, setPendingConfirmInProgress] = useState(false);
  const [showBulkBonusModal, setShowBulkBonusModal] = useState(false);
  const [isDownloadingCtcTemplate, setIsDownloadingCtcTemplate] = useState(false);
  const [isDownloadingBonusTemplate, setIsDownloadingBonusTemplate] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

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
        setPayslipsList(Array.isArray(psRes.data) ? psRes.data : (psRes.data.data || []));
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

  const prevEditCompensationRef = useRef(modalState.editCompensation);

  useEffect(() => {
    loadPayrollData();
  }, []);

  useEffect(() => {
    // Only reload when modal was open and is now closed
    if (prevEditCompensationRef.current && !modalState.editCompensation) {
      loadPayrollData();
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.refetchQueries({ queryKey: ['employees'] });
    }
    prevEditCompensationRef.current = modalState.editCompensation;
  }, [modalState.editCompensation]);

  const getCycleParts = () => {
    const parts = selectedCycle === 'all'
      ? [formatPeriodKeyToLabel(CURRENT_IST_PERIOD_KEY).split(' ')[0], CURRENT_IST_PERIOD_KEY.split('-')[0]]
      : selectedCycle.split(' ');
    const cycleMonth = parts[0] || 'November';
    const cycleYear = parseInt(parts[1], 10) || 2026;
    return { cycleMonth, cycleYear };
  };

  useEffect(() => {
    const { cycleMonth, cycleYear } = getCycleParts();
    attendanceService
      .getMonthlySummary({ month: cycleMonth, year: cycleYear })
      .then((res: any) => {
        if (res?.success && res?.data) {
          setCycleAttendanceSummary(res.data);
        }
      })
      .catch((err) => {
        console.error('Failed to load attendance summary for cycle:', err);
      });
  }, [selectedCycle]);

  const { hasGeneratedPayslips, generatedPayslipsCount, hasGeneratedWorkerPayslips } = useMemo(() => {
    const { cycleMonth, cycleYear } = getCycleParts();
    const slips = payslipsList.filter((p) => {
      const pMonth = p.month || '';
      const matchesMonth = pMonth.toLowerCase().includes(cycleMonth.toLowerCase());
      const matchesYear = !p.year || Number(p.year) === cycleYear;
      return matchesMonth && matchesYear;
    });
    const monthlySlips = slips.filter((p) => p.payType !== 'daily_wage');
    const workerSlips = slips.filter((p) => p.payType === 'daily_wage');
    const hasMonthlyEmployees = baseEmployees.some((e: any) => e.payType !== 'daily_wage' && e.status !== 'resigned' && e.status !== 'terminated');
    return {
      hasGeneratedPayslips: hasMonthlyEmployees ? monthlySlips.length > 0 : slips.length > 0,
      hasGeneratedWorkerPayslips: workerSlips.length > 0,
      generatedPayslipsCount: slips.length,
    };
  }, [payslipsList, selectedCycle, baseEmployees]);

  const handleGeneratePayroll = async () => {
    if (hasGeneratedPayslips) {
      showToast(`⚠️ Cannot run payroll for ${selectedCycle}: Payslips have already been generated for this cycle (${generatedPayslipsCount} payslips exist). Re-running payroll is disabled while payslips exist.`);
      return;
    }

    if (periodInfo.isFutureMonth) {
      showToast('⚠️ Cannot generate payroll for a future month.');
      return;
    }

    let confirmInProgress = false;
    if (periodInfo.isCurrentMonth && !periodInfo.isMonthEnded) {
      const confirmed = window.confirm(
        `⚠️ ${selectedCycle} is currently in progress (Day ${periodInfo.daysElapsed} of ${periodInfo.daysInMonth}). Attendance data is partial.\n\nDo you want to generate in-progress payslips for ${selectedCycle}?\n(Payslips will be marked "Partial month / in-progress generation")`
      );
      if (!confirmed) return;
      confirmInProgress = true;
    }

    setIsGenerating(true);
    try {
      const { cycleMonth, cycleYear } = getCycleParts();
      const eligRes = await payrollService.getEligibilitySummary({
        period: selectedPeriodKey,
        month: cycleMonth,
        year: cycleYear,
      }).catch(() => null);

      if (eligRes?.success && eligRes.data) {
        setEligibilitySummary(eligRes.data);
        setPendingConfirmInProgress(confirmInProgress);
        setShowEligibilityModal(true);
        setIsGenerating(false);
        return;
      }

      await executeGeneratePayroll(confirmInProgress);
    } catch (err: any) {
      showToast(`❌ ${err.response?.data?.message || err.message || 'Failed to check payroll eligibility.'}`);
      setIsGenerating(false);
    }
  };

  const executeGeneratePayroll = async (confirmInProgress: boolean) => {
    setIsGenerating(true);
    try {
      const { cycleMonth, cycleYear } = getCycleParts();
      const res = await payrollService.generate({
        period: selectedPeriodKey,
        month: cycleMonth,
        year: cycleYear,
        diwaliBonusPercent: 8.33,
        disburseNow: false,
        confirmInProgress,
        scope: hasGeneratedWorkerPayslips ? 'monthly' : 'all',
      });

      if (res.success) {
        setShowEligibilityModal(false);
        showToast(
          `✅ Generated and published payslips for ${res.data?.processedEmployeesCount || 107} staff for ${cycleMonth} ${cycleYear}! Employees can now view their payslips.`
        );
        if (
          (res.data?.skippedExitedCount && res.data.skippedExitedCount > 0) ||
          (res.data?.staleExitedPayslips && res.data.staleExitedPayslips.length > 0) ||
          (res.data?.exitedEmployeesWithActiveLoan && res.data.exitedEmployeesWithActiveLoan.length > 0)
        ) {
          setGenerationSummaryNotice({
            processedEmployeesCount: res.data?.processedEmployeesCount || 0,
            skippedExitedCount: res.data?.skippedExitedCount || 0,
            staleExitedPayslips: res.data?.staleExitedPayslips || [],
            exitedEmployeesWithActiveLoan: res.data?.exitedEmployeesWithActiveLoan || [],
          });
        } else {
          setGenerationSummaryNotice(null);
        }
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

  const handlePrevCycle = () => {
    const idx = PAYROLL_CYCLES.indexOf(selectedCycle);
    if (idx < PAYROLL_CYCLES.length - 1) {
      setSelectedCycle(PAYROLL_CYCLES[idx + 1]);
    }
  };

  const handleNextCycle = () => {
    const idx = PAYROLL_CYCLES.indexOf(selectedCycle);
    if (idx > 0) {
      setSelectedCycle(PAYROLL_CYCLES[idx - 1]);
    }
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

  const handleDownloadBonusTemplate = async () => {
    try {
      setIsDownloadingBonusTemplate(true);
      const blob = await bonusUploadService.downloadTemplate(2026);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'CMK_Bonus_2026_Template.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast('Downloaded Excel Diwali bonus template format (Nov-Oct monthly grid).');
    } catch (err: any) {
      showToast('Failed to download bonus template: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsDownloadingBonusTemplate(false);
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
        await loanService.updateStatus(res.data.id, 'active');
        showToast(`Loan of ₹${loanForm.amount.toLocaleString()} approved & activated for monthly EMI deduction.`);
        setShowApplyLoanModal(false);
        await loadPayrollData();
      }
    } catch (err: any) {
      showToast('Failed to issue loan: ' + (err.response?.data?.message || err.message));
    }
  };

  // Unified Enterprise Workforce Payroll Register
  const allPayrollRecords: PayrollRecordItem[] = useMemo(() => {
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
    const cycleMonthIdx = cycleMonthNames.findIndex((m) =>
      m.startsWith(cycleMonth.toLowerCase().slice(0, 3))
    );
    const now = new Date();
    const isFutureCycle =
      cycleYear > now.getFullYear() ||
      (cycleYear === now.getFullYear() && cycleMonthIdx > now.getMonth());
    const isCurrentCycle =
      cycleYear === now.getFullYear() && cycleMonthIdx === now.getMonth();
    const daysElapsed = isCurrentCycle ? Math.min(30, now.getDate()) : 30;
    const hasCyclePunches = (cycleAttendanceSummary?.companyMetrics?.totalPresentDays || 0) > 0;

    const eligibleBaseEmployees = baseEmployees.filter((emp: any) => {
      const cleanCode = String(emp.employee_code || '').trim().toLowerCase();
      if (
        cyclePayslipMap.has(cleanCode) ||
        cyclePayslipMap.has(String(emp.id)) ||
        empAttendanceMap.has(cleanCode) ||
        empAttendanceMap.has(String(emp.id))
      ) {
        return true;
      }
      const empSt = String(emp.status || '').toLowerCase();
      const usrSt = String(emp.user?.status || '').toLowerCase();
      if (empSt === 'resigned' || empSt === 'terminated' || empSt === 'inactive') {
        return false;
      }
      if (usrSt === 'inactive' || usrSt === 'suspended') {
        return false;
      }
      return true;
    });

    return eligibleBaseEmployees.map((emp: any) => {
      const ext = getExtendedEmployeeDetails(emp);
      const cleanCode = String(emp.employee_code).trim().toLowerCase();
      const existingSlip = cyclePayslipMap.get(cleanCode) || cyclePayslipMap.get(String(emp.id));
      const attRecord = empAttendanceMap.get(cleanCode) || empAttendanceMap.get(String(emp.id));
      const stats = attRecord?.stats || attRecord || {};
      const isAlwaysPresent = isAlwaysPresentEmp(emp);
      const isDailyWage = existingSlip?.payType === 'daily_wage' || (emp as any).payType === 'daily_wage';

      if (isDailyWage) {
        const rateFromEmp = (emp as any).lastWageRate !== undefined && (emp as any).lastWageRate !== null
          ? Number((emp as any).lastWageRate)
          : null;
        const dailyWageRate =
          existingSlip?.dailyWageRate !== undefined && existingSlip?.dailyWageRate !== null
            ? Number(existingSlip.dailyWageRate)
            : rateFromEmp;
        const workingDays = Number(existingSlip?.workingDays || periodInfo.daysInMonth || 30);
        const paidDays = existingSlip
          ? Number(existingSlip.paidDays ?? existingSlip.payableDays ?? 0)
          : Number(stats?.paidDays ?? stats?.payableDays ?? 0);
        const unpaidDays = existingSlip
          ? Number(existingSlip.unpaidDays ?? Math.max(0, workingDays - paidDays))
          : Number(stats?.absent ?? 0);
        const grossSalary = existingSlip
          ? Number(existingSlip.grossSalary ?? 0)
          : (dailyWageRate && dailyWageRate > 0 ? Math.round(dailyWageRate * paidDays) : 0);
        const pf = Number(existingSlip?.pf ?? 0);
        const esic = Number(existingSlip?.esic ?? 0);
        const pt = Number(existingSlip?.pt ?? 0);
        const tds = Number(existingSlip?.tds ?? 0);
        const diwaliBonusDeduction = Number(existingSlip?.diwaliBonusDeduction ?? 0);
        const empCodeLowerDw = String(emp.employee_code || '').trim().toLowerCase();
        const cycleEndUtc = new Date(Date.UTC(cycleYear, cycleMonthIdx + 1, 0, 23, 59, 59, 999));
        const liveLoanEmiDw = loansList
          .filter(
            (l: any) =>
              l.status === 'active' &&
              Number(l.balanceAmount || 0) > 0 &&
              (!l.disbursedDate || new Date(l.disbursedDate).getTime() <= cycleEndUtc.getTime()) &&
              (l.employeeId === emp.id || (l.employeeCode && String(l.employeeCode).trim().toLowerCase() === empCodeLowerDw))
          )
          .reduce((sum: number, l: any) => sum + Math.min(Number(l.monthlyEmi || 0), Number(l.balanceAmount || 0)), 0);
        const statDeductions = pf + esic + pt + tds + diwaliBonusDeduction;
        const cappedLiveLoanEmiDw = Math.min(liveLoanEmiDw, Math.max(0, grossSalary - statDeductions));
        const hasSlipLoan = existingSlip?.loanEmi !== undefined && existingSlip?.loanEmi !== null && Number(existingSlip.loanEmi) > 0;
        const loanEmi = hasSlipLoan
          ? Number(existingSlip.loanEmi)
          : (existingSlip?.status === 'paid' ? Number(existingSlip?.loanEmi ?? 0) : cappedLiveLoanEmiDw);
        const totalDeductions = statDeductions + loanEmi;
        const netSalary = existingSlip && (existingSlip.status === 'paid' || hasSlipLoan || cappedLiveLoanEmiDw === 0)
          ? Number(existingSlip.netSalary ?? Math.max(0, grossSalary - totalDeductions))
          : Math.max(0, grossSalary - totalDeductions);
        const attendanceRate =
          existingSlip?.attendanceRate !== undefined && existingSlip?.attendanceRate !== null
            ? Number(existingSlip.attendanceRate)
            : (workingDays > 0 ? Math.min(100, Math.round((paidDays / workingDays) * 100)) : 0);

        return {
          id: String(existingSlip?.id || `dw-${emp.id}-${cycleMonth}-${cycleYear}`),
          employeeId: existingSlip?.employeeId || emp.id,
          employeeCode: emp.employee_code,
          employeeName: emp.name,
          designation: emp.designation,
          department: emp.department,
          avatar: emp.avatar,
          annualCtc: 0,
          grossSalary,
          basicSalary: grossSalary,
          hra: 0,
          conveyance: 0,
          advanceBonus: 0,
          specialAllowance: 0,
          pf,
          employerPf: 0,
          esic,
          employerEsic: 0,
          pt,
          tds,
          loanEmi,
          diwaliBonusDeduction,
          gratuity: 0,
          workingDays,
          payableDays: paidDays,
          paidDays,
          unpaidDays,
          attendanceRate,
          payableDaysToDate: paidDays,
          daysElapsed,
          isCurrentCycle,
          lopDeduction: 0,
          totalDeductions,
          netSalary,
          netSalaryTillToday: netSalary,
          month: existingSlip?.month || cycleMonth,
          year: existingSlip?.year || cycleYear,
          status: (existingSlip?.status || 'pending') as any,
          paidOn: existingSlip?.paidOn || 'Pending Wage Run',
          bankAccount:
            existingSlip?.bankAccount ||
            (ext.accountNumber ? `${ext.bankName} •••• ${ext.accountNumber.slice(-4)}` : 'Bank Transfer'),
          remarks:
            existingSlip?.remarks ||
            (dailyWageRate
              ? `Daily wage @ ₹${dailyWageRate}/day × ${paidDays} paid days`
              : 'Daily wage rate not set for this month'),
          exitDate: existingSlip?.exitDate || (emp as any).exitDate || null,
          payType: 'daily_wage',
          dailyWageRate,
          payBreakdown: existingSlip?.payBreakdown || null,
          backendEmployee: emp,
        };
      }

      // Check if employee compensation has been revised
      const hasCompensationRevised = ext.grossSalary > 0 && (
        !existingSlip ||
        Math.abs(ext.grossSalary - Number(existingSlip.grossSalary || 0)) > 1 ||
        Math.abs(ext.basicSalary - Number(existingSlip.basicSalary || 0)) > 1 ||
        Math.abs(ext.hra - Number(existingSlip.hra || 0)) > 1 ||
        Math.abs((ext.advanceBonus || 0) - Number((existingSlip as any).advanceBonus || 0)) > 1 ||
        Math.abs(ext.specialAllowance - Number(existingSlip.specialAllowance || 0)) > 1 ||
        Math.abs((ext.esicDeduction || 0) - Number(existingSlip.esic || 0)) > 1 ||
        Math.abs((ext.employerEsicContribution || 0) - Number((existingSlip as any).employerEsic || 0)) > 1 ||
        Math.abs((ext.pfDeduction || 0) - Number(existingSlip.pf || 0)) > 1 ||
        Math.abs((ext.employerPfContribution || 0) - Number(existingSlip.employerPf || 0)) > 1 ||
        Math.abs((ext.ptDeduction || 0) - Number(existingSlip.pt || 0)) > 1 ||
        Math.abs(Number(ext.tdsMonthly || 0) - Number(existingSlip.tds || 0)) > 1 ||
        Math.abs(Number(ext.diwaliBonusSavings || 0) - Number(existingSlip.diwaliBonusDeduction || 0)) > 1
      );

      const rawExit = (emp as any).lastWorkingDate || (emp as any).exitDate || (emp as any).resignationDate || existingSlip?.exitDate || null;
      const exitDateParts = rawExit ? new Date(rawExit).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).split('-').map(Number) : null;
      const isExitInCycle = Boolean(exitDateParts && exitDateParts[0] === cycleYear && exitDateParts[1] === cycleMonthIdx + 1);
      const isFnfProratedCase =
        !isAlwaysPresent &&
        (isExitInCycle || (emp.status === 'resigned' && (emp as any).fnfStatus !== 'completed')) &&
        existingSlip?.status !== 'paid';

      if (existingSlip && !hasCompensationRevised && !isFnfProratedCase) {
        const grossSalary = Number(existingSlip.grossSalary) || 45000;
        const slipEmployerPf =
          existingSlip.employerPf !== undefined && existingSlip.employerPf !== null
            ? Number(existingSlip.employerPf)
            : ext.employerPfContribution || 0;
        const annualCtc =
          Number(existingSlip.annualCtc) ||
          (grossSalary * 12);
        const workingDays = existingSlip.workingDays || 30;

        let unpaidDays = existingSlip.unpaidDays || 0;
        let payableDays =
          existingSlip.payableDays !== undefined
            ? existingSlip.payableDays
            : workingDays - unpaidDays;
        let attendanceRate =
          existingSlip.attendanceRate !== undefined
            ? existingSlip.attendanceRate
            : Math.round((payableDays / workingDays) * 100);
        let payableDaysToDate = isCurrentCycle ? daysElapsed : payableDays;

        const hasStatsUnpaid = Boolean(stats && (stats.unpaidDays !== undefined || stats.absent !== undefined || stats.halfDay !== undefined));
        const statsUnpaidDays = stats?.unpaidDays !== undefined
          ? Number(stats.unpaidDays)
          : Math.round((Number(stats?.absent || 0) + Number(stats?.halfDay || 0) * 0.5) * 10) / 10;

        if (isAlwaysPresent) {
          unpaidDays = 0;
          payableDays = workingDays;
          attendanceRate = 100;
          payableDaysToDate = isCurrentCycle ? daysElapsed : workingDays;
        } else if (isCurrentCycle && hasStatsUnpaid) {
          unpaidDays = statsUnpaidDays;
          payableDays = Math.max(0, workingDays - unpaidDays);
          payableDaysToDate = Math.max(0, Math.min(daysElapsed, daysElapsed - unpaidDays));
          attendanceRate = stats.attendanceRate !== undefined
            ? Number(stats.attendanceRate)
            : Math.round((payableDaysToDate / daysElapsed) * 100);
        } else if (isCurrentCycle) {
          payableDaysToDate = Math.max(0, Math.min(daysElapsed, daysElapsed - unpaidDays));
        }

        const slipPf = Number(existingSlip.pf || 0);
        const slipEsic = existingSlip.esic !== undefined && existingSlip.esic !== null
          ? Number(existingSlip.esic)
          : (ext.esicDeduction || 0);
        const slipEmployerEsic = (existingSlip as any).employerEsic !== undefined && (existingSlip as any).employerEsic !== null
          ? Number((existingSlip as any).employerEsic)
          : (ext.employerEsicContribution || 0);
        const slipPt = Number(existingSlip.pt !== undefined && existingSlip.pt !== null ? existingSlip.pt : (ext.ptDeduction ?? 200));
        const slipTds = Number(existingSlip.tds || 0);
        const slipOtherDeductions = Number((existingSlip as any).otherDeductions ?? ext.otherDeductions ?? 0);
        const slipLoanEmi = Number(existingSlip.loanEmi || 0);
        const slipDiwali = existingSlip.diwaliBonusDeduction !== undefined && existingSlip.diwaliBonusDeduction !== null
          ? Number(existingSlip.diwaliBonusDeduction)
          : (ext.diwaliBonusSavings || 0);
        const perDayWage = grossSalary / workingDays;
        const slipLop = isAlwaysPresent
          ? 0
          : (isCurrentCycle && hasStatsUnpaid
            ? Math.round(unpaidDays * perDayWage)
            : Number(existingSlip.lopDeduction || 0));

        // In company model: Employee PF + Employer PF + Employee ESIC + Employer ESIC + PT + TDS + Other Deductions + Loan EMI + Diwali Bonus
        const fixedDeductions = slipPf + slipEmployerPf + slipEsic + slipEmployerEsic + slipPt + slipTds + slipOtherDeductions + slipLoanEmi + slipDiwali;
        const totalDeductions = fixedDeductions + slipLop;
        const netSalary = Math.max(0, grossSalary - totalDeductions);

        const dailyNetRate = Math.max(0, (grossSalary - fixedDeductions) / workingDays);
        const netSalaryTillToday = isCurrentCycle
          ? Math.max(0, Math.round(dailyNetRate * payableDaysToDate))
          : netSalary;

        const slipStatus = (
          existingSlip.status === 'paid' ||
          existingSlip.status === 'processed' ||
          existingSlip.status === 'pending' ||
          existingSlip.status === 'fnf_pending'
            ? existingSlip.status
            : 'paid'
        ) as any;

        const slipBasic = Number(existingSlip.basicSalary) || Math.round(grossSalary * 0.6);
        const slipHra = existingSlip.hra !== undefined && existingSlip.hra !== null ? Number(existingSlip.hra) : Math.round(grossSalary * 0.4);
        const slipConveyance = Number(existingSlip.conveyance) || 0;
        const slipAdvBonus = Number(existingSlip.advanceBonus || ext.advanceBonus || 0);
        const rawSlipSpecial = Number(existingSlip.specialAllowance);
        const maxSlipSpecial = Math.max(0, grossSalary - slipBasic - slipHra - slipConveyance - slipAdvBonus);
        const slipSpecial = !isNaN(rawSlipSpecial) ? Math.min(Math.max(0, rawSlipSpecial), maxSlipSpecial) : 0;

        return {
          id: String(existingSlip.id || `slip-${emp.id}-${cycleMonth}-${cycleYear}`),
          employeeId: existingSlip.employeeId || emp.id,
          employeeCode: emp.employee_code,
          employeeName: emp.name,
          designation: emp.designation,
          department: emp.department,
          avatar: emp.avatar,
          annualCtc,
          grossSalary,
          basicSalary: slipBasic,
          hra: slipHra,
          conveyance: slipConveyance,
          advanceBonus: slipAdvBonus,
          specialAllowance: slipSpecial,
          pf: slipPf,
          employerPf: slipEmployerPf,
          esic: slipEsic,
          employerEsic: slipEmployerEsic,
          pt: slipPt,
          tds: slipTds,
          loanEmi: slipLoanEmi,
          diwaliBonusDeduction: slipDiwali,
          gratuity: Number(existingSlip.gratuity || ext.gratuityAccrual || 0),
          workingDays,
          payableDays,
          unpaidDays,
          attendanceRate,
          payableDaysToDate,
          daysElapsed,
          isCurrentCycle,
          lopDeduction: slipLop,
          totalDeductions,
          netSalary,
          netSalaryTillToday,
          month: existingSlip.month || cycleMonth,
          year: existingSlip.year || cycleYear,
          status: slipStatus,
          paidOn: existingSlip.paidOn || '2026-10-01',
          bankAccount:
            existingSlip.bankAccount ||
            (ext.accountNumber ? `${ext.bankName} •••• ${ext.accountNumber.slice(-4)}` : 'HDFC •••• 4092'),
          remarks: existingSlip.remarks || 'Standard verified cycle',
          exitDate: existingSlip.exitDate || (emp as any).exitDate || null,
          backendEmployee: emp,
        };
      }

      // Dynamic calculation & Revised Active Compensation
      const grossSalary = ext.grossSalary;
      const employerPf = ext.employerPfContribution || 0;
      const annualCtc = ext.annualCtc || (grossSalary * 12);
      const workingDays = existingSlip?.workingDays || 30;
      let payableDays = 30;
      let unpaidDays = 0;
      let attendanceRate = 100;
      let payableDaysToDate = isCurrentCycle ? daysElapsed : 30;

      if (isAlwaysPresent) {
        payableDays = 30;
        unpaidDays = 0;
        attendanceRate = 100;
        payableDaysToDate = isCurrentCycle ? daysElapsed : 30;
      } else if (isFutureCycle) {
        payableDays = 30;
        unpaidDays = 0;
        attendanceRate = 100;
        payableDaysToDate = 0;
      } else if (attRecord && (hasCyclePunches || (stats?.present || 0) > 0 || (stats?.absent || 0) > 0 || (stats?.halfDay || 0) > 0)) {
        const statsUnpaidDays = stats?.unpaidDays !== undefined
          ? Number(stats.unpaidDays)
          : (stats?.absent !== undefined || stats?.halfDay !== undefined)
          ? Math.round((Number(stats?.absent || 0) + Number(stats?.halfDay || 0) * 0.5) * 10) / 10
          : undefined;
        if (isCurrentCycle) {
          unpaidDays = statsUnpaidDays ?? 0;
          payableDays = Math.max(0, workingDays - unpaidDays);
          payableDaysToDate = Math.max(0, Math.min(daysElapsed, daysElapsed - unpaidDays));
          attendanceRate = stats?.attendanceRate !== undefined
            ? Number(stats.attendanceRate)
            : (daysElapsed > 0 ? Math.min(100, Math.round((payableDaysToDate / daysElapsed) * 100)) : 100);
        } else {
          unpaidDays = statsUnpaidDays !== undefined
            ? statsUnpaidDays
            : Math.max(0, workingDays - Number(stats?.payableDays ?? workingDays));
          payableDays = Math.max(0, workingDays - unpaidDays);
          payableDaysToDate = payableDays;
          attendanceRate = stats?.attendanceRate !== undefined
            ? Number(stats.attendanceRate)
            : Math.round((payableDays / workingDays) * 100);
        }
      }

      let joinDeductionRatio = 1;
      if (!isAlwaysPresent && !isFutureCycle) {
        const rawJoin = (emp as any).joining_date || (emp as any).joiningDate;
        if (rawJoin) {
          const joinStr = new Date(rawJoin).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
          const [jy, jm, jd] = joinStr.split('-').map(Number);
          if (jy === cycleYear && jm === cycleMonthIdx + 1 && jd > 1) {
            const preJoinDays = jd - 1;
            const employedDaysFromJoin = Math.max(0, workingDays - preJoinDays);
            if (!isFnfProratedCase && workingDays > 0 && employedDaysFromJoin < workingDays) {
              joinDeductionRatio = employedDaysFromJoin / workingDays;
            }
            if (unpaidDays < preJoinDays) {
              unpaidDays = preJoinDays;
              payableDays = Math.max(0, workingDays - unpaidDays);
              payableDaysToDate = Math.min(payableDaysToDate, payableDays);
            }
          }
        }
      }

      if (!isAlwaysPresent && !isFutureCycle && isExitInCycle && exitDateParts) {
        const hasAttStats = Boolean(attRecord && (hasCyclePunches || (stats?.present || 0) > 0 || (stats?.absent || 0) > 0 || (stats?.halfDay || 0) > 0));
        if (!hasAttStats) {
          payableDays = Math.max(0, Math.min(workingDays, exitDateParts[2]));
          unpaidDays = Math.max(0, workingDays - payableDays);
          payableDaysToDate = payableDays;
          attendanceRate = workingDays > 0 ? Math.round((payableDays / workingDays) * 100) : 100;
        }
      }

      const prorationRatio = workingDays > 0 ? Math.max(0, Math.min(1, payableDays / workingDays)) : 0;
      const rawBasicSalary = ext.basicSalary !== undefined ? ext.basicSalary : Math.round(grossSalary * 0.6);
      const rawHra = ext.hra !== undefined ? ext.hra : Math.round(grossSalary * 0.4);
      const rawConveyance = ext.conveyance !== undefined ? ext.conveyance : 0;
      const advanceBonus = ext.advanceBonus !== undefined ? ext.advanceBonus : 0;
      const rawSpecialAllowance = Number(ext.specialAllowance ?? 0);
      const maxSpecialAllowance = Math.max(0, grossSalary - rawBasicSalary - rawHra - rawConveyance - advanceBonus);
      const cappedSpecialAllowance = Math.min(Math.max(0, rawSpecialAllowance), maxSpecialAllowance);

      const effectiveGrossSalary = isFnfProratedCase ? Math.round(grossSalary * prorationRatio) : grossSalary;
      const basicSalary = isFnfProratedCase ? Math.round(rawBasicSalary * prorationRatio) : rawBasicSalary;
      const hra = isFnfProratedCase ? Math.round(rawHra * prorationRatio) : rawHra;
      const conveyance = isFnfProratedCase ? Math.round(rawConveyance * prorationRatio) : rawConveyance;
      const specialAllowance = isFnfProratedCase ? Math.round(cappedSpecialAllowance * prorationRatio) : cappedSpecialAllowance;

      let exitDeductionRatio = 1;
      if (!isAlwaysPresent && !isFutureCycle && isFnfProratedCase && isExitInCycle && exitDateParts && workingDays > 0) {
        const exitDay = Math.max(0, Math.min(workingDays, exitDateParts[2]));
        if (exitDay < workingDays) {
          exitDeductionRatio = exitDay / workingDays;
        }
      }
      const statDeductionRatio = joinDeductionRatio * exitDeductionRatio;

      const perDayWage = grossSalary / workingDays;
      const lopDeduction = isAlwaysPresent || isFnfProratedCase ? 0 : Math.round(unpaidDays * perDayWage);
      const rawPf = ext.pfDeduction !== undefined ? ext.pfDeduction : Math.round(rawBasicSalary * 0.12);
      const pf = Math.round(rawPf * statDeductionRatio);
      const effectiveEmployerPf = Math.round(employerPf * statDeductionRatio);
      const esic = Math.round((ext.esicDeduction || 0) * statDeductionRatio);
      const employerEsic = Math.round((ext.employerEsicContribution || 0) * statDeductionRatio);
      const pt = ext.ptDeduction !== undefined ? ext.ptDeduction : 200;
      const diwaliBonusDeduction = ext.diwaliBonusSavings !== undefined
        ? ext.diwaliBonusSavings
        : (ext.diwaliBonusDeduction !== undefined ? ext.diwaliBonusDeduction : (grossSalary >= 25000 ? Math.round(rawBasicSalary * 0.0833) : 1125));
      const empCodeLower = String(emp.employee_code || '').trim().toLowerCase();
      const liveLoanEmi = loansList
        .filter(
          (l: any) =>
            l.status === 'active' &&
            Number(l.balanceAmount || 0) > 0 &&
            (l.employeeId === emp.id || (l.employeeCode && String(l.employeeCode).trim().toLowerCase() === empCodeLower))
        )
        .reduce((sum: number, l: any) => sum + Math.min(Number(l.monthlyEmi || 0), Number(l.balanceAmount || 0)), 0);

      const statutoryAndLop = (isFnfProratedCase
        ? pf + effectiveEmployerPf + esic + employerEsic + pt + diwaliBonusDeduction + Number(existingSlip?.tds || ext.tdsMonthly || 0) + Number(ext.otherDeductions || 0)
        : pf + effectiveEmployerPf + esic + employerEsic + pt + diwaliBonusDeduction + Number(existingSlip?.tds || ext.tdsMonthly || 0) + Number(ext.otherDeductions || 0) + lopDeduction);
      const disposableForLoan = Math.max(0, effectiveGrossSalary - statutoryAndLop);
      const loanEmi =
        existingSlip?.loanEmi !== undefined && existingSlip?.loanEmi !== null
          ? Number(existingSlip.loanEmi)
          : Math.min(liveLoanEmi, disposableForLoan);
      const tds = Number(existingSlip?.tds || ext.tdsMonthly || 0);
      const otherDeductions = Number(ext.otherDeductions || 0);

      const fixedDeductions = pf + effectiveEmployerPf + esic + employerEsic + pt + diwaliBonusDeduction + loanEmi + tds + otherDeductions;
      const totalDeductions = fixedDeductions + lopDeduction;
      const netSalary = Math.max(0, effectiveGrossSalary - totalDeductions);

      // Live Net Take-Home Salary earned till today's date
      const dailyNetRate = Math.max(0, (effectiveGrossSalary - fixedDeductions) / workingDays);
      const netSalaryTillToday = isCurrentCycle
        ? Math.max(0, Math.round(dailyNetRate * payableDaysToDate))
        : netSalary;

      return {
        id: String(existingSlip?.id || `gen-${emp.id}-${cycleMonth}-${cycleYear}`),
        employeeId: existingSlip?.employeeId || emp.id,
        employeeCode: emp.employee_code,
        employeeName: emp.name,
        designation: emp.designation,
        department: emp.department,
        avatar: emp.avatar,
        annualCtc,
        grossSalary: effectiveGrossSalary,
        basicSalary,
        hra,
        conveyance,
        advanceBonus,
        specialAllowance,
        pf,
        employerPf: effectiveEmployerPf,
        esic,
        employerEsic,
        pt,
        tds,
        loanEmi,
        diwaliBonusDeduction,
        gratuity: Number(existingSlip?.gratuity || ext.gratuityAccrual || 0),
        workingDays,
        payableDays,
        unpaidDays,
        attendanceRate,
        payableDaysToDate,
        daysElapsed,
        isCurrentCycle,
        lopDeduction,
        totalDeductions,
        netSalary,
        netSalaryTillToday,
        month: existingSlip?.month || cycleMonth,
        year: existingSlip?.year || cycleYear,
        status: (existingSlip?.status === 'paid' ? 'paid' : (isFnfProratedCase ? 'fnf_pending' : (existingSlip?.status || 'processed'))) as any,
        paidOn: existingSlip?.paidOn || 'Pending NEFT Run',
        bankAccount: existingSlip?.bankAccount || (ext.accountNumber ? `${ext.bankName} •••• ${ext.accountNumber.slice(-4)}` : 'HDFC •••• 4092'),
        remarks: existingSlip?.remarks || (isAlwaysPresent
          ? 'Executive Leadership Full Attendance'
          : isFnfProratedCase
          ? `Full & Final Pending (${payableDays}/${workingDays} paid days)`
          : (attRecord && (stats.present || stats.absent)
            ? `${payableDays} Payable Days (${stats.present || 0} Present [${stats.biometricPunches || 0} Bio, ${stats.mobilePunches || 0} Mob], ${stats.halfDay || 0} Half-Day, ${stats.leaves || 0} Leave, ${stats.weeklyOff || 0} Offs). ${unpaidDays > 0 ? `${unpaidDays} day(s) LOP deduction applied.` : 'Zero LOP.'}`
            : 'Standard verified cycle')),
        exitDate: rawExit,
        backendEmployee: emp,
      };
    });
  }, [baseEmployees, payslipsList, cycleAttendanceSummary, selectedCycle]);

  const filteredPayslips: PayrollRecordItem[] = useMemo(() => {
    return allPayrollRecords.filter((p) => {
      const q = debouncedSearch.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (p.employeeName || '').toLowerCase().includes(q) ||
        (p.employeeCode || '').toLowerCase().includes(q) ||
        (p.designation || '').toLowerCase().includes(q);
      const matchesDept = selectedDept === 'all' || p.department === selectedDept;
      const matchesStatus = selectedStatus === 'all' || p.status === selectedStatus;
      const matchesDate = !selectedDate || (p.paidOn && p.paidOn.includes(selectedDate));
      return matchesSearch && matchesDept && matchesStatus && matchesDate;
    });
  }, [allPayrollRecords, debouncedSearch, selectedDept, selectedStatus, selectedDate]);

  const paginatedPayslips = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredPayslips.slice(start, start + itemsPerPage);
  }, [filteredPayslips, currentPage, itemsPerPage]);

  const payrollTotals = useMemo(() => {
    return filteredPayslips.reduce(
      (acc, p) => {
        acc.gross += Number(p.grossSalary) || 0;
        acc.basic += Number(p.basicSalary) || 0;
        acc.allowances += (Number(p.hra) || 0) + (Number(p.conveyance) || 0) + (Number(p.advanceBonus) || 0) + (Number(p.specialAllowance) || 0);
        acc.deductions += Number(p.totalDeductions) || 0;
        acc.net += Number(p.netSalary) || 0;
        acc.netTillToday += Number(p.netSalaryTillToday ?? p.netSalary) || 0;
        acc.annualCtc += Number(p.annualCtc) || 0;
        return acc;
      },
      { gross: 0, basic: 0, allowances: 0, deductions: 0, net: 0, netTillToday: 0, annualCtc: 0 }
    );
  }, [filteredPayslips]);

  const filteredDiwali = useMemo(() => {
    return (diwaliBonusList.length > 0 ? diwaliBonusList : allPayrollRecords).filter((b) => {
      const q = searchTerm.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (b.employeeName || '').toLowerCase().includes(q) ||
        (b.employeeCode || '').toLowerCase().includes(q);
      const matchesDept = selectedDept === 'all' || b.department === selectedDept;
      return matchesSearch && matchesDept;
    });
  }, [diwaliBonusList, allPayrollRecords, searchTerm, selectedDept]);

  const totalMonthlyPayroll = allPayrollRecords.reduce((sum, p) => sum + (p.grossSalary || 0), 0);
  const totalAnnualCtc = allPayrollRecords.reduce((sum, p) => sum + (p.annualCtc || 0), 0);
  const totalNetDisbursement = allPayrollRecords.reduce((sum, p) => sum + (p.netSalary || 0), 0);
  const totalNetTillToday = allPayrollRecords.reduce((sum, p) => sum + (p.netSalaryTillToday ?? p.netSalary ?? 0), 0);
  const avgAttendanceRate =
    allPayrollRecords.length > 0
      ? Math.round(
          allPayrollRecords.reduce((sum, p) => sum + (p.attendanceRate || 100), 0) /
            allPayrollRecords.length
        )
      : 100;
  const totalPayableDays = allPayrollRecords.reduce((sum, p) => sum + (p.payableDays || 30), 0);
  const totalPossibleDays = allPayrollRecords.reduce((sum, p) => sum + (p.workingDays || 30), 0);

  // Personal employee info
  const myPayslips = useMemo(() => {
    const code = (currentUser.employeeCode || '').toLowerCase().trim();
    const id = (currentUser.id || '').toLowerCase().trim();
    const name = (currentUser.name || '').toLowerCase().trim();

    return allPayrollRecords.filter((p) => {
      const pCode = (p.employeeCode || '').toLowerCase().trim();
      const pId = ((p as any).employeeId || '').toLowerCase().trim();
      const pName = (p.employeeName || '').toLowerCase().trim();
      return (
        (code && (pCode === code || pId === code || pId.includes(code))) ||
        (id && (pId === id || pCode === id)) ||
        (name && (pName === name || pName.includes(name)))
      );
    });
  }, [allPayrollRecords, currentUser]);

  const isCurrentUserDailyWage =
    (currentUser as any)?.payType === 'daily_wage' || myPayslips[0]?.payType === 'daily_wage';
  const dailyWageWorkersCount = useMemo(
    () =>
      baseEmployees.filter(
        (e: any) =>
          (e as any).payType === 'daily_wage' &&
          e.status !== 'resigned' &&
          e.status !== 'terminated'
      ).length,
    [baseEmployees]
  );

  const fallbackSalary = isCurrentUserDailyWage ? 0 : ((currentUser as any)?.salary || 50000);
  const myLatestPayslip = myPayslips[0] || {
    id: `ps-${currentUser.id || 'me'}`,
    month: 'October',
    year: 2026,
    payType: isCurrentUserDailyWage ? ('daily_wage' as const) : ('monthly' as const),
    dailyWageRate: isCurrentUserDailyWage ? ((currentUser as any)?.lastWageRate ?? 0) : null,
    paidDays: 0,
    grossSalary: fallbackSalary,
    basicSalary: isCurrentUserDailyWage ? 0 : Math.round(fallbackSalary * 0.6),
    hra: isCurrentUserDailyWage ? 0 : Math.round(fallbackSalary * 0.4),
    conveyance: 0,
    specialAllowance: 0,
    netSalary: isCurrentUserDailyWage ? 0 : Math.round(fallbackSalary * 0.9),
    pf: isCurrentUserDailyWage ? 0 : 1800,
    pt: isCurrentUserDailyWage ? 0 : 200,
    tds: isCurrentUserDailyWage ? 0 : Math.round(fallbackSalary * 0.05),
    totalDeductions: isCurrentUserDailyWage ? 0 : 2000 + Math.round(fallbackSalary * 0.05),
    loanEmi: 0,
    diwaliBonusDeduction: 0,
    status: 'paid' as const,
    paidOn: '—',
    employeeName: currentUser.name,
    employeeCode: currentUser.employeeCode || 'EMP-001',
    department: currentUser.department || 'Engineering',
    designation: currentUser.designation || 'Specialist',
  };

  const displaySlips = useMemo(() => {
    const code = (currentUser.employeeCode || '').toLowerCase().trim();
    const id = (currentUser.id || '').toLowerCase().trim();
    const name = (currentUser.name || '').toLowerCase().trim();

    const filtered = payslipsList.filter((slip: any) => {
      const sCode = (slip.employeeCode || '').toLowerCase().trim();
      const sId = (slip.employeeId || '').toLowerCase().trim();
      const sName = (slip.employeeName || '').toLowerCase().trim();
      return (
        (code && (sCode === code || sId === code || sId.includes(code))) ||
        (id && (sId === id || sCode === id)) ||
        (name && (sName === name || sName.includes(name)))
      );
    });

    if (filtered.length > 0) return filtered;
    if (myPayslips.length > 0) return myPayslips;
    return [myLatestPayslip];
  }, [payslipsList, myPayslips, myLatestPayslip, currentUser]);

  const myDiwaliRecord = diwaliBonusList.find((b) => {
    const code = (currentUser.employeeCode || '').toLowerCase().trim();
    const name = (currentUser.name || '').toLowerCase().trim();
    const bCode = (b.employeeCode || '').toLowerCase().trim();
    const bName = (b.employeeName || '').toLowerCase().trim();
    return (code && bCode === code) || (name && bName === name);
  });

  const myActiveLoans = loansList.filter((l) => {
    const code = (currentUser.employeeCode || '').toLowerCase().trim();
    const name = (currentUser.name || '').toLowerCase().trim();
    const lCode = (l.employeeCode || '').toLowerCase().trim();
    const lName = (l.employeeName || '').toLowerCase().trim();
    return ((code && lCode === code) || (name && lName === name)) && l.status === 'active';
  });

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* 1. TOP LEVEL MODE & SUB-TAB SWITCHER (Inspired by Task Page Top Bar) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-[var(--surface-1)] p-2 rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setActiveSubTab('register')}
            className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
              activeSubTab === 'register'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[var(--surface-2)]'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>{isHRorAdmin ? 'Payroll Register' : 'My Payslips & Compensation'}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-200/70 dark:bg-[var(--surface-2)] font-mono font-bold tabular-nums">
              {isHRorAdmin ? allPayrollRecords.length : myPayslips.length}
            </span>
          </button>

          {isHRorAdmin && (
            <>
              <button
                type="button"
                onClick={() => setActiveSubTab('workers')}
                className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                  activeSubTab === 'workers'
                    ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[var(--surface-2)]'
                }`}
              >
                <Wallet className="w-3.5 h-3.5 text-teal-500" />
                <span>Daily Wage Workers</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold tabular-nums ${
                  activeSubTab === 'workers'
                    ? 'bg-white/20 text-white dark:text-slate-950'
                    : 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                }`}>
                  {dailyWageWorkersCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSubTab('ctc')}
                className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                  activeSubTab === 'ctc'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[var(--surface-2)]'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>CTC & Compensation</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-200/70 dark:bg-[var(--surface-2)] font-mono font-bold tabular-nums">
                  {allPayrollRecords.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSubTab('diwali')}
                className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                  activeSubTab === 'diwali'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[var(--surface-2)]'
                }`}
              >
                <Gift className="w-3.5 h-3.5 text-amber-500" />
                <span>Diwali Bonus Fund</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-200/70 dark:bg-[var(--surface-2)] font-mono font-bold tabular-nums">
                  {diwaliBonusList.length || allPayrollRecords.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSubTab('loans')}
                className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                  activeSubTab === 'loans'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[var(--surface-2)]'
                }`}
              >
                <Coins className="w-3.5 h-3.5 text-purple-500" />
                <span>Loans & Advances</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-200/70 dark:bg-[var(--surface-2)] font-mono font-bold tabular-nums">
                  {loansList.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/employer-pf')}
                className="px-3 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                title="Open full Employer-Side PF Register"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Employer PF</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/reports?key=department-wise-salary')}
                className="px-3 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
                title="Open Department Wise Salary Report"
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>Dept Salary</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/reports?key=branch-wise-salary')}
                className="px-3 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                title="Open Branch Wise Salary Report"
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Branch Salary</span>
              </button>
            </>
          )}
        </div>

        {/* Primary Action Buttons */}
        {isHRorAdmin && (
          <div className="flex items-center gap-2 flex-wrap self-end lg:self-auto">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowApplyLoanModal(true)}
              icon={<Plus className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />}
              className="text-xs rounded-xl"
            >
              Issue Loan
            </Button>

            {hasGeneratedPayslips ? (
              <div
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold select-none cursor-not-allowed"
                title={`Payslips have already been generated for ${selectedCycle} (${generatedPayslipsCount} payslips exist). Re-running payroll is disabled.`}
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Payslips Generated ({generatedPayslipsCount})</span>
              </div>
            ) : (
              <Button
                size="sm"
                variant="outline"
                onClick={handleGeneratePayroll}
                isLoading={isGenerating}
                loadingText="Generating Payslips..."
                icon={<FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />}
                className="text-xs rounded-xl font-semibold border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 shadow-xs"
                title={`Generate and publish official payslips for ${selectedCycle} so employees can view them in the mobile app and portal`}
              >
                Generate Payslips
              </Button>
            )}

            <Button
              size="sm"
              variant="primary"
              onClick={handleDisburseAll}
              isLoading={isDisbursing}
              loadingText="Disbursing..."
              icon={<Check className="w-3.5 h-3.5 text-emerald-400" />}
              className="text-xs rounded-xl"
            >
              Disburse All NEFT
            </Button>
          </div>
        )}
      </div>

      {/* Post-Generation Notices for Exited Staff & Stale Payslips & Active Loans */}
      {generationSummaryNotice && (
        <div className="p-4 rounded-2xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 shadow-sm relative animate-in fade-in slide-in-from-top-2">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 mt-0.5">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="space-y-1 text-xs text-amber-900 dark:text-amber-200">
                <p className="font-semibold text-sm">
                  Payroll Generation Audit: {generationSummaryNotice.processedEmployeesCount} Processed, {generationSummaryNotice.skippedExitedCount} Exited Employees Skipped
                </p>

                {generationSummaryNotice.skippedExitedCount > 0 && (
                  <p className="text-amber-800 dark:text-amber-300">
                    ℹ️ {generationSummaryNotice.skippedExitedCount} exited staff were skipped because their exit date preceded this cycle month.
                  </p>
                )}

                {generationSummaryNotice.staleExitedPayslips.length > 0 && (
                  <div className="mt-2 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300">
                    <p className="font-bold flex items-center gap-1.5">
                      ⚠️ Stale Payslips Detected ({generationSummaryNotice.staleExitedPayslips.length})
                    </p>
                    <p className="text-[11px] mt-0.5">
                      The following employees already had payslips in this cycle despite having exited prior to it:
                    </p>
                    <ul className="list-disc list-inside mt-1 space-y-0.5 font-mono text-[11px]">
                      {generationSummaryNotice.staleExitedPayslips.map((s: any) => (
                        <li key={s.payslipId}>
                          {s.employeeName} ({s.employeeCode}) — Status: {s.status}, Net: ₹{Number(s.netSalary).toLocaleString('en-IN')}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {generationSummaryNotice.exitedEmployeesWithActiveLoan.length > 0 && (
                  <div className="mt-2 p-2.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-purple-800 dark:text-purple-300">
                    <p className="font-bold flex items-center gap-1.5">
                      🏦 Exited Employees with Outstanding Loan Balance ({generationSummaryNotice.exitedEmployeesWithActiveLoan.length})
                    </p>
                    <p className="text-[11px] mt-0.5">
                      HR action required: manually settle remaining balances for these exited staff (no automatic EMI was deducted after exit):
                    </p>
                    <ul className="list-disc list-inside mt-1 space-y-0.5 font-mono text-[11px]">
                      {generationSummaryNotice.exitedEmployeesWithActiveLoan.map((l: any) => (
                        <li key={l.loanId}>
                          {l.employeeName} ({l.employeeCode}) — {l.loanType}: ₹{Number(l.balanceAmount).toLocaleString('en-IN')} remaining balance
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setGenerationSummaryNotice(null)}
              className="p-1 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/40 cursor-pointer"
              title="Dismiss notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 2. METRIC CARDS (Inspired by Task Page Metric Cards) */}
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
            subtitle={
              allPayrollRecords[0]?.isCurrentCycle
                ? `Till Today (${allPayrollRecords[0]?.daysElapsed}th): ₹${(totalNetTillToday / 100000).toFixed(2)} Lakhs`
                : 'Auto-NEFT via HDFC Bank'
            }
            icon={CheckCircle}
            accentColor="blue"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="Monthly Net Take-Home"
            value={myLatestPayslip ? `₹${myLatestPayslip.netSalary?.toLocaleString('en-IN')}` : '₹48,701'}
            subtitle={
              myLatestPayslip?.isCurrentCycle && myLatestPayslip?.netSalaryTillToday
                ? `Earned Till Today (${myLatestPayslip.daysElapsed}th): ₹${myLatestPayslip.netSalaryTillToday.toLocaleString('en-IN')}`
                : 'Directly credited to bank'
            }
            icon={CreditCard}
            accentColor="brand"
          />
          <MetricCard
            title={isCurrentUserDailyWage ? 'Daily Wage Rate' : 'Diwali Bonus Pool'}
            value={
              isCurrentUserDailyWage
                ? (myLatestPayslip?.dailyWageRate ? `₹${myLatestPayslip.dailyWageRate.toLocaleString('en-IN')}/day` : 'Pending Rate')
                : (myDiwaliRecord ? `₹${myDiwaliRecord.currentBonusBalance?.toLocaleString('en-IN')}` : '₹2,499')
            }
            subtitle={
              isCurrentUserDailyWage
                ? `Paid Days: ${myLatestPayslip?.paidDays ?? myLatestPayslip?.payableDays ?? 0}d`
                : 'Disbursement: Diwali 2026'
            }
            icon={isCurrentUserDailyWage ? Wallet : Gift}
            accentColor={isCurrentUserDailyWage ? 'emerald' : 'amber'}
          />
          <MetricCard
            title="Active Loan EMI Cut"
            value={myLatestPayslip?.loanEmi ? `₹${myLatestPayslip.loanEmi.toLocaleString('en-IN')}` : '₹0'}
            subtitle={myActiveLoans.length > 0 ? `Balance: ₹${myActiveLoans[0].balanceAmount.toLocaleString('en-IN')}` : 'No active loans'}
            icon={Coins}
            accentColor="purple"
          />
          <MetricCard
            title={isCurrentUserDailyWage ? 'Earned Before Deductions' : 'Statutory PF & Tax Cut'}
            value={
              isCurrentUserDailyWage
                ? `₹${(myLatestPayslip?.grossSalary || 0).toLocaleString('en-IN')}`
                : (myLatestPayslip ? `₹${((myLatestPayslip.pf || 0) + (myLatestPayslip.pt || 0)).toLocaleString('en-IN')}` : '₹3,800')
            }
            subtitle={isCurrentUserDailyWage ? 'Daily Wage × Paid Days' : 'PF Escrow & Professional Tax'}
            icon={ShieldAlert}
            accentColor="blue"
          />
        </div>
      )}

      {/* 3. MAIN CONTENT CARDS (Inspired by Task Page Layout & Controls) */}
      {isHRorAdmin ? (
        activeSubTab === 'workers' ? (
          <DailyWageWorkersSection
            selectedPeriodKey={selectedPeriodKey}
            selectedCycleLabel={selectedCycle === 'all' ? periodInfo.selectedLabel : selectedCycle}
            isCurrentMonth={periodInfo.isCurrentMonth}
            isMonthEnded={periodInfo.isMonthEnded}
            isFutureMonth={periodInfo.isFutureMonth}
            onGenerated={loadPayrollData}
            onViewPayslip={(p) => setModalState((prev) => ({ ...prev, viewPayslip: p }))}
          />
        ) : activeSubTab === 'register' ? (
          /* ENTERPRISE PAYROLL REGISTER */
          <Card>
            {/* Header & View Controls */}
            <div className="space-y-4 mb-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Enterprise Payroll Register
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    CTC structures, biometric attendance audit, statutory deductions & net disbursal
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {/* Export Actions */}
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleExportRegister}
                      disabled={isExporting}
                      icon={<Download className="w-3.5 h-3.5 text-slate-500" />}
                      className="text-xs rounded-xl"
                    >
                      CSV
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleExportNeft}
                      disabled={isExporting}
                      icon={<Download className="w-3.5 h-3.5 text-slate-500" />}
                      className="text-xs rounded-xl"
                    >
                      NEFT
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleExportTally}
                      className="text-xs rounded-xl hidden sm:inline-flex"
                    >
                      Tally
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleExportZoho}
                      className="text-xs rounded-xl hidden sm:inline-flex"
                    >
                      Zoho
                    </Button>
                    {isHRorAdmin && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setShowSpineReconcileModal(true)}
                        className="text-xs rounded-xl hidden sm:inline-flex border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                      >
                        Spine Reconcile
                      </Button>
                    )}
                  </div>

                  {/* Layout Mode Toggles (Table vs Card View) */}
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

              {/* Filter and Search Bar Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 xl:grid-cols-7 gap-2.5 pt-2 border-t border-slate-100 dark:border-[var(--color-border)] text-xs">
                {/* Search */}
                <div className="lg:col-span-2 xl:col-span-2 relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search employee name, code, designation..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-7 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 text-xs transition-colors"
                  />
                  {searchTerm && (
                    <button
                      onClick={() => setSearchTerm('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Month / Pay Cycle Navigator */}
                <div className="lg:col-span-1 xl:col-span-2">
                  <div className="flex items-center gap-1 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] p-0.5">
                    <button
                      type="button"
                      onClick={handlePrevCycle}
                      disabled={PAYROLL_CYCLES.indexOf(selectedCycle) >= PAYROLL_CYCLES.length - 1}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-white dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                      title="Previous Month/Cycle"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <select
                      value={selectedCycle}
                      onChange={(e) => setSelectedCycle(e.target.value)}
                      className="w-full bg-transparent px-1 py-1 text-slate-700 dark:text-slate-200 text-xs font-medium focus:outline-none cursor-pointer"
                    >
                      {PAYROLL_CYCLES.map((cycle) => (
                        <option key={cycle} value={cycle}>
                          {cycle} {cycle === CURRENT_IST_PERIOD_LABEL ? '(Current)' : ''}
                        </option>
                      ))}
                      <option value="all">All Pay Cycles</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleNextCycle}
                      disabled={PAYROLL_CYCLES.indexOf(selectedCycle) <= 0}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-white dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                      title="Next Month/Cycle"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Specific Date Filter */}
                <div className="relative">
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 text-xs focus:outline-none cursor-pointer"
                    title="Filter by payment/disbursement date"
                  />
                  {selectedDate && (
                    <button
                      type="button"
                      onClick={() => setSelectedDate('')}
                      className="absolute right-6 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold"
                      title="Clear date filter"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Status Filter */}
                <div>
                  <select
                    value={selectedStatus}
                    onChange={(e) => setSelectedStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 text-xs focus:outline-none cursor-pointer"
                  >
                    <option value="all">All Status</option>
                    <option value="paid">Paid</option>
                    <option value="processed">Processed</option>
                    <option value="pending">Pending</option>
                  </select>
                </div>

                {/* Department Filter */}
                <div>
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
                </div>

                {/* Filter Actions */}
                <div className="flex items-center justify-between sm:justify-end gap-2">
                  {searchTerm || selectedDept !== 'all' || selectedCycle !== CURRENT_IST_PERIOD_LABEL || selectedStatus !== 'all' || selectedDate ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchTerm('');
                        setSelectedDept('all');
                        setSelectedCycle(CURRENT_IST_PERIOD_LABEL);
                        setSelectedStatus('all');
                        setSelectedDate('');
                      }}
                      className="inline-flex items-center gap-1 text-xs text-brand-600 dark:text-brand-400 hover:underline font-semibold"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium whitespace-nowrap">
                      {filteredPayslips.length} of {allPayrollRecords.length} records
                    </span>
                  )}
                </div>
              </div>

              {/* Active Filter Tags */}
              {(selectedDate || selectedStatus !== 'all' || (selectedCycle !== CURRENT_IST_PERIOD_LABEL && selectedCycle !== 'all')) && (
                <div className="flex items-center gap-2 flex-wrap pt-2">
                  <span className="text-[11px] text-slate-400 font-medium">Active Filters:</span>
                  {selectedCycle !== CURRENT_IST_PERIOD_LABEL && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-brand-50 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300 border border-brand-200 dark:border-brand-800">
                      Cycle: {selectedCycle}
                      <button type="button" onClick={() => setSelectedCycle(CURRENT_IST_PERIOD_LABEL)} className="hover:text-brand-900 dark:hover:text-white">✕</button>
                    </span>
                  )}
                  {selectedDate && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                      Date: {selectedDate}
                      <button type="button" onClick={() => setSelectedDate('')} className="hover:text-indigo-900 dark:hover:text-white">✕</button>
                    </span>
                  )}
                  {selectedStatus !== 'all' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                      Status: {selectedStatus}
                      <button type="button" onClick={() => setSelectedStatus('all')} className="hover:text-amber-900 dark:hover:text-white">✕</button>
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* In-Progress Current Month Notice Banner */}
            {periodInfo.isCurrentMonth && !periodInfo.isMonthEnded && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 mb-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-xs">
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <div>
                    <span className="font-bold">{selectedCycle} is currently in progress</span>
                    <span className="text-amber-700 dark:text-amber-300 ml-1">
                      (Day {periodInfo.daysElapsed} of {periodInfo.daysInMonth}). Attendance and duties are ongoing.
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const prevIdx = PAYROLL_CYCLES.indexOf(selectedCycle);
                      if (prevIdx !== -1 && prevIdx + 1 < PAYROLL_CYCLES.length) {
                        setSelectedCycle(PAYROLL_CYCLES[prevIdx + 1]);
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-[11px] transition-colors shadow-xs"
                  >
                    View Last Completed Month ({PAYROLL_CYCLES[PAYROLL_CYCLES.indexOf(selectedCycle) + 1] || 'Previous'})
                  </button>
                </div>
              </div>
            )}

            {/* Display Mode: Table or Card View */}
            {filteredPayslips.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] flex items-center justify-center mx-auto text-slate-400">
                  <User className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">
                  No payroll records match your active filters
                </h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  Try adjusting your search query, department selection, or pay cycle.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSearchTerm('');
                    setSelectedDept('all');
                    setSelectedCycle(CURRENT_IST_PERIOD_LABEL);
                    setSelectedStatus('all');
                    setSelectedDate('');
                  }}
                  className="text-xs rounded-xl"
                >
                  Reset Filters
                </Button>
              </div>
            ) : layoutMode === 'table' ? (
              /* TABLE VIEW (Standardized with Tasks View Table) */
              <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-[var(--surface-2)] border-b border-slate-200/80 dark:border-[var(--color-border)] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                      <th className="py-3 px-4">Employee</th>
                      <th className="py-3 px-4">Department</th>
                      <th className="py-3 px-4 text-right">Annual CTC</th>
                      <th className="py-3 px-4 text-right">Monthly Gross</th>
                      <th className="py-3 px-4 text-center">Attendance</th>
                      <th className="py-3 px-4 text-right">Basic</th>
                      <th className="py-3 px-4 text-right">Allowances</th>
                      <th className="py-3 px-4 text-right">Deductions</th>
                      <th className="py-3 px-4 text-right">Net Take-Home</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                    {paginatedPayslips.map((p) => {
                      const isExpanded = expandedEmpCode === p.employeeCode;
                      const allowancesSum =
                        (Number(p.hra) || 0) +
                        (Number(p.conveyance) || 0) +
                        (Number(p.advanceBonus) || 0) +
                        (Number(p.specialAllowance) || 0);

                      return (
                        <React.Fragment key={p.id || p.employeeCode}>
                          <tr
                            onClick={() => setExpandedEmpCode(isExpanded ? null : (p.employeeCode || null))}
                            className={`cursor-pointer transition-colors ${
                              isExpanded
                                ? 'bg-slate-50/90 dark:bg-[var(--surface-2)]/60'
                                : 'hover:bg-slate-50/80 dark:hover:bg-[var(--surface-2)]/40'
                            }`}
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2.5">
                                <Avatar
                                  src={p.avatar}
                                  name={p.employeeName}
                                  className="w-8 h-8 rounded-full ring-1 ring-slate-200 dark:ring-[var(--surface-3)]"
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <p className="font-semibold text-slate-900 dark:text-white leading-tight truncate">
                                      {p.employeeName}
                                    </p>
                                    {p.payType === 'daily_wage' && (
                                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-300 dark:border-teal-700/60 whitespace-nowrap">
                                        Daily wage
                                      </span>
                                    )}
                                    {(p.remarks?.toLowerCase().includes('exited on') || (p.exitDate && (() => {
                                      const parts = String(p.exitDate).split('-');
                                      if (parts.length === 3) {
                                        const exitM = parseInt(parts[1], 10) - 1;
                                        const exitY = parseInt(parts[0], 10);
                                        const { cycleMonth, cycleYear } = getCycleParts();
                                        const cycleM = ['january','february','march','april','may','june','july','august','september','october','november','december'].indexOf(cycleMonth.toLowerCase());
                                        return exitM === cycleM && exitY === cycleYear;
                                      }
                                      return false;
                                    })())) && (
                                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60 shadow-xs whitespace-nowrap">
                                        Prorated: exited {p.exitDate
                                          ? new Date(p.exitDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
                                          : (p.remarks?.match(/Exited on ([^:]+):/)?.[1] || 'Exit')}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1.5 mt-0.5">
                                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                                      #{p.employeeCode}
                                    </span>
                                    <span className="text-[10px] text-slate-400 dark:text-slate-500 truncate max-w-[120px]">
                                      • {p.designation}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-4">
                              <span className="px-2 py-0.5 rounded-md text-[10px] bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 font-medium border border-slate-200/60 dark:border-[var(--color-border)]">
                                {p.department}
                              </span>
                            </td>

                            <td className="py-3 px-4 text-right tabular-nums font-semibold text-slate-900 dark:text-white text-[11px] whitespace-nowrap">
                              {p.payType === 'daily_wage' ? (
                                <span className="text-teal-700 dark:text-teal-300 font-mono">
                                  {p.dailyWageRate ? `₹${p.dailyWageRate.toLocaleString('en-IN')}/day` : 'Wage not set'}
                                </span>
                              ) : (
                                <>₹{(Number(p.annualCtc) / 100000).toFixed(2)} LPA</>
                              )}
                            </td>

                            <td className="py-3 px-4 text-right tabular-nums font-semibold text-slate-900 dark:text-white">
                              ₹{p.grossSalary?.toLocaleString('en-IN')}
                            </td>

                            <td className="py-3 px-4 text-center">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setInspectAttendanceEmp(p);
                                }}
                                className="text-center group hover:bg-slate-100 dark:hover:bg-[var(--surface-2)] p-1.5 rounded-xl transition-all cursor-pointer border border-transparent hover:border-slate-200 dark:hover:border-[var(--color-border)] inline-block"
                                title="Click to inspect monthly attendance audit"
                              >
                                <div className="flex items-center justify-center gap-1.5">
                                  <span className="font-semibold text-slate-900 dark:text-white text-[11px] tabular-nums">
                                    {p.payType === 'daily_wage' ? `${p.paidDays ?? p.payableDays}d paid` : `${p.payableDays}/${p.workingDays}d`}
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
                                {p.payType === 'daily_wage' ? (
                                  <span className="text-[10px] text-teal-700 dark:text-teal-400 font-medium block mt-0.5">
                                    Daily Wage
                                  </span>
                                ) : p.unpaidDays > 0 ? (
                                  <span className="text-[10px] text-rose-600 dark:text-rose-400 font-medium flex items-center justify-center gap-1 mt-0.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                                    <span>-{p.unpaidDays}d (-₹{p.lopDeduction?.toLocaleString('en-IN')})</span>
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium block mt-0.5">
                                    Full Pay
                                  </span>
                                )}
                                {p.isCurrentCycle && p.payableDaysToDate !== undefined && (
                                  <span className="text-[9px] text-slate-500 dark:text-slate-400 block mt-0.5 font-medium">
                                    Till {p.daysElapsed}th: {p.payableDaysToDate}d
                                  </span>
                                )}
                              </button>
                            </td>

                            <td className="py-3 px-4 text-right tabular-nums text-slate-600 dark:text-slate-400">
                              ₹{p.basicSalary?.toLocaleString('en-IN')}
                            </td>

                            <td className="py-3 px-4 text-right tabular-nums text-slate-600 dark:text-slate-400">
                              <span title={`HRA: ₹${p.hra} • Conv: ₹${p.conveyance}${p.advanceBonus ? ` • Adv Bonus: ₹${p.advanceBonus}` : ''} • Spl: ₹${p.specialAllowance}`}>
                                ₹{allowancesSum.toLocaleString('en-IN')}
                              </span>
                            </td>

                            <td className="py-3 px-4 text-right tabular-nums">
                              <div className="space-y-0.5">
                                <span className="text-rose-600 dark:text-rose-400 font-semibold block">
                                  -₹{p.totalDeductions?.toLocaleString('en-IN')}
                                </span>
                                <span className="text-[9px] text-slate-500 dark:text-slate-400 block font-medium">
                                  PF: ₹{p.pf}
                                  {p.employerPf > 0 ? ` + ER: ₹${p.employerPf}` : ''}
                                  {p.esic > 0 ? ` • ESIC: ₹${p.esic}` : ''}
                                  {p.employerEsic > 0 ? ` • ER ESIC: ₹${p.employerEsic}` : ''}
                                  {p.loanEmi > 0 ? ` • Ln: ₹${p.loanEmi}` : ''}
                                </span>
                              </div>
                            </td>

                            <td className="py-3 px-4 text-right tabular-nums">
                              <div className="font-bold text-emerald-700 dark:text-emerald-400 text-sm whitespace-nowrap">
                                ₹{p.netSalary?.toLocaleString('en-IN')}
                              </div>
                              {p.isCurrentCycle && p.netSalaryTillToday !== undefined && (
                                <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5 whitespace-nowrap flex items-center justify-end gap-1">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                  <span>Till Today ({p.daysElapsed}th): ₹{p.netSalaryTillToday?.toLocaleString('en-IN')}</span>
                                </div>
                              )}
                            </td>

                            <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant={isExpanded ? 'primary' : 'outline'}
                                  onClick={() => setExpandedEmpCode(isExpanded ? null : (p.employeeCode || null))}
                                  icon={isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                  className="text-[10px] py-1 px-2.5 font-bold rounded-xl"
                                  title="Expand full CTC structure and attendance audit"
                                >
                                  {isExpanded ? 'Hide' : 'CTC'}
                                </Button>

                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setModalState((prev) => ({ ...prev, viewPayslip: p }))}
                                  icon={<Eye className="w-3 h-3" />}
                                  className="text-[10px] py-1 px-2 rounded-xl"
                                  title="View certified salary slip"
                                >
                                  Slip
                                </Button>
                              </div>
                            </td>
                          </tr>

                          {/* Expandable Inline Inspection Drawer */}
                          {isExpanded && (
                            <tr key={`${p.id || p.employeeCode}-expanded`} className="bg-slate-50/90 dark:bg-[var(--surface-2)]/40 border-b border-slate-200 dark:border-[var(--color-border)]">
                              <td colSpan={10} className="p-4 sm:p-5">
                                <div className="rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/90 dark:border-[var(--color-border)] shadow-xs p-4 space-y-4">
                                  {/* Header */}
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-[var(--color-border)]">
                                    <div className="flex items-center gap-3">
                                      <Avatar
                                        src={p.avatar}
                                        name={p.employeeName}
                                        className="w-10 h-10 rounded-full ring-2 ring-brand-500/30"
                                      />
                                      <div>
                                        <div className="flex items-center gap-2 flex-wrap">
                                          <h4 className="font-bold text-sm text-slate-900 dark:text-white">{p.employeeName}</h4>
                                          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300">
                                            Code: {p.employeeCode}
                                          </span>
                                          <Badge variant="brand">{p.department}</Badge>
                                        </div>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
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
                                        className="text-xs rounded-xl"
                                      >
                                        Full Payslip
                                      </Button>

                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => {
                                          if (p.payType === 'daily_wage') {
                                            setActiveSubTab('workers');
                                            return;
                                          }
                                          setModalState((prev) => ({
                                            ...prev,
                                            editCompensation: {
                                              ...(p.backendEmployee || p),
                                              targetCycle: selectedCycle,
                                              targetPeriodKey: selectedPeriodKey,
                                            },
                                          }));
                                        }}
                                        icon={<Sliders className="w-3.5 h-3.5 text-purple-600" />}
                                        className="text-xs rounded-xl"
                                      >
                                        {p.payType === 'daily_wage' ? 'Manage Wage' : 'Edit CTC'}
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
                                        className="text-xs rounded-xl"
                                      >
                                        Issue Loan
                                      </Button>
                                    </div>
                                  </div>

                                  {/* 3-Column Inspection Grid */}
                                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    {/* Column 1: CTC Structure / Daily Wage Breakdown */}
                                    {p.payType === 'daily_wage' ? (
                                      <div className="p-3.5 rounded-xl bg-teal-50/40 dark:bg-teal-950/20 border border-teal-200/70 dark:border-teal-800/40 space-y-2.5">
                                        <div className="flex items-center justify-between">
                                          <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                            <Wallet className="w-3.5 h-3.5 text-teal-600" />
                                            <span>Daily Wage Breakdown</span>
                                          </span>
                                          <span className="text-[11px] font-mono font-bold text-teal-800 dark:text-teal-300 bg-teal-100 dark:bg-teal-950/60 px-2 py-0.5 rounded-full border border-teal-200 dark:border-teal-800">
                                            Daily Wage
                                          </span>
                                        </div>
                                        <div className="space-y-1.5 text-[11px]">
                                          <div className="flex justify-between py-1 border-b border-teal-200/50 dark:border-teal-800/40">
                                            <span className="text-slate-500 dark:text-slate-400">Daily Wage Rate:</span>
                                            <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                                              {p.dailyWageRate ? `₹${p.dailyWageRate.toLocaleString('en-IN')}/day` : 'Not set'}
                                            </span>
                                          </div>
                                          <div className="flex justify-between py-1 border-b border-teal-200/50 dark:border-teal-800/40">
                                            <span className="text-slate-500 dark:text-slate-400">Paid Days:</span>
                                            <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                                              {p.paidDays ?? p.payableDays ?? 0} days
                                            </span>
                                          </div>
                                          <div className="flex justify-between py-1 border-b border-teal-200/50 dark:border-teal-800/40">
                                            <span className="text-slate-500 dark:text-slate-400">Holidays (Unpaid) / Worked Hol:</span>
                                            <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                                              {p.payBreakdown?.holidays ?? 0}d / {p.payBreakdown?.workedOnHoliday ?? 0}d
                                            </span>
                                          </div>
                                          <div className="flex justify-between py-1 font-bold text-teal-900 dark:text-teal-200 bg-teal-100/60 dark:bg-teal-950/40 px-2 rounded-lg">
                                            <span>Earned Amount:</span>
                                            <span className="font-mono">₹{p.grossSalary.toLocaleString('en-IN')}</span>
                                          </div>
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] space-y-2.5">
                                        <div className="flex items-center justify-between">
                                          <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                            <CreditCard className="w-3.5 h-3.5 text-brand-600" />
                                            <span>Cost to Company (CTC)</span>
                                          </span>
                                          <span className="text-[11px] font-mono font-bold text-brand-700 dark:text-brand-300 bg-brand-50 dark:bg-brand-950/40 px-2 py-0.5 rounded-full border border-brand-200/60 dark:border-brand-800/60">
                                            ₹{(Number(p.annualCtc) / 100000).toFixed(2)} LPA
                                          </span>
                                        </div>

                                        <div className="space-y-1.5 text-[11px]">
                                          <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-[var(--color-border)]">
                                            <span className="text-slate-500 dark:text-slate-400">Monthly Gross Salary:</span>
                                            <span className="font-mono font-bold text-slate-800 dark:text-slate-200">₹{p.grossSalary.toLocaleString('en-IN')}</span>
                                          </div>
                                          <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-[var(--color-border)]">
                                            <span className="text-slate-500 dark:text-slate-400">Basic Pay ({p.grossSalary > 0 ? `${Math.round((p.basicSalary / p.grossSalary) * 100)}%` : '60%'}):</span>
                                            <span className="font-mono font-medium text-slate-800 dark:text-slate-200">₹{p.basicSalary.toLocaleString('en-IN')}</span>
                                          </div>
                                          <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-[var(--color-border)]">
                                            <span className="text-slate-500 dark:text-slate-400">House Rent Allowance (HRA):</span>
                                            <span className="font-mono font-medium text-slate-800 dark:text-slate-200">₹{p.hra.toLocaleString('en-IN')}</span>
                                          </div>
                                          <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-[var(--color-border)]">
                                            <span className="text-slate-500 dark:text-slate-400">Conveyance Allowance:</span>
                                            <span className="font-mono font-medium text-slate-800 dark:text-slate-200">₹{p.conveyance.toLocaleString('en-IN')}</span>
                                          </div>
                                          {Number(p.advanceBonus || 0) > 0 && (
                                            <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-[var(--color-border)]">
                                              <span className="text-slate-500 dark:text-slate-400">Advance Bonus:</span>
                                              <span className="font-mono font-medium text-amber-700 dark:text-amber-400">₹{Number(p.advanceBonus).toLocaleString('en-IN')}</span>
                                            </div>
                                          )}
                                          <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-[var(--color-border)]">
                                            <span className="text-slate-500 dark:text-slate-400">Special Allowance:</span>
                                            <span className="font-mono font-medium text-slate-800 dark:text-slate-200">₹{p.specialAllowance.toLocaleString('en-IN')}</span>
                                          </div>
                                          <div className="flex justify-between py-1 font-bold text-brand-900 dark:text-brand-200 bg-brand-50/60 dark:bg-brand-950/40 px-2 rounded-lg">
                                            <span>Total Monthly Gross:</span>
                                            <span className="font-mono">₹{p.grossSalary.toLocaleString('en-IN')}</span>
                                          </div>
                                        </div>
                                      </div>
                                    )}

                                    {/* Column 2: Attendance & LOP Audit */}
                                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] space-y-2.5">
                                      <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                          <Clock className="w-3.5 h-3.5 text-blue-600" />
                                          <span>Attendance & LOP Audit</span>
                                        </span>
                                        <span
                                          className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                                            p.attendanceRate >= 95
                                              ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                                              : 'bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                                          }`}
                                        >
                                          {p.attendanceRate}% Present
                                        </span>
                                      </div>

                                      <div className="space-y-1.5 text-[11px]">
                                        <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-[var(--color-border)]">
                                          <span className="text-slate-500 dark:text-slate-400">Cycle Working Days:</span>
                                          <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{p.workingDays} Days</span>
                                        </div>
                                        <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-[var(--color-border)]">
                                          <span className="text-slate-500 dark:text-slate-400">Present / Payable Days:</span>
                                          <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                                            {p.payableDays} Days {p.isCurrentCycle && p.payableDaysToDate !== undefined ? `(${p.payableDaysToDate}d to date)` : ''}
                                          </span>
                                        </div>
                                        {p.isCurrentCycle && (
                                          <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-[var(--color-border)] bg-blue-50/50 dark:bg-blue-950/20 px-1 rounded text-blue-800 dark:text-blue-300">
                                            <span>Elapsed In Cycle (Till Today):</span>
                                            <span className="font-mono font-bold">{p.daysElapsed} of {p.workingDays} Days</span>
                                          </div>
                                        )}
                                        <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-[var(--color-border)]">
                                          <span className="text-slate-500 dark:text-slate-400">Unpaid Absences (LOP):</span>
                                          <span
                                            className={`font-mono font-bold ${
                                              p.unpaidDays > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-300'
                                            }`}
                                          >
                                            {p.unpaidDays} Day(s)
                                          </span>
                                        </div>
                                        <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-[var(--color-border)]">
                                          <span className="text-slate-500 dark:text-slate-400">Per-Day Wage Rate:</span>
                                          <span className="font-mono text-slate-700 dark:text-slate-300">
                                            ₹{Math.round(p.grossSalary / p.workingDays).toLocaleString('en-IN')}/day
                                          </span>
                                        </div>
                                        <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-[var(--color-border)]">
                                          <span className="text-slate-500 dark:text-slate-400">LOP Salary Deduction:</span>
                                          <span
                                            className={`font-mono font-bold ${
                                              p.lopDeduction > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'
                                            }`}
                                          >
                                            {p.lopDeduction > 0 ? `-₹${p.lopDeduction.toLocaleString('en-IN')}` : '₹0 (Zero LOP)'}
                                          </span>
                                        </div>
                                        <div className="flex justify-between py-1 text-slate-600 dark:text-slate-400 bg-slate-100/60 dark:bg-[var(--surface-3)] px-2 rounded-lg text-[10px]">
                                          <span>Regularization:</span>
                                          <span className="font-medium">{p.remarks || 'Standard verified cycle'}</span>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Column 3: Deductions & Net Take Home */}
                                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] space-y-2.5">
                                      <div className="flex items-center justify-between">
                                        <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                          <Calculator className="w-3.5 h-3.5 text-purple-600" />
                                          <span>Deductions & Net Pay</span>
                                        </span>
                                        <span className="text-[11px] font-mono font-bold text-rose-600 dark:text-rose-400">
                                          -₹{p.totalDeductions.toLocaleString('en-IN')}
                                        </span>
                                      </div>

                                      <div className="space-y-1 text-[11px]">
                                        <div className="flex justify-between py-0.5">
                                          <span className="text-slate-500 dark:text-slate-400">Provident Fund (PF EE):</span>
                                          <span className="font-mono text-rose-600 dark:text-rose-400 font-medium">₹{p.pf.toLocaleString('en-IN')}</span>
                                        </div>
                                        {p.employerPf > 0 && (
                                          <div className="flex justify-between py-0.5">
                                            <span className="text-slate-500 dark:text-slate-400">Employer PF (ER Cut):</span>
                                            <span className="font-mono text-amber-700 dark:text-amber-400 font-medium">₹{p.employerPf.toLocaleString('en-IN')}</span>
                                          </div>
                                        )}
                                        {p.esic > 0 && (
                                          <div className="flex justify-between py-0.5">
                                            <span className="text-slate-500 dark:text-slate-400">ESIC (EE):</span>
                                            <span className="font-mono text-rose-600 dark:text-rose-400 font-medium">₹{p.esic.toLocaleString('en-IN')}</span>
                                          </div>
                                        )}
                                        {p.employerEsic > 0 && (
                                          <div className="flex justify-between py-0.5">
                                            <span className="text-slate-500 dark:text-slate-400">Employer ESIC (ER Cut):</span>
                                            <span className="font-mono text-amber-700 dark:text-amber-400 font-medium">₹{p.employerEsic.toLocaleString('en-IN')}</span>
                                          </div>
                                        )}
                                        <div className="flex justify-between py-0.5">
                                          <span className="text-slate-500 dark:text-slate-400">Professional Tax (PT):</span>
                                          <span className="font-mono text-rose-600 dark:text-rose-400 font-medium">₹{p.pt.toLocaleString('en-IN')}</span>
                                        </div>
                                        {p.loanEmi > 0 && (
                                          <div className="flex justify-between py-0.5">
                                            <span className="text-purple-700 dark:text-purple-400 font-medium">Loan Recovery EMI:</span>
                                            <span className="font-mono text-purple-700 dark:text-purple-400 font-bold">₹{p.loanEmi.toLocaleString('en-IN')}</span>
                                          </div>
                                        )}
                                        <div className="flex justify-between py-0.5">
                                          <span className="text-amber-700 dark:text-amber-400 font-medium">Diwali Bonus Savings:</span>
                                          <span className={`font-mono font-bold ${(p.diwaliBonusDeduction ?? 0) > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-slate-400 dark:text-slate-500'}`}>
                                            ₹{(p.diwaliBonusDeduction ?? 0).toLocaleString('en-IN')}
                                          </span>
                                        </div>
                                        {p.lopDeduction > 0 && (
                                          <div className="flex justify-between py-0.5">
                                            <span className="text-rose-600 dark:text-rose-400 font-medium">Attendance LOP Cut:</span>
                                            <span className="font-mono text-rose-600 dark:text-rose-400 font-bold">₹{p.lopDeduction.toLocaleString('en-IN')}</span>
                                          </div>
                                        )}
                                        <div className="pt-2 border-t border-slate-200 dark:border-[var(--color-border)] flex justify-between items-center font-bold bg-emerald-50/80 dark:bg-emerald-950/40 px-2 py-1 rounded-lg text-emerald-900 dark:text-emerald-200">
                                          <span className="text-xs">Net In-Hand Pay:</span>
                                          <span className="font-mono text-sm text-emerald-700 dark:text-emerald-300">₹{p.netSalary.toLocaleString('en-IN')}</span>
                                        </div>
                                        {p.isCurrentCycle && p.netSalaryTillToday !== undefined && (
                                          <div className="flex justify-between items-center font-bold bg-emerald-100/70 dark:bg-emerald-900/40 px-2 py-1 rounded-lg text-emerald-900 dark:text-emerald-200 text-[11px] mt-1 border border-emerald-300 dark:border-emerald-700">
                                            <span>Earned Till Today ({p.daysElapsed}th):</span>
                                            <span className="font-mono text-xs text-emerald-800 dark:text-emerald-300">₹{p.netSalaryTillToday.toLocaleString('en-IN')}</span>
                                          </div>
                                        )}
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
                  <tfoot className="bg-slate-100/90 dark:bg-[var(--surface-3)] font-semibold border-t-2 border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white">
                    <tr>
                      <td className="py-3 px-4 font-bold text-slate-800 dark:text-slate-100" colSpan={2}>
                        Total ({filteredPayslips.length} Staff)
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-xs font-semibold">
                        ₹{(payrollTotals.annualCtc / 100000).toFixed(2)} LPA
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-xs font-bold text-slate-900 dark:text-white">
                        ₹{payrollTotals.gross.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-center text-[10px] text-slate-400">
                        —
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-xs text-slate-700 dark:text-slate-300">
                        ₹{payrollTotals.basic.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-xs text-slate-700 dark:text-slate-300">
                        ₹{payrollTotals.allowances.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-xs text-rose-600 dark:text-rose-400 font-bold">
                        -₹{payrollTotals.deductions.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        <div className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                          ₹{payrollTotals.net.toLocaleString('en-IN')}
                        </div>
                        {allPayrollRecords[0]?.isCurrentCycle && (
                          <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                            Till {allPayrollRecords[0]?.daysElapsed}th: ₹{payrollTotals.netTillToday.toLocaleString('en-IN')}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right text-[10px] text-slate-400">
                        —
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              /* CARD VIEW (Standardized with Tasks View Card) */
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {paginatedPayslips.map((p) => {
                  const allowancesSum =
                    (Number(p.hra) || 0) +
                    (Number(p.conveyance) || 0) +
                    (Number(p.advanceBonus) || 0) +
                    (Number(p.specialAllowance) || 0);

                  return (
                    <div
                      key={`card-${p.id || p.employeeCode}`}
                      className="p-4 rounded-xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] hover:border-slate-300 dark:hover:border-slate-600 hover:shadow-xs transition-all flex flex-col justify-between space-y-3"
                    >
                      <div className="space-y-3">
                        {/* Top: Avatar, Name, Dept Badge */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <Avatar
                              src={p.avatar}
                              name={p.employeeName}
                              className="w-10 h-10 rounded-full ring-1 ring-slate-200/80 dark:ring-white/10"
                            />
                            <div>
                              <h4 className="font-bold text-slate-900 dark:text-white text-sm leading-tight">
                                {p.employeeName}
                              </h4>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                                  #{p.employeeCode}
                                </span>
                                <span className="text-[10px] text-slate-400 dark:text-slate-500 truncate max-w-[130px]">
                                  • {p.designation}
                                </span>
                              </div>
                            </div>
                          </div>
                          <Badge variant="neutral" className="text-[10px]">
                            {p.department}
                          </Badge>
                        </div>

                        {/* 3-Cell Metric Pill */}
                        <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)] text-center text-xs">
                          <div>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-medium">
                              {p.payType === 'daily_wage' ? 'Daily Wage' : 'Annual CTC'}
                            </span>
                            <span className="font-mono font-bold text-slate-900 dark:text-white mt-0.5 block">
                              {p.payType === 'daily_wage'
                                ? (p.dailyWageRate ? `₹${p.dailyWageRate.toLocaleString('en-IN')}/d` : 'Not set')
                                : `₹${(Number(p.annualCtc) / 100000).toFixed(2)}L`}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-medium">
                              {p.payType === 'daily_wage' ? 'Earned' : 'Gross/mo'}
                            </span>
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
                              title="Click to inspect attendance audit"
                            >
                              {p.payableDays}/{p.workingDays}d ({p.attendanceRate}%)
                            </button>
                          </div>
                        </div>

                        {/* Wage Breakdown */}
                        <div className="space-y-1.5 text-xs">
                          <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                            <span>Basic (60%) + Allowances:</span>
                            <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                              ₹{(Number(p.basicSalary) || 0).toLocaleString('en-IN')} + ₹{allowancesSum.toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                            <span>Deductions (PF/PT/Tax):</span>
                            <span className="font-mono text-rose-600 dark:text-rose-400 font-medium">
                              -₹{p.totalDeductions?.toLocaleString('en-IN')}
                            </span>
                          </div>
                          {p.lopDeduction > 0 && (
                            <div className="flex items-center justify-between text-rose-600 dark:text-rose-400">
                              <span>LOP Unpaid Absences ({p.unpaidDays}d):</span>
                              <span className="font-mono font-medium">-₹{p.lopDeduction.toLocaleString('en-IN')}</span>
                            </div>
                          )}
                          <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 dark:border-[var(--color-border)] font-bold text-slate-900 dark:text-white">
                            <span>Net Take-Home Salary:</span>
                            <div className="text-right">
                              <span className="font-mono text-emerald-600 dark:text-emerald-400 text-sm block">
                                ₹{p.netSalary?.toLocaleString('en-IN')}
                              </span>
                              {p.isCurrentCycle && p.netSalaryTillToday !== undefined && (
                                <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-300 font-semibold block">
                                  Till {p.daysElapsed}th: ₹{p.netSalaryTillToday?.toLocaleString('en-IN')}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Card Actions Footer */}
                      <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-[var(--color-border)]">
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => setModalState((prev) => ({ ...prev, viewPayslip: p }))}
                          icon={<Eye className="w-3.5 h-3.5" />}
                          className="flex-1 text-xs rounded-xl"
                        >
                          Payslip
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setInspectAttendanceEmp(p)}
                          icon={<Clock className="w-3.5 h-3.5 text-slate-500" />}
                          className="text-xs rounded-xl"
                          title="Audit Biometric Attendance"
                        >
                          Audit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            if (p.payType === 'daily_wage') {
                              setActiveSubTab('workers');
                              return;
                            }
                            setModalState((prev) => ({
                              ...prev,
                              editCompensation: {
                                ...(p.backendEmployee || p),
                                targetCycle: selectedCycle,
                                targetPeriodKey: selectedPeriodKey,
                              },
                            }));
                          }}
                          icon={<Sliders className="w-3.5 h-3.5 text-purple-600" />}
                          className="text-xs rounded-xl"
                          title={p.payType === 'daily_wage' ? 'Open Daily Wage Payroll' : 'Edit CTC Structure'}
                        >
                          {p.payType === 'daily_wage' ? 'Wage' : 'CTC'}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <PaginationControl
              currentPage={currentPage}
              totalPages={Math.ceil(filteredPayslips.length / itemsPerPage) || 1}
              totalRecords={filteredPayslips.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
              onItemsPerPageChange={setItemsPerPage}
              itemLabel="payroll records"
            />
          </Card>
        ) : activeSubTab === 'ctc' ? (
          /* CTC & COMPENSATION ROSTER */
          <Card>
            <div className="space-y-4 mb-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    CTC & Compensation Roster
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Annual CTC, wage components, statutory deductions & gratuity breakdown
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleExportRegister}
                    disabled={isExporting}
                    icon={<Download className="w-3.5 h-3.5" />}
                    className="text-xs rounded-xl"
                  >
                    CSV
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleDownloadCtcTemplate}
                    isLoading={isDownloadingCtcTemplate}
                    loadingText="Downloading..."
                    icon={<Download className="w-3.5 h-3.5" />}
                    className="text-xs rounded-xl"
                  >
                    Excel Template
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowRecalculateModal(true)}
                    icon={<RotateCcw className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />}
                    className="text-xs rounded-xl border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                    title={`Dry run and recalculate CTC structure for all employees for ${selectedCycle}`}
                  >
                    Recalculate CTC
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => setShowBulkCtcModal(true)}
                    icon={<Upload className="w-3.5 h-3.5" />}
                    className="text-xs rounded-xl"
                  >
                    Bulk CTC Upload
                  </Button>
                </div>
              </div>

              {/* Filter Bar with Month/Cycle Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100 dark:border-[var(--color-border)] text-xs">
                <div className="lg:col-span-2 relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search name, code, designation..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-7 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 text-xs transition-colors"
                  />
                  {searchTerm && (
                    <button
                      onClick={() => setSearchTerm('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Month / Pay Cycle Selector */}
                <div className="flex items-center gap-1 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] p-0.5">
                  <button
                    type="button"
                    onClick={handlePrevCycle}
                    disabled={PAYROLL_CYCLES.indexOf(selectedCycle) >= PAYROLL_CYCLES.length - 1}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-white dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                    title="Previous Month/Cycle"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <select
                    value={selectedCycle}
                    onChange={(e) => setSelectedCycle(e.target.value)}
                    className="w-full bg-transparent px-1 py-1 text-slate-700 dark:text-slate-200 text-xs font-medium focus:outline-none cursor-pointer"
                  >
                    {PAYROLL_CYCLES.map((cycle) => (
                      <option key={cycle} value={cycle}>
                        {cycle} {cycle === CURRENT_IST_PERIOD_LABEL ? '(Current)' : ''}
                      </option>
                    ))}
                    <option value="all">All Pay Cycles</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleNextCycle}
                    disabled={PAYROLL_CYCLES.indexOf(selectedCycle) <= 0}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-white dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                    title="Next Month/Cycle"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div>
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
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    {filteredPayslips.length} Employees in roster
                  </span>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)]">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[var(--surface-2)] border-b border-slate-200 dark:border-[var(--color-border)] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4 text-right">Annual CTC</th>
                    <th className="py-3 px-4 text-right">Monthly CTC</th>
                    <th className="py-3 px-4 text-right">ER PF Cut</th>
                    <th className="py-3 px-4 text-right">Monthly Gross</th>
                    <th className="py-3 px-4 text-right">Basic</th>
                    <th className="py-3 px-4 text-right">HRA</th>
                    <th className="py-3 px-4 text-right">Allowances</th>
                    <th className="py-3 px-4 text-center">Statutory</th>
                    <th className="py-3 px-4 text-right">Gratuity</th>
                    <th className="py-3 px-4 text-right">Diwali Cut</th>
                    <th className="py-3 px-4 text-right">Net Take-Home</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                  {paginatedPayslips.map((p) => {
                    const allowancesSum = (Number(p.conveyance) || 0) + (Number(p.advanceBonus) || 0) + (Number(p.specialAllowance) || 0);
                    const erPf = Number(p.employerPf) || 0;
                    const monthlyCtc = Number(p.grossSalary) || Math.round(Number(p.annualCtc) / 12);

                    return (
                      <tr key={`ctc-row-${p.id || p.employeeCode}`} className="hover:bg-slate-50/70 dark:hover:bg-[var(--surface-2)]/40 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <Avatar
                              src={p.avatar}
                              name={p.employeeName}
                              className="w-8 h-8 rounded-full ring-1 ring-slate-200 dark:ring-[var(--surface-3)]"
                            />
                            <div>
                              <p className="font-semibold text-slate-900 dark:text-white leading-tight">{p.employeeName}</p>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">#{p.employeeCode}</span>
                                <span className="text-[10px] text-slate-400 dark:text-slate-500">• {p.designation}</span>
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-4 font-medium">
                          <span className="px-2 py-0.5 rounded-md text-[10px] bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 font-medium border border-slate-200/60 dark:border-[var(--color-border)]">
                            {p.department}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-right">
                          {p.payType === 'daily_wage' ? (
                            <span className="px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800/60 font-bold text-[10px] whitespace-nowrap">
                              Daily Wage ({p.dailyWageRate ? `₹${p.dailyWageRate}/d` : 'Rate unset'})
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 font-bold text-[11px] whitespace-nowrap tabular-nums">
                              ₹{(Number(p.annualCtc) / 100000).toFixed(2)} LPA
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                          ₹{monthlyCtc.toLocaleString('en-IN')}
                        </td>

                        <td className="py-3 px-4 text-right">
                          {erPf > 0 ? (
                            <div className="flex flex-col items-end">
                              <span className="tabular-nums font-semibold text-amber-700 dark:text-amber-400 text-xs">
                                -₹{erPf.toLocaleString('en-IN')}
                              </span>
                              <span className="text-[9px] text-amber-800 dark:text-amber-300 font-medium">
                                Cut from Gross
                              </span>
                            </div>
                          ) : (
                            <span className="text-[10px] text-slate-400">₹0</span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right tabular-nums font-semibold text-slate-900 dark:text-white">
                          ₹{p.grossSalary?.toLocaleString('en-IN')}
                        </td>

                        <td className="py-3 px-4 text-right tabular-nums text-slate-600 dark:text-slate-400">
                          ₹{p.basicSalary?.toLocaleString('en-IN')}
                        </td>

                        <td className="py-3 px-4 text-right tabular-nums text-slate-600 dark:text-slate-400">
                          ₹{p.hra?.toLocaleString('en-IN')}
                        </td>

                        <td className="py-3 px-4 text-right tabular-nums text-slate-600 dark:text-slate-400">
                          <span title={`Conveyance: ₹${p.conveyance}${p.advanceBonus ? ` • Adv Bonus: ₹${p.advanceBonus}` : ''} • Special: ₹${p.specialAllowance}`}>
                            ₹{allowancesSum.toLocaleString('en-IN')}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-center">
                          <div className="flex flex-wrap items-center justify-center gap-1">
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 tabular-nums">
                              PF: ₹{p.pf}
                            </span>
                            {p.esic > 0 && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 tabular-nums">
                                ESIC: ₹{p.esic}
                              </span>
                            )}
                            {p.employerEsic > 0 && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 tabular-nums" title="Employer ESIC Cut from Employee">
                                ER ESIC: ₹{p.employerEsic}
                              </span>
                            )}
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 border border-slate-200/60 dark:border-[var(--color-border)] tabular-nums">
                              PT: ₹{p.pt}
                            </span>
                          </div>
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div className="flex flex-col items-end">
                            <span className="tabular-nums font-semibold text-slate-800 dark:text-slate-200 text-xs">
                              ₹{(p.gratuity || 0).toLocaleString('en-IN')}
                              <span className="text-[10px] text-slate-400 font-normal">/mo</span>
                            </span>
                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                              {p.backendEmployee?.salaryStructure?.gratuityType === 'fixed'
                                ? `Fixed ₹${p.backendEmployee?.salaryStructure?.gratuityValue || 0}`
                                : `${p.backendEmployee?.salaryStructure?.gratuityValue || 4.81}% Basic`}
                            </span>
                          </div>
                        </td>

                        <td className="py-3 px-4 text-right">
                          <span className={`font-semibold px-2 py-0.5 rounded-full border text-[11px] tabular-nums ${(p.diwaliBonusDeduction ?? 0) > 0 ? 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60' : 'text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-[var(--surface-2)] border-slate-200/70 dark:border-[var(--color-border)]'}`}>
                            {(p.diwaliBonusDeduction ?? 0) > 0 ? `-₹${(p.diwaliBonusDeduction ?? 0).toLocaleString('en-IN')}` : '₹0'}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-right tabular-nums">
                          <div className="font-bold text-emerald-700 dark:text-emerald-400 text-sm whitespace-nowrap">
                            ₹{p.netSalary?.toLocaleString('en-IN')}
                          </div>
                          {p.isCurrentCycle && p.netSalaryTillToday !== undefined && (
                            <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5 whitespace-nowrap">
                              Till {p.daysElapsed}th: ₹{p.netSalaryTillToday?.toLocaleString('en-IN')}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                if (p.payType === 'daily_wage') {
                                  setActiveSubTab('workers');
                                  return;
                                }
                                setMonthlyCtcEmployee(p.backendEmployee || p);
                                setShowMonthlyCtcModal(true);
                              }}
                              icon={<Sliders className="w-3.5 h-3.5 text-purple-600" />}
                              className="text-[10px] py-1 px-2 font-bold rounded-xl"
                              title={p.payType === 'daily_wage' ? 'Daily wage workers do not have monthly CTC — manage wage here' : `Edit CTC for ${selectedCycle} (One month only or permanent)`}
                            >
                              {p.payType === 'daily_wage' ? 'Manage Wage' : 'Edit CTC'}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setModalState((prev) => ({ ...prev, viewPayslip: p }))}
                              icon={<Eye className="w-3 h-3 text-slate-600" />}
                              className="text-[10px] py-1 px-2 rounded-xl"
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

            <PaginationControl
              currentPage={currentPage}
              totalPages={Math.ceil(filteredPayslips.length / itemsPerPage) || 1}
              totalRecords={filteredPayslips.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
              onItemsPerPageChange={setItemsPerPage}
              itemLabel="compensation records"
            />
          </Card>
        ) : activeSubTab === 'diwali' ? (
          /* DIWALI BONUS FUND REGISTER */
          <Card>
            <div className="space-y-4 mb-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      Diwali Bonus Fund Register
                    </h3>
                    <Badge variant="warning">Diwali 2026 Ready</Badge>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Monthly savings deducted towards 8.33% statutory annual Diwali bonus disbursement (matching 26 BONUS format)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleDownloadBonusTemplate}
                    isLoading={isDownloadingBonusTemplate}
                    loadingText="Downloading..."
                    className="text-xs rounded-xl border-slate-200 dark:border-slate-800"
                    icon={<Download className="w-3.5 h-3.5" />}
                  >
                    Download Template (.xlsx)
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setShowBulkBonusModal(true)}
                    className="text-xs rounded-xl bg-amber-600 hover:bg-amber-700 text-white shadow-xs font-bold"
                    icon={<Upload className="w-3.5 h-3.5" />}
                  >
                    Upload Bonus Excel
                  </Button>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100 dark:border-[var(--color-border)] text-xs">
                <div className="lg:col-span-2 relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search name or employee code..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-7 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 text-xs transition-colors"
                  />
                  {searchTerm && (
                    <button
                      onClick={() => setSearchTerm('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <div>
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
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    {filteredDiwali.length} Employees in fund
                  </span>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)]">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[var(--surface-2)] border-b border-slate-200 dark:border-[var(--color-border)] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Monthly Deduction</th>
                    <th className="py-3 px-4">Months Accumulated</th>
                    <th className="py-3 px-4">Bonus Balance</th>
                    <th className="py-3 px-4">Payout Schedule</th>
                    <th className="py-3 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                  {filteredDiwali.map((b) => (
                    <tr key={b.employeeId || b.employeeCode} className="hover:bg-slate-50/80 dark:hover:bg-[var(--surface-2)]/40 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <Avatar
                            src={b.avatar}
                            name={b.employeeName}
                            className="w-8 h-8 rounded-full ring-1 ring-slate-200 dark:ring-[var(--surface-3)]"
                          />
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-white leading-tight">{b.employeeName}</p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">#{b.employeeCode}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{b.department}</td>
                      <td className="py-3 px-4 font-mono font-semibold text-amber-700 dark:text-amber-400">
                        ₹{(b.monthlyDeduction ?? b.diwaliBonusDeduction ?? 0).toLocaleString('en-IN')}/mo
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-700 dark:text-slate-300">
                        {b.monthsDeductedCount || 1}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        ₹{(b.currentBonusBalance ?? b.monthlyDeduction ?? b.diwaliBonusDeduction ?? 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-slate-500 dark:text-slate-400">
                        {b.eligibleFestivalPayoutDate || 'Diwali 2026 (Nov)'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {(b.monthlyDeduction ?? b.diwaliBonusDeduction ?? 0) > 0 || (b.currentBonusBalance || 0) > 0 ? (
                          <Badge variant="success" dot>Active</Badge>
                        ) : (
                          <Badge variant="neutral">Opted Out</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          /* LOANS & ADVANCES REGISTER */
          <LoansAdvancesView />
        )
      ) : (
        /* EMPLOYEE PERSONAL PAYSLIPS & EARNINGS BREAKDOWN */
        <div className="space-y-6">
          <Card>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {isCurrentUserDailyWage ? 'Daily Wage Compensation Summary' : 'Salary Structure'} for {currentUser.name} ({currentUser.employeeCode})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Designation: {currentUser.designation} • Department: {currentUser.department}
                </p>
              </div>
              {isCurrentUserDailyWage && (
                <Badge variant="info">Daily Wage Worker</Badge>
              )}
            </div>

            {isCurrentUserDailyWage ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
                <div className="p-4 rounded-xl bg-teal-50/50 dark:bg-teal-950/20 border border-teal-200/60 dark:border-teal-800/40">
                  <span className="text-[10px] font-bold text-teal-700 dark:text-teal-300 uppercase tracking-wider">
                    Daily Wage Rate
                  </span>
                  <p className="text-lg font-mono font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                    {myLatestPayslip?.dailyWageRate ? `₹${myLatestPayslip.dailyWageRate.toLocaleString('en-IN')}/day` : 'Pending'}
                  </p>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">Holidays unpaid unless worked</span>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)]">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Paid Days & Earned
                  </span>
                  <p className="text-lg font-mono font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                    {myLatestPayslip?.paidDays ?? myLatestPayslip?.payableDays ?? 0}d • ₹{(myLatestPayslip?.grossSalary ?? 0).toLocaleString('en-IN')}
                  </p>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">Rate × Paid Days</span>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)]">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Loan EMI / Deductions
                  </span>
                  <p className="text-lg font-mono font-bold text-purple-600 dark:text-purple-400 mt-1 tabular-nums">
                    -₹{(myLatestPayslip?.totalDeductions ?? myLatestPayslip?.loanEmi ?? 0).toLocaleString('en-IN')}
                  </p>
                  <span className="text-[10px] text-purple-700 dark:text-purple-300 font-medium">Auto Loan & Statutory</span>
                </div>

                <div className="p-4 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/40">
                  <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
                    Net Take-Home
                  </span>
                  <p className="text-lg font-mono font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                    ₹{(myLatestPayslip?.netSalary ?? 0).toLocaleString('en-IN')}
                  </p>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">Direct Bank Transfer</span>
                </div>
              </div>
            ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)]">
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Basic Pay (60%)
                </span>
                <p className="text-lg font-mono font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                  ₹{myLatestPayslip?.basicSalary ? myLatestPayslip.basicSalary.toLocaleString('en-IN') : '30,000'}
                </p>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">PF Eligible Base</span>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)]">
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Diwali Bonus Cut
                </span>
                <p className="text-lg font-mono font-bold text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
                  {(myDiwaliRecord ? (myDiwaliRecord.monthlyDeduction ?? 0) : (myLatestPayslip?.diwaliBonusDeduction ?? 0)) > 0
                    ? `-₹${(myDiwaliRecord ? (myDiwaliRecord.monthlyDeduction ?? 0) : (myLatestPayslip?.diwaliBonusDeduction ?? 0)).toLocaleString('en-IN')}`
                    : '₹0'}
                </p>
                <span className="text-[10px] text-amber-700 dark:text-amber-300 font-medium">Accumulating in Festive Fund</span>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/60 dark:border-[var(--color-border)]">
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Active Loan EMI Cut
                </span>
                <p className="text-lg font-mono font-bold text-purple-600 dark:text-purple-400 mt-1 tabular-nums">
                  -₹{myLatestPayslip?.loanEmi ? myLatestPayslip.loanEmi.toLocaleString('en-IN') : '0'}
                </p>
                <span className="text-[10px] text-purple-700 dark:text-purple-300 font-medium">Auto Loan Recovery</span>
              </div>

              <div className="p-4 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/40">
                <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
                  Net Monthly Take-Home
                </span>
                <p className="text-lg font-mono font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                  ₹{myLatestPayslip ? myLatestPayslip.netSalary?.toLocaleString('en-IN') : '48,701'}
                </p>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">Direct Bank Transfer</span>
              </div>
            </div>
            )}
          </Card>

          {/* Payslip Download List */}
          <Card>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  My Monthly Payslips
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Certified salary slips with digitally signed breakdowns
                </p>
              </div>
              <Badge variant="success">Certified Slips</Badge>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)]">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[var(--surface-2)] border-b border-slate-200 dark:border-[var(--color-border)] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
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
                <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                  {displaySlips.map((slip) => (
                    <tr key={slip.id} className="hover:bg-slate-50/80 dark:hover:bg-[var(--surface-2)]/40 transition-colors">
                      <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">
                        {slip.month}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                        ₹{slip.grossSalary?.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        ₹{slip.basicSalary?.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-purple-700 dark:text-purple-400 font-medium tabular-nums">
                        {slip.loanEmi > 0 ? `-₹${slip.loanEmi.toLocaleString('en-IN')}` : '₹0'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-amber-700 dark:text-amber-400 font-medium tabular-nums">
                        {(slip.diwaliBonusDeduction ?? 0) > 0 ? `-₹${(slip.diwaliBonusDeduction ?? 0).toLocaleString('en-IN')}` : '₹0'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-rose-600 dark:text-rose-400 font-medium tabular-nums">
                        -₹{(slip.totalDeductions ?? ((slip.pf || 0) + (slip.pt || 0) + (slip.loanEmi || 0) + (slip.diwaliBonusDeduction ?? 0))).toLocaleString('en-IN')}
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

      {/* 4. MODAL: APPLY / ISSUE LOAN */}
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
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowApplyLoanModal(false)}
                  className="rounded-xl text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  className="rounded-xl text-xs"
                >
                  Approve & Issue Loan
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. MODAL: ATTENDANCE & LOP AUDIT */}
      {inspectAttendanceEmp && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl p-6 max-w-lg w-full shadow-xl space-y-4 border border-slate-200/80 dark:border-[var(--color-border)]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/60 dark:border-[var(--color-border)]">
              <div className="flex items-center gap-3">
                <Avatar
                  src={inspectAttendanceEmp.avatar}
                  name={inspectAttendanceEmp.employeeName}
                  className="w-10 h-10 rounded-xl ring-1 ring-slate-200/80 dark:ring-[var(--color-border)]"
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
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">Cycle Days</span>
                <p className="text-base font-mono font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">{inspectAttendanceEmp.workingDays}d</p>
                <span className="text-[9px] text-slate-400 dark:text-slate-500">{selectedCycle}</span>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-800/40 text-center">
                <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider block">Payable Days</span>
                <p className="text-base font-mono font-bold text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">{inspectAttendanceEmp.payableDays}d</p>
                <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-medium">Eligible Wages</span>
              </div>
              <div className={`p-3 rounded-xl text-center border ${inspectAttendanceEmp.unpaidDays > 0 ? 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200/60 dark:border-rose-800/40' : 'bg-slate-50 dark:bg-[var(--surface-2)] border-slate-200/60 dark:border-[var(--color-border)]'}`}>
                <span className={`text-[10px] font-bold uppercase tracking-wider block ${inspectAttendanceEmp.unpaidDays > 0 ? 'text-rose-700 dark:text-rose-400' : 'text-slate-500 dark:text-slate-400'}`}>
                  LOP Absences
                </span>
                <p className={`text-base font-mono font-bold mt-0.5 tabular-nums ${inspectAttendanceEmp.unpaidDays > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-300'}`}>
                  {inspectAttendanceEmp.unpaidDays}d
                </p>
                <span className="text-[9px] text-slate-400 dark:text-slate-500">Unapproved</span>
              </div>
              <div className="p-3 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-800/40 text-center">
                <span className="text-[10px] font-bold text-blue-800 dark:text-blue-300 uppercase tracking-wider block">Attendance</span>
                <p className="text-base font-mono font-bold text-blue-700 dark:text-blue-400 mt-0.5 tabular-nums">{inspectAttendanceEmp.attendanceRate}%</p>
                <span className="text-[9px] text-blue-600 dark:text-blue-400 font-medium">Duty Ratio</span>
              </div>
            </div>

            {/* Indian Wage LOP Deduction Formula Card */}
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
              {inspectAttendanceEmp.isCurrentCycle && inspectAttendanceEmp.netSalaryTillToday !== undefined && (
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 flex items-center justify-between text-xs">
                  <div className="space-y-0.5">
                    <span className="font-bold text-emerald-900 dark:text-emerald-200 block">
                      Earned Take-Home Till Today ({inspectAttendanceEmp.daysElapsed}th)
                    </span>
                    <span className="text-[10px] text-emerald-700 dark:text-emerald-400">
                      Based on {inspectAttendanceEmp.payableDaysToDate} payable days earned to date
                    </span>
                  </div>
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 text-sm">
                    ₹{inspectAttendanceEmp.netSalaryTillToday.toLocaleString('en-IN')}
                  </span>
                </div>
              )}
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

      {/* 6. BULK CTC UPLOAD MODAL */}
      <BulkCtcUploadModal
        isOpen={showBulkCtcModal}
        onClose={() => setShowBulkCtcModal(false)}
        onSuccess={() => {
          loadPayrollData();
          showToast('Workforce CTC compensation updated successfully!');
        }}
      />

      {/* 6B. SPINE RECONCILIATION MODAL */}
      <SpineReconciliationModal
        isOpen={showSpineReconcileModal}
        onClose={() => setShowSpineReconcileModal(false)}
        defaultPeriodKey={selectedPeriodKey}
        onSuccess={() => {
          loadPayrollData();
          showToast('Salary Spine reconciliation overrides applied successfully!');
        }}
      />

      {/* 6C. PAYROLL EXCLUSION REVIEW MODAL */}
      <PayrollEligibilityModal
        isOpen={showEligibilityModal}
        onClose={() => setShowEligibilityModal(false)}
        summary={eligibilitySummary}
        proceeding={isGenerating}
        onProceed={() => executeGeneratePayroll(pendingConfirmInProgress)}
      />

      {/* 7. BULK SALARY UPLOAD MODAL */}
      <BulkSalaryUploadModal
        isOpen={showBulkUploadModal}
        onClose={() => setShowBulkUploadModal(false)}
        onSuccess={() => {
          loadPayrollData();
          showToast('Payroll data uploaded and synced successfully!');
        }}
      />

      {/* 8. BULK BONUS UPLOAD MODAL */}
      <BulkBonusUploadModal
        isOpen={showBulkBonusModal}
        onClose={() => setShowBulkBonusModal(false)}
        onSuccess={() => {
          loadPayrollData();
          showToast('Diwali Bonus allocations updated and synchronized successfully!');
        }}
      />

      {/* 9. MONTHLY CTC MODAL */}
      <MonthlyCtcModal
        isOpen={showMonthlyCtcModal}
        onClose={() => {
          setShowMonthlyCtcModal(false);
          setMonthlyCtcEmployee(null);
        }}
        employee={monthlyCtcEmployee}
        periodKey={selectedPeriodKey}
        onSuccess={() => {
          loadPayrollData();
          queryClient.invalidateQueries({ queryKey: ['employees'] });
          showToast('Salary structure updated successfully!');
        }}
        showToast={showToast}
      />

      {/* 10. RECALCULATE CTC MODAL */}
      <RecalculateCtcModal
        isOpen={showRecalculateModal}
        onClose={() => setShowRecalculateModal(false)}
        periodKey={selectedPeriodKey}
        onSuccess={() => {
          loadPayrollData();
          queryClient.invalidateQueries({ queryKey: ['employees'] });
          showToast('Salary structures recalculated successfully!');
        }}
        showToast={showToast}
      />
    </div>
  );
};
