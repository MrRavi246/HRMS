import React, { useState, useEffect, useMemo } from 'react';
import {
  DollarSign,
  Download,
  AlertTriangle,
  CheckCircle,
  FileSpreadsheet,
  Calendar,
  Layers,
  HelpCircle,
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { payrollService, exportService } from '../../services/api';
import { formatPeriodKeyToLabel } from '../../utils/istDate';

interface MonthlyCtcModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: any;
  periodKey: string; // 'YYYY-MM'
  onSuccess?: () => void;
  showToast?: (msg: string) => void;
}

export const MonthlyCtcModal: React.FC<MonthlyCtcModalProps> = ({
  isOpen,
  onClose,
  employee,
  periodKey,
  onSuccess,
  showToast,
}) => {
  const periodLabel = useMemo(() => formatPeriodKeyToLabel(periodKey), [periodKey]);

  const [scope, setScope] = useState<'this_month' | 'from_this_month'>('this_month');
  const [monthlyCtc, setMonthlyCtc] = useState<number>(60000);
  const [basicDa, setBasicDa] = useState<number | ''>('');
  const [bonusAnnual, setBonusAnnual] = useState<number>(0);
  const [reason, setReason] = useState<string>('');
  const [isCustomBasic, setIsCustomBasic] = useState<boolean>(false);

  const [preview, setPreview] = useState<any | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState<boolean>(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);

  // Initialize values when employee or modal opens
  useEffect(() => {
    if (!employee || !isOpen) return;

    const struct = employee.salaryStructure;
    let initialMonthlyCtc = 60000;

    if (struct) {
      if (struct.grossSalary && struct.grossSalary > 0) {
        initialMonthlyCtc = struct.grossSalary;
      } else if (struct.monthlyCtc && struct.monthlyCtc > 0) {
        initialMonthlyCtc = struct.monthlyCtc;
      } else if (struct.ctc > 0) {
        initialMonthlyCtc = struct.ctc > 80000 ? Math.round(struct.ctc / 12) : Math.round(struct.ctc);
      }
    }

    setMonthlyCtc(initialMonthlyCtc);
    setBasicDa(struct?.basicSalary || Math.round(initialMonthlyCtc * 0.6));
    setBonusAnnual(struct?.diwaliBonusApplicable === false ? 0 : (struct?.diwaliBonusMonthlyDeduction || 0) * 12);
    setReason('');
    setScope('this_month');
    setIsCustomBasic(false);
  }, [employee, isOpen]);

  // Update preview whenever parameters change
  useEffect(() => {
    if (!isOpen || !monthlyCtc || monthlyCtc <= 0) return;

    let isMounted = true;
    setIsLoadingPreview(true);
    setPreviewError(null);

    const struct = employee?.salaryStructure;
    payrollService
      .previewStructure({
        employeeId: employee?.id,
        monthlyCtc: Number(monthlyCtc),
        basicDa: isCustomBasic && typeof basicDa === 'number' && basicDa > 0 ? Number(basicDa) : undefined,
        bonusAnnual: Number(bonusAnnual) || 0,
        ctcBasicPercent: 60,
        esicApplicable: struct?.esicApplicable,
        esicType: struct?.esicType,
        esicValue: struct?.esicValue,
        employerEsicApplicable: struct?.employerEsicApplicable,
        employerEsicType: struct?.employerEsicType,
        employerEsicValue: struct?.employerEsicValue,
        advanceBonusApplicable: struct?.advanceBonusApplicable,
        advanceBonusAmount: struct?.advanceBonusAmount,
      })
      .then((res) => {
        if (!isMounted) return;
        if (res.success && res.data) {
          setPreview(res.data);
          if (!isCustomBasic) {
            setBasicDa(res.data.basicDa);
          }
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        const msg = err.response?.data?.message || err.message || 'Invalid structure inputs';
        setPreviewError(msg);
      })
      .finally(() => {
        if (isMounted) setIsLoadingPreview(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, monthlyCtc, basicDa, bonusAnnual, isCustomBasic, employee]);

  const handleSave = async () => {
    if (!reason.trim()) {
      showToast?.('A reason is required to record CTC changes.');
      return;
    }
    if (!monthlyCtc || monthlyCtc <= 0) {
      showToast?.('Monthly CTC must be greater than 0.');
      return;
    }
    if (previewError) {
      showToast?.(previewError);
      return;
    }

    setIsSaving(true);
    try {
      const res = await payrollService.setMonthlyOverride({
        employeeId: employee.id,
        periodKey,
        monthlyCtc: Number(monthlyCtc),
        basicDa: isCustomBasic && typeof basicDa === 'number' ? Number(basicDa) : undefined,
        bonusAnnual: Number(bonusAnnual) || 0,
        reason: reason.trim(),
        scope,
      });

      if (res.success) {
        showToast?.(res.message || 'CTC updated successfully');
        onSuccess?.();
        onClose();
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to update CTC';
      showToast?.(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadExcel = async () => {
    if (!preview) return;
    setIsDownloading(true);
    try {
      await exportService.downloadCtcStructureExcel({
        employeeId: employee.id,
        employeeName: employee.user?.name || employee.name || 'Test Employee',
        period: periodKey,
        monthlyCtc: preview.monthlyCtc,
        basicDa: preview.basicDa,
        bonusAnnual: preview.bonusAnnual,
      });
      showToast?.('CTC Salary Structure Excel downloaded.');
    } catch (err: any) {
      showToast?.('Export failed: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsDownloading(false);
    }
  };

  if (!employee) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`CTC Salary Structure - ${employee.user?.name || employee.name || 'Employee'}`}
      subtitle={`Configure CTC for ${periodLabel} • ${employee.employeeCode || employee.employee_code}`}
      maxWidth="lg"
    >
      <div className="space-y-6 text-slate-800 dark:text-slate-200">
        {/* Scope Selector: This month only vs From this month onward */}
        <div className="bg-slate-50 dark:bg-[var(--surface-2)] p-4 rounded-xl border border-slate-200 dark:border-[var(--color-border)]">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2 block">
            Modification Scope
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setScope('this_month')}
              className={`p-3 rounded-lg border text-left transition-all ${
                scope === 'this_month'
                  ? 'border-brand-600 bg-brand-50/70 dark:bg-brand-950/30 dark:border-brand-500 text-brand-900 dark:text-brand-100 shadow-xs'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[var(--surface-1)] hover:bg-slate-50 dark:hover:bg-[var(--surface-3)]'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-brand-700 dark:text-brand-400">This Month Only</span>
                <span className="text-[10px] bg-brand-200 dark:bg-brand-900 text-brand-800 dark:text-brand-200 px-1.5 py-0.5 rounded font-semibold">
                  DEFAULT
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                Overrides CTC strictly for {periodLabel}. Leaves all past and future months untouched.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setScope('from_this_month')}
              className={`p-3 rounded-lg border text-left transition-all ${
                scope === 'from_this_month'
                  ? 'border-purple-600 bg-purple-50/70 dark:bg-purple-950/30 dark:border-purple-500 text-purple-900 dark:text-purple-100 shadow-xs'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[var(--surface-1)] hover:bg-slate-50 dark:hover:bg-[var(--surface-3)]'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-purple-700 dark:text-purple-400">From This Month Onward</span>
                <span className="text-[10px] bg-purple-200 dark:bg-purple-900 text-purple-800 dark:text-purple-200 px-1.5 py-0.5 rounded font-semibold">
                  REVISION
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                Records a new permanent SalaryRevision starting {periodLabel} and updates the base structure.
              </p>
            </button>
          </div>
        </div>

        {/* Inputs Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
              Monthly CTC (₹) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-slate-400 font-semibold">₹</span>
              <input
                type="number"
                min="1000"
                step="500"
                value={monthlyCtc || ''}
                onChange={(e) => setMonthlyCtc(Number(e.target.value))}
                placeholder="60000"
                className="w-full pl-8 pr-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[var(--surface-2)] text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-brand-500 outline-none"
              />
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
              Annual: ₹{((monthlyCtc || 0) * 12).toLocaleString('en-IN')}
            </span>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Basic + DA (₹)
              </label>
              <button
                type="button"
                onClick={() => {
                  setIsCustomBasic(!isCustomBasic);
                  if (isCustomBasic) {
                    setBasicDa(Math.round((monthlyCtc || 0) * 0.6));
                  }
                }}
                className="text-[11px] text-brand-600 dark:text-brand-400 hover:underline font-medium"
              >
                {isCustomBasic ? 'Auto 60%' : 'Custom Basic'}
              </button>
            </div>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-slate-400 font-semibold">₹</span>
              <input
                type="number"
                disabled={!isCustomBasic}
                value={basicDa === '' ? '' : basicDa}
                onChange={(e) => setBasicDa(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="36000"
                className="w-full pl-8 pr-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[var(--surface-2)] text-slate-900 dark:text-white font-medium disabled:opacity-60 disabled:bg-slate-100 dark:disabled:bg-slate-800 focus:ring-2 focus:ring-brand-500 outline-none"
              />
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
              {isCustomBasic ? 'Manual basic entry' : 'Default: 60% of monthly CTC'}
            </span>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
              Annual Festive Bonus Provision (₹)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-slate-400 font-semibold">₹</span>
              <input
                type="number"
                min="0"
                step="500"
                value={bonusAnnual || ''}
                onChange={(e) => setBonusAnnual(Number(e.target.value))}
                placeholder="0"
                className="w-full pl-8 pr-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[var(--surface-2)] text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-brand-500 outline-none"
              />
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
              Monthly cut from CTC: ₹{Math.round((bonusAnnual || 0) / 12).toLocaleString('en-IN')}/mo
            </span>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
              Reason for Adjustment <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. November special festival allowance alignment"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[var(--surface-2)] text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-brand-500 outline-none"
            />
            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
              Logged in audit trail for compliance
            </span>
          </div>
        </div>

        {/* Error notification */}
        {previewError && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg flex items-center gap-2 text-rose-700 dark:text-rose-300 text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{previewError}</span>
          </div>
        )}

        {/* Reference Sheet Style CTC Salary Structure Display */}
        {preview && (
          <div className="border border-slate-200 dark:border-[var(--color-border)] rounded-xl overflow-hidden shadow-xs">
            {/* Sheet Title Bar */}
            <div className="bg-slate-100 dark:bg-[var(--surface-2)] px-4 py-3 border-b border-slate-200 dark:border-[var(--color-border)] flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-white">
                  CMK Electro Power Pvt. Ltd
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
                  CTC Salary Structure (Client Reference Sheet Format)
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadExcel}
                disabled={isDownloading}
                className="text-xs flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" />
                {isDownloading ? 'Downloading...' : 'Download Excel'}
              </Button>
            </div>

            {/* Employee Banner */}
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-[var(--surface-3)] grid grid-cols-2 text-xs border-b border-slate-200 dark:border-[var(--color-border)]">
              <div>
                <span className="text-slate-500 dark:text-slate-400 font-medium">Name of Employee: </span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {employee.user?.name || employee.name || 'Test Employee'}
                </span>
              </div>
              <div className="text-right">
                <span className="text-slate-500 dark:text-slate-400 font-medium">CTC (Monthly): </span>
                <span className="font-bold text-brand-600 dark:text-brand-400">
                  ₹{preview.monthlyCtc.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Structure Breakdown Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100/70 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-[var(--color-border)]">
                  <tr>
                    <th className="py-2 px-4">Particulars</th>
                    <th className="py-2 px-4 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                  <tr>
                    <td className="py-1.5 px-4 font-medium">Basic + DA</td>
                    <td className="py-1.5 px-4 text-right tabular-nums font-semibold">
                      ₹{preview.basicDa.toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-4 font-medium">HRA</td>
                    <td className="py-1.5 px-4 text-right tabular-nums font-semibold">
                      ₹{preview.hra.toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr className="bg-slate-50/50 dark:bg-[var(--surface-2)]/50 font-bold text-slate-900 dark:text-white">
                    <td className="py-2 px-4">Total Gross</td>
                    <td className="py-2 px-4 text-right tabular-nums">
                      ₹{preview.grossSalary.toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-4 text-slate-600 dark:text-slate-300">PF (Employee)</td>
                    <td className="py-1.5 px-4 text-right tabular-nums text-rose-600 dark:text-rose-400">
                      ₹{preview.pfEmployee.toLocaleString('en-IN')}
                    </td>
                  </tr>
                  {preview.employeeEsic > 0 && (
                    <tr>
                      <td className="py-1.5 px-4 text-slate-600 dark:text-slate-300">ESIC (Employee)</td>
                      <td className="py-1.5 px-4 text-right tabular-nums text-rose-600 dark:text-rose-400">
                        ₹{preview.employeeEsic.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  )}
                  {preview.employerEsic > 0 && (
                    <tr>
                      <td className="py-1.5 px-4 text-slate-600 dark:text-slate-300">ESIC (Employer Cut)</td>
                      <td className="py-1.5 px-4 text-right tabular-nums text-rose-600 dark:text-rose-400">
                        ₹{preview.employerEsic.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className="py-1.5 px-4 text-slate-600 dark:text-slate-300">PT (Professional Tax)</td>
                    <td className="py-1.5 px-4 text-right tabular-nums text-rose-600 dark:text-rose-400">
                      ₹{preview.pt.toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr className="bg-rose-50/40 dark:bg-rose-950/20 font-bold text-rose-700 dark:text-rose-300">
                    <td className="py-2 px-4">Total Deduction</td>
                    <td className="py-2 px-4 text-right tabular-nums">
                      ₹{preview.totalDeductions.toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr className="bg-emerald-50 dark:bg-emerald-950/30 font-bold text-emerald-800 dark:text-emerald-200">
                    <td className="py-2 px-4 text-sm">Net Salary (Take Home)</td>
                    <td className="py-2 px-4 text-right tabular-nums text-sm">
                      ₹{preview.netSalary.toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-4 text-slate-600 dark:text-slate-300">PF Employer</td>
                    <td className="py-1.5 px-4 text-right tabular-nums">
                      ₹{preview.pfEmployer.toLocaleString('en-IN')}
                    </td>
                  </tr>
                  {preview.employerEsic > 0 && (
                    <tr>
                      <td className="py-1.5 px-4 text-slate-600 dark:text-slate-300">ESIC Employer</td>
                      <td className="py-1.5 px-4 text-right tabular-nums">
                        ₹{preview.employerEsic.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className="py-1.5 px-4 text-slate-600 dark:text-slate-300">Bonus (Annually)</td>
                    <td className="py-1.5 px-4 text-right tabular-nums">
                      ₹{preview.bonusAnnual.toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr className="bg-slate-50/50 dark:bg-[var(--surface-2)]/50 font-bold">
                    <td className="py-2 px-4">Total Employer Contribution</td>
                    <td className="py-2 px-4 text-right tabular-nums">
                      ₹{preview.employerContribution.toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr className="bg-brand-50/50 dark:bg-brand-950/20 font-bold text-brand-900 dark:text-brand-100">
                    <td className="py-2 px-4">CTC (Monthly)</td>
                    <td className="py-2 px-4 text-right tabular-nums">
                      ₹{preview.monthlyCtc.toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr className="bg-brand-50/50 dark:bg-brand-950/20 font-bold text-brand-900 dark:text-brand-100">
                    <td className="py-2 px-4">CTC (Yearly)</td>
                    <td className="py-2 px-4 text-right tabular-nums">
                      ₹{preview.yearlyCtc.toLocaleString('en-IN')}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Salary Bifurcation Verification Block */}
            <div className="bg-slate-100/70 dark:bg-[var(--surface-3)] p-3 border-t border-slate-200 dark:border-[var(--color-border)]">
              <h5 className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2 flex items-center justify-between">
                <span>Salary Bifurcation (Identity Verification)</span>
                {preview.identityCheck && (
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" /> Exact Match (Net + PF + PT + Bonus + ESIC = CTC)
                  </span>
                )}
              </h5>
              <div className={`grid grid-cols-2 ${(preview.employeeEsic + preview.employerEsic) > 0 ? 'sm:grid-cols-6' : 'sm:grid-cols-5'} gap-2 text-[11px] text-center`}>
                <div className="p-2 bg-white dark:bg-[var(--surface-1)] rounded border border-slate-200 dark:border-[var(--color-border)]">
                  <div className="text-slate-400">Net Salary</div>
                  <div className="font-bold text-slate-900 dark:text-white">₹{preview.netSalary.toLocaleString('en-IN')}</div>
                </div>
                <div className="p-2 bg-white dark:bg-[var(--surface-1)] rounded border border-slate-200 dark:border-[var(--color-border)]">
                  <div className="text-slate-400">PF (EE + ER)</div>
                  <div className="font-bold text-slate-900 dark:text-white">₹{preview.pfTotal.toLocaleString('en-IN')}</div>
                </div>
                <div className="p-2 bg-white dark:bg-[var(--surface-1)] rounded border border-slate-200 dark:border-[var(--color-border)]">
                  <div className="text-slate-400">PT</div>
                  <div className="font-bold text-slate-900 dark:text-white">₹{preview.pt.toLocaleString('en-IN')}</div>
                </div>
                {(preview.employeeEsic + preview.employerEsic) > 0 && (
                  <div className="p-2 bg-white dark:bg-[var(--surface-1)] rounded border border-slate-200 dark:border-[var(--color-border)]">
                    <div className="text-slate-400">ESIC (Total)</div>
                    <div className="font-bold text-slate-900 dark:text-white">₹{(preview.employeeEsic + preview.employerEsic).toLocaleString('en-IN')}</div>
                  </div>
                )}
                <div className="p-2 bg-white dark:bg-[var(--surface-1)] rounded border border-slate-200 dark:border-[var(--color-border)]">
                  <div className="text-slate-400">Bonus (Mo)</div>
                  <div className="font-bold text-slate-900 dark:text-white">₹{preview.bonusMonthly.toLocaleString('en-IN')}</div>
                </div>
                <div className="p-2 bg-brand-50 dark:bg-brand-950/40 rounded border border-brand-200 dark:border-brand-800 col-span-2 sm:col-span-1">
                  <div className="text-brand-700 dark:text-brand-300 font-semibold">Total CTC</div>
                  <div className="font-bold text-brand-900 dark:text-brand-100">₹{preview.monthlyCtc.toLocaleString('en-IN')}</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal Actions */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-[var(--color-border)]">
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSave}
            disabled={isSaving || !reason.trim() || !!previewError}
            className="flex items-center gap-2"
          >
            {isSaving ? 'Saving...' : `Apply for ${periodLabel}`}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

