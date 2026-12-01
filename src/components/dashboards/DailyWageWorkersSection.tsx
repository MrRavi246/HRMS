import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  RefreshCw,
  Search,
  Settings,
  Sliders,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { dailyWageService, payrollService } from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';
import { BulkDailyWageUploadModal } from '../modals/BulkDailyWageUploadModal';

interface DailyWageWorkersSectionProps {
  selectedPeriodKey: string; // 'YYYY-MM'
  selectedCycleLabel: string; // 'December 2026'
  isCurrentMonth: boolean;
  isMonthEnded: boolean;
  isFutureMonth: boolean;
  onGenerated?: () => Promise<void> | void;
  onViewPayslip?: (payslip: any) => void;
}

export const DailyWageWorkersSection: React.FC<DailyWageWorkersSectionProps> = ({
  selectedPeriodKey,
  selectedCycleLabel,
  isCurrentMonth,
  isMonthEnded,
  isFutureMonth,
  onGenerated,
  onViewPayslip,
}) => {
  const { showToast } = useHRMS();

  const [preview, setPreview] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('all');
  const [missingWageOnly, setMissingWageOnly] = useState(false);

  // Draft input values keyed by employeeId so typing doesn't lag or overwrite
  const [wageDrafts, setWageDrafts] = useState<Record<string, string>>({});
  const [savingEmpId, setSavingEmpId] = useState<string | null>(null);
  const debounceTimers = useRef<Record<string, any>>({});

  // Multi-select bulk bar
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkWageInput, setBulkWageInput] = useState<string>('');
  const [isApplyingBulk, setIsApplyingBulk] = useState(false);

  // Modals & drawers
  const [showBulkUploadModal, setShowBulkUploadModal] = useState(false);
  const [showPolicyPanel, setShowPolicyPanel] = useState(false);
  const [policyDraft, setPolicyDraft] = useState<any | null>(null);
  const [rolesTextDraft, setRolesTextDraft] = useState('Worker');

  // Sync pay-type modal state
  const [syncModalData, setSyncModalData] = useState<any | null>(null);
  const [syncEffectiveMonth, setSyncEffectiveMonth] = useState<string>(selectedPeriodKey);
  const [isSyncing, setIsSyncing] = useState(false);

  // Warnings & day-by-day drill-down modal
  const [drilldownWorker, setDrilldownWorker] = useState<any | null>(null);

  // Generation state
  const [isGeneratingWorkers, setIsGeneratingWorkers] = useState(false);

  const loadPreview = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await dailyWageService.preview({
        period: selectedPeriodKey,
        department,
        search,
        missingWageOnly,
      });
      if (res?.success && res.data) {
        setPreview(res.data);
        setPolicyDraft(res.data.policy);
        setRolesTextDraft((res.data.policy?.WORKER_JOB_ROLES || ['Worker']).join(', '));
        const nextDrafts: Record<string, string> = {};
        for (const w of res.data.workers || []) {
          nextDrafts[w.employeeId] = w.ratePerDay !== null && w.ratePerDay !== undefined ? String(w.ratePerDay) : '';
        }
        setWageDrafts(nextDrafts);
      }
    } catch (err: any) {
      showToast('Failed to load daily wage workers: ' + (err?.response?.data?.message || err?.message));
    } finally {
      setIsLoading(false);
    }
  }, [selectedPeriodKey, department, search, missingWageOnly]);

  useEffect(() => {
    loadPreview();
    setSelectedIds(new Set());
  }, [loadPreview]);

  const workers: any[] = preview?.workers || [];
  const summary = preview?.summary || {};
  const policy = preview?.policy;

  const departments = useMemo(() => {
    const set = new Set<string>();
    for (const w of workers) {
      if (w.department) set.add(w.department);
    }
    return Array.from(set).sort();
  }, [workers]);

  const commitRate = async (worker: any, rawStr: string) => {
    if (worker.isPaidLocked) return;
    const trimmed = rawStr.trim();
    if (!trimmed) return;
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num <= 0 || num > 100000) {
      showToast('Daily wage must be between ₹1 and ₹1,00,000');
      return;
    }
    if (worker.ratePerDay === num) return;

    setSavingEmpId(worker.employeeId);
    try {
      await dailyWageService.setRate({
        employeeId: worker.employeeId,
        periodKey: selectedPeriodKey,
        ratePerDay: num,
      });
      await loadPreview();
      showToast(`Saved ₹${num}/day for ${worker.name}`);
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Failed to save wage');
    } finally {
      setSavingEmpId(null);
    }
  };

  const handleWageInputChange = (worker: any, value: string) => {
    setWageDrafts((prev) => ({ ...prev, [worker.employeeId]: value }));
    if (debounceTimers.current[worker.employeeId]) {
      clearTimeout(debounceTimers.current[worker.employeeId]);
    }
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed > 0 && parsed <= 100000) {
      debounceTimers.current[worker.employeeId] = setTimeout(() => {
        commitRate(worker, value);
      }, 900);
    }
  };

  const handleToggleOption = async (worker: any, field: string, value: any) => {
    if (worker.isPaidLocked) {
      showToast('Paid payslips are locked and cannot be edited.');
      return;
    }
    try {
      await dailyWageService.updateOptions({
        employeeId: worker.employeeId,
        periodKey: selectedPeriodKey,
        [field]: value,
      });
      await loadPreview();
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Failed to update option');
    }
  };

  const handleConfirmLatePolicy = async (choice: 'present' | 'every_n_lates' | 'half_day') => {
    try {
      const latePatch =
        choice === 'present'
          ? { mode: 'none', n: 3, penaltyDays: 0 }
          : choice === 'half_day'
          ? { mode: 'per_late', n: 1, penaltyDays: 0.5 }
          : { mode: 'every_n_lates', n: 3, penaltyDays: 0.5 };

      await dailyWageService.updatePolicy({
        WORKER_LATE_PENALTY: latePatch,
        WORKER_LATE_POLICY_CONFIRMED: true,
      });
      await loadPreview();
      showToast(
        choice === 'present'
          ? 'Confirmed: Late workers count as Present (0 penalty)'
          : choice === 'half_day'
          ? 'Confirmed: Late workers count as Half-Day (-0.5d each)'
          : 'Confirmed: 3 Late marks = 0.5 day cut'
      );
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Failed to confirm late rule');
    }
  };

  const handleSavePolicy = async () => {
    if (!policyDraft) return;
    try {
      const roles = rolesTextDraft
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await dailyWageService.updatePolicy({
        ...policyDraft,
        WORKER_JOB_ROLES: roles.length > 0 ? roles : ['Worker'],
      });
      setShowPolicyPanel(false);
      await loadPreview();
      showToast('Saved daily-wage worker company policy');
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Failed to update policy');
    }
  };

  const handleCopyLastMonth = async () => {
    try {
      const res = await dailyWageService.copyPrevious({
        periodKey: selectedPeriodKey,
        employeeIds: selectedIds.size > 0 ? Array.from(selectedIds) : undefined,
      });
      if (res?.success) {
        showToast(res.message || 'Copied previous month wages');
        await loadPreview();
      }
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Failed to copy previous wages');
    }
  };

  const handleApplyBulkWage = async () => {
    const rate = Number(bulkWageInput);
    if (selectedIds.size === 0 || !Number.isFinite(rate) || rate <= 0 || rate > 100000) {
      showToast('Select workers and enter a valid daily wage (₹1 – ₹1,00,000)');
      return;
    }
    setIsApplyingBulk(true);
    try {
      const res = await dailyWageService.bulkSetRate({
        periodKey: selectedPeriodKey,
        employeeIds: Array.from(selectedIds),
        ratePerDay: rate,
      });
      showToast(`Applied ₹${rate}/day to ${res.data?.updatedCount || 0} worker(s)`);
      setBulkWageInput('');
      await loadPreview();
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Bulk apply failed');
    } finally {
      setIsApplyingBulk(false);
    }
  };

  const handleBulkToggleStatutory = async (patch: Record<string, boolean>) => {
    if (selectedIds.size === 0) {
      showToast('Select one or more workers first.');
      return;
    }
    try {
      await dailyWageService.bulkUpdateOptions({
        periodKey: selectedPeriodKey,
        employeeIds: Array.from(selectedIds),
        ...patch,
      });
      await loadPreview();
      showToast(`Updated ${selectedIds.size} selected worker(s)`);
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Bulk update failed');
    }
  };

  const handleOpenSyncModal = async () => {
    setIsSyncing(true);
    try {
      const res = await dailyWageService.syncPayType({
        apply: false,
        effectiveMonth: syncEffectiveMonth || selectedPeriodKey,
      });
      if (res?.success) {
        setSyncModalData(res.data);
        if (res.data?.suggestedEffectiveMonth) {
          setSyncEffectiveMonth(res.data.suggestedEffectiveMonth);
        }
      }
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Failed to run worker sync preview');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleConfirmSyncApply = async () => {
    setIsSyncing(true);
    try {
      const res = await dailyWageService.syncPayType({
        apply: true,
        effectiveMonth: syncEffectiveMonth,
        confirm: true,
      });
      if (res?.success) {
        showToast(`Switched ${res.data?.switchedCount || 0} worker(s) to daily wage effective ${syncEffectiveMonth}`);
        setSyncModalData(null);
        await loadPreview();
      }
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Sync failed');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleExportExcel = () => {
    const header = [
      'Employee Code',
      'Name',
      'Department',
      'Designation',
      'Daily Wage (INR)',
      'Present',
      'Half-Days',
      'Late Marks',
      'Late Penalty (Days)',
      'Worked On Holiday',
      'Holidays (Unpaid)',
      'Weekly Offs (Unpaid)',
      'Worked On W/O',
      'Leave',
      'Absent',
      'Paid Days',
      'Earned (INR)',
      'PF (INR)',
      'ESIC (INR)',
      'PT (INR)',
      'Loan EMI (INR)',
      'Net Pay (INR)',
      'Missed Punch-Outs',
      'Payslip Status',
    ];
    const dataRows = workers.map((w) => {
      const c = w.calculation;
      const b = c.breakdown;
      return [
        w.employeeCode,
        w.name,
        w.department,
        w.designation,
        w.ratePerDay ?? 0,
        b.present + b.late,
        b.halfDays,
        b.lateMarks,
        b.latePenaltyDays,
        b.workedOnHoliday,
        b.holidays,
        b.weeklyOffs,
        b.workedOnWeeklyOff,
        b.leave,
        b.absent,
        c.paidDays,
        c.earned,
        c.pf,
        c.esic,
        c.pt,
        c.loanEmi,
        c.net,
        b.missedPunchOut,
        w.payslipStatus || (w.wageMissing ? 'wage_missing' : 'preview'),
      ];
    });
    const csvEscape = (val: any) => {
      const s = String(val ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csvLines = [header, ...dataRows].map((row) => row.map(csvEscape).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF' + csvLines], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Daily_Wage_Payroll_${selectedPeriodKey}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
    showToast(`Exported Daily Wage table (${selectedPeriodKey}) to CSV (Excel-ready)`);
  };

  const handleGenerateWorkersPayroll = async () => {
    if (isFutureMonth) {
      showToast('Cannot generate payroll for a future month.');
      return;
    }
    if ((summary.missingWageCount || 0) > 0) {
      showToast(`Blocked: ${summary.missingWageCount} worker(s) still have missing daily wages.`);
      return;
    }
    if (workers.length === 0) {
      showToast('No daily-wage workers in this cycle.');
      return;
    }

    const lateNote =
      policy?.WORKER_LATE_POLICY_CONFIRMED
        ? `Late Rule: ${policy.WORKER_LATE_PENALTY?.mode} (${policy.WORKER_LATE_PENALTY?.penaltyDays}d)`
        : '⚠️ Late Rule not yet confirmed by HR (using default: 3 lates = 0.5d cut)';

    const msg = isCurrentMonth && !isMonthEnded
      ? `Generate IN-PROGRESS worker payroll for ${selectedCycleLabel}?\n\n• Workers: ${summary.workerCount}\n• Total Earned: ₹${(summary.totalEarned || 0).toLocaleString('en-IN')}\n• Total Net Pay: ₹${(summary.totalNet || 0).toLocaleString('en-IN')}\n• ${lateNote}\n\nPayslips will be marked "[Generated before month end]".`
      : `Confirm generating daily-wage payslips for ${selectedCycleLabel}?\n\n• Workers: ${summary.workerCount}\n• Total Earned: ₹${(summary.totalEarned || 0).toLocaleString('en-IN')}\n• Total Net Pay: ₹${(summary.totalNet || 0).toLocaleString('en-IN')}\n• ${lateNote}`;

    if (!window.confirm(msg)) return;

    setIsGeneratingWorkers(true);
    try {
      const [cycleMonth, cycleYearStr] = selectedCycleLabel.split(' ');
      const res = await payrollService.generate({
        period: selectedPeriodKey,
        month: cycleMonth,
        year: cycleYearStr ? Number(cycleYearStr) : undefined,
        scope: 'daily_wage',
        confirmInProgress: isCurrentMonth && !isMonthEnded ? true : true,
        disburseNow: false,
      });
      if (res?.success) {
        showToast(
          `✅ Generated payslips for ${res.data?.dailyWageProcessedCount ?? summary.workerCount} daily-wage worker(s)!`
        );
        await loadPreview();
        if (onGenerated) await onGenerated();
      } else {
        showToast(res?.message || 'Failed to generate worker payroll');
      }
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Generation failed');
    } finally {
      setIsGeneratingWorkers(false);
    }
  };

  const handleOpenWorkerPayslip = async (w: any) => {
    if (!w.payslipId) {
      showToast('Payslip not yet generated for this worker — preview shows live calculation.');
      return;
    }
    try {
      const res = await payrollService.getPayslipById(w.payslipId);
      if (res?.success && res.data && onViewPayslip) {
        onViewPayslip({
          ...res.data,
          employeeName: w.name,
          employeeCode: w.employeeCode,
          designation: w.designation,
          department: w.department,
          branch: w.branch,
        });
      }
    } catch (err: any) {
      showToast('Failed to open payslip: ' + err?.message);
    }
  };

  const allSelected = workers.length > 0 && workers.every((w) => selectedIds.has(w.employeeId));

  return (
    <div className="space-y-4">
      {/* First-run / Missing Wage Banner (Addendum D) */}
      {(summary.missingWageCount || 0) > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-amber-900 dark:text-amber-200">
                {summary.missingWageCount} worker(s) have no wage for {selectedCycleLabel}
              </p>
              <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5">
                Daily wages are never auto-seeded. Enter wages inline below, copy from last month, or upload via Bulk Wage Upload before generating payroll.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setMissingWageOnly((v) => !v)}
              className="rounded-xl text-xs border-amber-300"
            >
              {missingWageOnly ? 'Show All Workers' : 'Filter Missing Wages'}
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => setShowBulkUploadModal(true)}
              className="rounded-xl text-xs bg-amber-600 hover:bg-amber-700"
              icon={<Upload className="w-3.5 h-3.5" />}
            >
              Bulk Wage Upload
            </Button>
          </div>
        </div>
      )}

      {/* HR Confirmation Prompt for Late Workers (Present vs Half-Day vs 3-Late Rule) */}
      {policy && (!policy.WORKER_LATE_POLICY_CONFIRMED || (summary.totalLateMarks || 0) > 0) && (
        <div
          className={`p-4 rounded-2xl border flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs ${
            policy.WORKER_LATE_POLICY_CONFIRMED
              ? 'bg-slate-50 dark:bg-zinc-900/50 border-slate-200 dark:border-zinc-800'
              : 'bg-blue-50/70 dark:bg-blue-950/25 border-blue-200 dark:border-blue-800/50'
          }`}
        >
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-slate-900 dark:text-white">
                {policy.WORKER_LATE_POLICY_CONFIRMED
                  ? 'HR Late-Employee Policy (Confirmed):'
                  : 'HR Confirmation Needed — What to do with Late Daily-Wage Employees?'}
              </span>
              <Badge variant={policy.WORKER_LATE_POLICY_CONFIRMED ? 'success' : 'warning'}>
                {policy.WORKER_LATE_PENALTY?.mode === 'none'
                  ? 'Late = Present (0 cut)'
                  : policy.WORKER_LATE_PENALTY?.mode === 'per_late'
                  ? `Late = Half-Day (-${policy.WORKER_LATE_PENALTY.penaltyDays}d each)`
                  : `Default: ${policy.WORKER_LATE_PENALTY?.n || 3} Lates = -${policy.WORKER_LATE_PENALTY?.penaltyDays ?? 0.5}d cut`}
              </Badge>
              {(summary.totalLateMarks || 0) > 0 && (
                <span className="text-[11px] font-mono text-amber-700 dark:text-amber-300">
                  ({summary.totalLateMarks} late mark(s) this month → -{summary.totalLatePenaltyDays} day(s))
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              Choose the company rule (or override individual workers in the Late Penalty column below). Approved 1-hr late permissions never count as late marks.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => handleConfirmLatePolicy('present')}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border cursor-pointer transition-colors ${
                policy.WORKER_LATE_POLICY_CONFIRMED && policy.WORKER_LATE_PENALTY?.mode === 'none'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white dark:bg-zinc-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-zinc-700 hover:bg-emerald-50'
              }`}
            >
              Make Late = Present
            </button>
            <button
              type="button"
              onClick={() => handleConfirmLatePolicy('every_n_lates')}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border cursor-pointer transition-colors ${
                policy.WORKER_LATE_POLICY_CONFIRMED && policy.WORKER_LATE_PENALTY?.mode === 'every_n_lates'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900'
                  : 'bg-white dark:bg-zinc-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-zinc-700 hover:bg-slate-100'
              }`}
            >
              3 Lates = Half-Day Cut
            </button>
            <button
              type="button"
              onClick={() => handleConfirmLatePolicy('half_day')}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border cursor-pointer transition-colors ${
                policy.WORKER_LATE_POLICY_CONFIRMED && policy.WORKER_LATE_PENALTY?.mode === 'per_late'
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-white dark:bg-zinc-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-zinc-700 hover:bg-amber-50'
              }`}
            >
              Make Late = Half-Day
            </button>
          </div>
        </div>
      )}

      <Card>
        {/* Header & Actions */}
        <div className="space-y-4 mb-4">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Daily Wage Workers — {selectedCycleLabel}
                </h3>
                <Badge variant="info">{workers.length} Workers</Badge>
                {preview?.isMonthInProgress && (
                  <Badge variant="warning">Month in progress</Badge>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Enter daily wage per worker; paid days, late penalties, statutory deductions (off by default) &amp; loan EMIs calculate live from read-only attendance.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={handleOpenSyncModal}
                isLoading={isSyncing}
                icon={<Users className="w-3.5 h-3.5 text-teal-600" />}
                className="text-xs rounded-xl"
              >
                Sync Workers
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowPolicyPanel((v) => !v)}
                icon={<Settings className="w-3.5 h-3.5" />}
                className="text-xs rounded-xl"
              >
                Worker Policy
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleCopyLastMonth}
                icon={<Copy className="w-3.5 h-3.5" />}
                className="text-xs rounded-xl"
              >
                Copy Last Month Wages
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowBulkUploadModal(true)}
                icon={<Upload className="w-3.5 h-3.5" />}
                className="text-xs rounded-xl"
              >
                Bulk Wage Upload
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleExportExcel}
                icon={<Download className="w-3.5 h-3.5" />}
                className="text-xs rounded-xl"
              >
                Export Excel
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={handleGenerateWorkersPayroll}
                isLoading={isGeneratingWorkers}
                disabled={workers.length === 0 || (summary.missingWageCount || 0) > 0 || isFutureMonth}
                icon={<FileText className="w-3.5 h-3.5" />}
                className="text-xs rounded-xl bg-teal-600 hover:bg-teal-700 text-white"
              >
                Generate Worker Payroll
              </Button>
            </div>
          </div>

          {/* Collapsible Worker Policy Drawer */}
          {showPolicyPanel && policyDraft && (
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/60 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-teal-600" />
                  Company Daily-Wage Worker Policies
                </span>
                <button type="button" onClick={() => setShowPolicyPanel(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Worker Job Roles (comma separated)
                  </label>
                  <input
                    type="text"
                    value={rolesTextDraft}
                    onChange={(e) => setRolesTextDraft(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                    placeholder="Worker"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Worked on Holiday
                  </label>
                  <select
                    value={policyDraft.WORKER_PRESENT_ON_HOLIDAY}
                    onChange={(e) =>
                      setPolicyDraft({ ...policyDraft, WORKER_PRESENT_ON_HOLIDAY: e.target.value })
                    }
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                  >
                    <option value="pay_wage">Pay 1x Daily Wage (workedOnHoliday)</option>
                    <option value="unpaid_holiday">Show as Holiday (Unpaid)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Late Penalty Mode
                  </label>
                  <select
                    value={policyDraft.WORKER_LATE_PENALTY?.mode || 'every_n_lates'}
                    onChange={(e) =>
                      setPolicyDraft({
                        ...policyDraft,
                        WORKER_LATE_POLICY_CONFIRMED: true,
                        WORKER_LATE_PENALTY: {
                          ...policyDraft.WORKER_LATE_PENALTY,
                          mode: e.target.value,
                        },
                      })
                    }
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                  >
                    <option value="every_n_lates">Every N lates (Default N=3, -0.5d)</option>
                    <option value="per_late">Per Late (Half-Day cut each)</option>
                    <option value="none">No Penalty (Count Late as Present)</option>
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(policyDraft.WORKER_WEEKLY_OFF_PAID)}
                    onChange={(e) => setPolicyDraft({ ...policyDraft, WORKER_WEEKLY_OFF_PAID: e.target.checked })}
                  />
                  <span>Weekly Off Paid</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(policyDraft.WORKER_PAY_WEEKLY_OFF_WORK)}
                    onChange={(e) => setPolicyDraft({ ...policyDraft, WORKER_PAY_WEEKLY_OFF_WORK: e.target.checked })}
                  />
                  <span>Pay Wage When Punching on Weekly Off</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(policyDraft.WORKER_PAID_LEAVE)}
                    onChange={(e) => setPolicyDraft({ ...policyDraft, WORKER_PAID_LEAVE: e.target.checked })}
                  />
                  <span>Paid Leave Enabled</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(policyDraft.WORKER_DEFAULT_APPLY_PF)}
                    onChange={(e) => setPolicyDraft({ ...policyDraft, WORKER_DEFAULT_APPLY_PF: e.target.checked })}
                  />
                  <span>Default PF On</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(policyDraft.WORKER_DEFAULT_APPLY_ESIC)}
                    onChange={(e) => setPolicyDraft({ ...policyDraft, WORKER_DEFAULT_APPLY_ESIC: e.target.checked })}
                  />
                  <span>Default ESIC On</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(policyDraft.WORKER_DEFAULT_APPLY_PT)}
                    onChange={(e) => setPolicyDraft({ ...policyDraft, WORKER_DEFAULT_APPLY_PT: e.target.checked })}
                  />
                  <span>Default PT On</span>
                </label>
                <Button size="sm" variant="primary" onClick={handleSavePolicy} className="ml-auto text-xs rounded-xl">
                  Save Policy Settings
                </Button>
              </div>
            </div>
          )}

          {/* Filter & Bulk Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100 dark:border-[var(--color-border)] text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search worker code or name..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 text-xs w-56"
                />
              </div>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 text-xs"
              >
                <option value="all">All Departments</option>
                {departments.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={missingWageOnly}
                  onChange={(e) => setMissingWageOnly(e.target.checked)}
                />
                <span>Missing wage only</span>
              </label>
            </div>

            {selectedIds.size > 0 && (
              <div className="flex flex-wrap items-center gap-2 bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800/40 px-3 py-1.5 rounded-xl">
                <span className="font-bold text-teal-800 dark:text-teal-200">
                  {selectedIds.size} selected:
                </span>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  value={bulkWageInput}
                  onChange={(e) => setBulkWageInput(e.target.value)}
                  placeholder="₹ Wage/day"
                  className="w-24 px-2 py-1 rounded-lg border border-teal-300 bg-white dark:bg-zinc-900 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={handleApplyBulkWage}
                  disabled={isApplyingBulk}
                  className="px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold text-[11px] cursor-pointer"
                >
                  Apply Wage
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkToggleStatutory({ applyPf: true })}
                  className="px-2 py-1 rounded-lg border border-slate-300 bg-white dark:bg-zinc-900 text-[11px] cursor-pointer"
                >
                  PF On
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkToggleStatutory({ applyEsic: true })}
                  className="px-2 py-1 rounded-lg border border-slate-300 bg-white dark:bg-zinc-900 text-[11px] cursor-pointer"
                >
                  ESIC On
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkToggleStatutory({ applyPt: true })}
                  className="px-2 py-1 rounded-lg border border-slate-300 bg-white dark:bg-zinc-900 text-[11px] cursor-pointer"
                >
                  PT On
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Workers Data Table */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)]">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-[var(--surface-2)] border-b border-slate-200 dark:border-[var(--color-border)] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                <th className="py-2.5 px-3">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedIds(new Set(workers.map((w) => w.employeeId)));
                      } else {
                        setSelectedIds(new Set());
                      }
                    }}
                  />
                </th>
                <th className="py-2.5 px-3">Worker</th>
                <th className="py-2.5 px-3">Daily Wage (₹)</th>
                <th className="py-2.5 px-2 text-center">P</th>
                <th className="py-2.5 px-2 text-center">HD</th>
                <th className="py-2.5 px-2 text-center">Late / Cut</th>
                <th className="py-2.5 px-2 text-center" title="Unpaid Holidays (+ Worked Holiday)">Hol</th>
                <th className="py-2.5 px-2 text-center" title="Weekly Offs">WO</th>
                <th className="py-2.5 px-2 text-center">Lv</th>
                <th className="py-2.5 px-2 text-center">Abs</th>
                <th className="py-2.5 px-2 text-right">Paid Days</th>
                <th className="py-2.5 px-3 text-right">Earned</th>
                <th className="py-2.5 px-2 text-center">PF / ESIC / PT</th>
                <th className="py-2.5 px-3 text-right">Loan EMI</th>
                <th className="py-2.5 px-3 text-right">Net Pay</th>
                <th className="py-2.5 px-2 text-center">Alerts</th>
                <th className="py-2.5 px-3 text-right">Slip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
              {isLoading && workers.length === 0 ? (
                <tr>
                  <td colSpan={17} className="py-10 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-1" />
                    Loading daily-wage calculation...
                  </td>
                </tr>
              ) : workers.length === 0 ? (
                <tr>
                  <td colSpan={17} className="py-10 text-center text-slate-400">
                    No daily-wage workers found for {selectedCycleLabel}. Use <strong>Sync Workers</strong> to review existing employees with the Worker job role.
                  </td>
                </tr>
              ) : (
                workers.map((w) => {
                  const c = w.calculation;
                  const b = c.breakdown;
                  return (
                    <tr key={w.employeeId} className="hover:bg-slate-50/70 dark:hover:bg-[var(--surface-2)]/40">
                      <td className="py-2.5 px-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(w.employeeId)}
                          onChange={(e) => {
                            const next = new Set(selectedIds);
                            if (e.target.checked) next.add(w.employeeId);
                            else next.delete(w.employeeId);
                            setSelectedIds(next);
                          }}
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-slate-900 dark:text-white leading-tight">{w.name}</p>
                        <p className="text-[10px] text-slate-500 font-mono">
                          #{w.employeeCode} · {w.department}
                        </p>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={1}
                            max={100000}
                            disabled={w.isPaidLocked}
                            value={wageDrafts[w.employeeId] ?? ''}
                            placeholder="Missing"
                            onChange={(e) => handleWageInputChange(w, e.target.value)}
                            onBlur={(e) => commitRate(w, e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                commitRate(w, (e.target as HTMLInputElement).value);
                              }
                            }}
                            className={`w-24 px-2 py-1 rounded-lg border font-mono text-xs ${
                              w.wageMissing
                                ? 'border-rose-400 bg-rose-50/50 dark:bg-rose-950/20 placeholder:text-rose-500'
                                : 'border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900'
                            } disabled:opacity-60`}
                          />
                          {savingEmpId === w.employeeId && (
                            <RefreshCw className="w-3 h-3 animate-spin text-teal-600" />
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono">{b.present}</td>
                      <td className="py-2.5 px-2 text-center font-mono">{b.halfDays}</td>
                      <td className="py-2.5 px-2 text-center">
                        <div className="font-mono text-[11px]">
                          <span>{b.lateMarks}</span>
                          {b.latePenaltyDays > 0 && (
                            <span className="ml-1 text-rose-600 font-bold">(-{b.latePenaltyDays}d)</span>
                          )}
                        </div>
                        {b.lateMarks > 0 && !w.isPaidLocked && (
                          <select
                            value={w.options.lateHandling}
                            onChange={(e) => handleToggleOption(w, 'lateHandling', e.target.value)}
                            className="mt-0.5 text-[10px] px-1 py-0.5 rounded border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                            title="Confirm late action for this worker"
                          >
                            <option value="company_default">Rule</option>
                            <option value="present">Make Present</option>
                            <option value="half_day">Make Half-Day</option>
                          </select>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono">
                        {b.holidays}
                        {b.workedOnHoliday > 0 && (
                          <span className="ml-1 text-[10px] font-bold text-teal-600" title="Worked on holiday (paid)">
                            +{b.workedOnHoliday}W
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono">
                        {b.weeklyOffs}
                        {b.workedOnWeeklyOff > 0 && (
                          <span className="ml-1 text-[10px] font-bold text-teal-600" title="Worked on weekly off">
                            +{b.workedOnWeeklyOff}W
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono">{b.leave}</td>
                      <td className="py-2.5 px-2 text-center font-mono text-rose-600">{b.absent}</td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold text-teal-700 dark:text-teal-400">
                        {c.paidDays}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold">
                        ₹{c.earned.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <div className="inline-flex items-center gap-1.5 text-[10px]">
                          <label className="inline-flex items-center gap-0.5 cursor-pointer" title={`PF: ₹${c.pf}`}>
                            <input
                              type="checkbox"
                              disabled={w.isPaidLocked}
                              checked={Boolean(w.options.applyPf)}
                              onChange={(e) => handleToggleOption(w, 'applyPf', e.target.checked)}
                            />
                            <span>PF</span>
                          </label>
                          <label className="inline-flex items-center gap-0.5 cursor-pointer" title={`ESIC: ₹${c.esic}`}>
                            <input
                              type="checkbox"
                              disabled={w.isPaidLocked}
                              checked={Boolean(w.options.applyEsic)}
                              onChange={(e) => handleToggleOption(w, 'applyEsic', e.target.checked)}
                            />
                            <span>ESIC</span>
                          </label>
                          <label className="inline-flex items-center gap-0.5 cursor-pointer" title={`PT: ₹${c.pt}`}>
                            <input
                              type="checkbox"
                              disabled={w.isPaidLocked}
                              checked={Boolean(w.options.applyPt)}
                              onChange={(e) => handleToggleOption(w, 'applyPt', e.target.checked)}
                            />
                            <span>PT</span>
                          </label>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {w.hasActiveLoan || c.loanEmi > 0 ? (
                          <div className="space-y-0.5">
                            <span className="font-mono font-semibold text-purple-700 dark:text-purple-400 block">
                              ₹{c.loanEmi.toLocaleString('en-IN')}
                            </span>
                            <button
                              type="button"
                              disabled={w.isPaidLocked}
                              onClick={() =>
                                handleToggleOption(w, 'recoverLoanEmi', !w.options.recoverLoanEmi)
                              }
                              className={`text-[9px] px-1.5 py-0.5 rounded font-bold cursor-pointer ${
                                w.options.recoverLoanEmi
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {w.options.recoverLoanEmi ? 'EMI recovered' : 'EMI deferred'}
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        ₹{c.net.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => setDrilldownWorker(w)}
                          className={`p-1 rounded-lg cursor-pointer ${
                            c.warnings?.some((x: any) => x.code === 'MISSED_PUNCH_OUT' || x.code === 'MISSING_WAGE')
                              ? 'text-amber-600 bg-amber-50 hover:bg-amber-100'
                              : 'text-slate-400 hover:bg-slate-100'
                          }`}
                          title="Inspect day-by-day attendance & warnings"
                        >
                          {c.warnings?.length > 0 ? (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                          )}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {w.payslipId ? (
                          <button
                            type="button"
                            onClick={() => handleOpenWorkerPayslip(w)}
                            className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 text-[10px] font-bold cursor-pointer"
                          >
                            {w.payslipStatus === 'paid' ? 'Paid Slip' : 'View Slip'}
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400">Preview</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {workers.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100/80 dark:bg-zinc-800/70 font-bold text-xs border-t border-slate-200 dark:border-zinc-700">
                  <td colSpan={10} className="py-2.5 px-3 text-right uppercase text-[10px] text-slate-600 dark:text-slate-300">
                    Totals ({summary.workerCount || 0} workers)
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono">{summary.totalPaidDays || 0}</td>
                  <td className="py-2.5 px-3 text-right font-mono">
                    ₹{(summary.totalEarned || 0).toLocaleString('en-IN')}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-[10px]">
                    PF ₹{summary.totalPf || 0} / ESIC ₹{summary.totalEsic || 0} / PT ₹{summary.totalPt || 0}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-purple-700 dark:text-purple-400">
                    ₹{(summary.totalLoanEmi || 0).toLocaleString('en-IN')}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-emerald-700 dark:text-emerald-400">
                    ₹{(summary.totalNet || 0).toLocaleString('en-IN')}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </Card>

      {/* Bulk Wage Upload Modal */}
      <BulkDailyWageUploadModal
        isOpen={showBulkUploadModal}
        periodKey={selectedPeriodKey}
        monthLabel={selectedCycleLabel}
        onClose={() => setShowBulkUploadModal(false)}
        onSuccess={loadPreview}
      />

      {/* Sync Workers Pay-Type Dry-Run / Apply Modal */}
      {syncModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden text-xs">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Sync Workers to Daily-Wage Pay Type (Dry Run Preview)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Matches active employees whose job role matches {(syncModalData.matchedRolePatterns || ['Worker']).join(', ')}
                </p>
              </div>
              <button type="button" onClick={() => setSyncModalData(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <div className="flex items-center gap-3">
                <label className="font-semibold">Effective From Month:</label>
                <input
                  type="month"
                  value={syncEffectiveMonth}
                  onChange={(e) => setSyncEffectiveMonth(e.target.value)}
                  className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-mono"
                />
                <Button size="sm" variant="outline" onClick={handleOpenSyncModal} className="text-xs rounded-lg">
                  Re-check Month
                </Button>
              </div>
              {syncModalData.hasPaidConflict && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Paid payslips exist for {syncEffectiveMonth}. Pick {syncModalData.suggestedEffectiveMonth} or later before applying.
                  </span>
                </div>
              )}
              {(syncModalData.candidates || []).length === 0 ? (
                <p className="text-slate-500 py-4">No un-synced employees matched Worker role patterns.</p>
              ) : (
                <table className="w-full text-left border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden">
                  <thead className="bg-slate-50 dark:bg-zinc-800 text-[10px] uppercase font-bold">
                    <tr>
                      <th className="py-2 px-3">Code</th>
                      <th className="py-2 px-3">Name</th>
                      <th className="py-2 px-3">Designation</th>
                      <th className="py-2 px-3">Last Payslip</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                    {syncModalData.candidates.map((c: any) => (
                      <tr key={c.employeeId}>
                        <td className="py-2 px-3 font-mono font-bold">{c.employeeCode}</td>
                        <td className="py-2 px-3">{c.name}</td>
                        <td className="py-2 px-3">{c.designation}</td>
                        <td className="py-2 px-3">{c.lastPayslipMonth || 'None'}</td>
                        <td className="py-2 px-3">{c.lastPayslipStatus || 'N/A'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <div className="px-6 py-4 border-t border-slate-200 dark:border-zinc-800 flex justify-end gap-2">
              <Button size="sm" variant="outline" onClick={() => setSyncModalData(null)}>Cancel</Button>
              <Button
                size="sm"
                variant="primary"
                disabled={isSyncing || (syncModalData.candidateCount || 0) === 0 || syncModalData.hasPaidConflict}
                onClick={handleConfirmSyncApply}
                className="bg-teal-600 hover:bg-teal-700"
              >
                Confirm &amp; Switch {syncModalData.candidateCount || 0} Worker(s)
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Day-by-Day Attendance & Warning Drilldown Modal */}
      {drilldownWorker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden text-xs">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {drilldownWorker.name} (#{drilldownWorker.employeeCode}) — Daily Attendance &amp; Warnings
                </h3>
                <p className="text-[11px] text-slate-500">
                  Paid Days: {drilldownWorker.calculation.paidDays} · Earned: ₹{drilldownWorker.calculation.earned.toLocaleString('en-IN')}
                </p>
              </div>
              <button type="button" onClick={() => setDrilldownWorker(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {drilldownWorker.calculation.warnings?.length > 0 && (
                <div className="space-y-1.5">
                  {drilldownWorker.calculation.warnings.map((warn: any, idx: number) => (
                    <div key={idx} className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 text-amber-800 dark:text-amber-200">
                      <strong>{warn.code}:</strong> {warn.message}
                      {warn.dates?.length ? ` (${warn.dates.join(', ')})` : ''}
                    </div>
                  ))}
                </div>
              )}
              <table className="w-full text-left border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden">
                <thead className="bg-slate-50 dark:bg-zinc-800 text-[10px] uppercase font-bold">
                  <tr>
                    <th className="py-1.5 px-3">Date</th>
                    <th className="py-1.5 px-3">Classification</th>
                    <th className="py-1.5 px-3 text-right">Day Credit</th>
                    <th className="py-1.5 px-3">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {(drilldownWorker.calculation.days || [])
                    .filter((d: any) => d.classification !== 'not_employed')
                    .map((d: any) => (
                      <tr key={d.date}>
                        <td className="py-1.5 px-3 font-mono">{d.date}</td>
                        <td className="py-1.5 px-3 capitalize font-medium">
                          {String(d.classification).replace(/_/g, ' ')}
                        </td>
                        <td className="py-1.5 px-3 text-right font-mono font-bold">{d.credit}</td>
                        <td className="py-1.5 px-3 text-slate-500">
                          {d.missedPunchOut ? 'Missed punch-out (warn)' : (d.note || '—')}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
