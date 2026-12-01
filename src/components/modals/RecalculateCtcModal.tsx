import React, { useState, useEffect } from 'react';
import {
  RotateCcw,
  AlertTriangle,
  CheckCircle,
  Users,
  TrendingDown,
  TrendingUp,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { payrollService } from '../../services/api';
import { formatPeriodKeyToLabel } from '../../utils/istDate';

interface RecalculateCtcModalProps {
  isOpen: boolean;
  onClose: () => void;
  periodKey: string; // 'YYYY-MM'
  onSuccess?: () => void;
  showToast?: (msg: string) => void;
}

export const RecalculateCtcModal: React.FC<RecalculateCtcModalProps> = ({
  isOpen,
  onClose,
  periodKey,
  onSuccess,
  showToast,
}) => {
  const periodLabel = formatPeriodKeyToLabel(periodKey);

  const [isLoading, setIsLoading] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [data, setData] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmApply, setConfirmApply] = useState(false);

  const fetchDryRun = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await payrollService.recalculateStructures({
        effectiveMonth: periodKey,
        apply: false,
      });
      if (res.success && res.data) {
        setData(res.data);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to preview recalculation');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setConfirmApply(false);
      fetchDryRun();
    }
  }, [isOpen, periodKey]);

  const handleApply = async () => {
    setIsApplying(true);
    try {
      const res = await payrollService.recalculateStructures({
        effectiveMonth: periodKey,
        apply: true,
      });
      if (res.success) {
        showToast?.(`Recalculation applied successfully for ${periodLabel}.`);
        onSuccess?.();
        onClose();
      }
    } catch (err: any) {
      showToast?.(err.response?.data?.message || err.message || 'Recalculation failed');
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Align CTC Salary Structure - ${periodLabel}`}
      subtitle="Recalculate CTC and statutory bifurcation for all active employees under client specification"
      maxWidth="3xl"
    >
      <div className="space-y-5 text-slate-800 dark:text-slate-200">
        {/* Policy notice */}
        <div className="p-4 bg-brand-50/70 dark:bg-brand-950/30 border border-brand-200 dark:border-brand-800 rounded-xl text-xs space-y-1">
          <div className="font-bold text-brand-900 dark:text-brand-100 flex items-center gap-1.5">
            <RotateCcw className="w-4 h-4 text-brand-600" />
            Client Calculation Specification
          </div>
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
            Monthly CTC equals Gross Salary; statutory deductions (PF Employee + PF Employer + ESIC + PT + Bonus) are itemized from Gross and HRA balances any unallocated remainder. This updates SalaryRevisions and records monthly records for {periodLabel}.
          </p>
        </div>

        {error && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg flex items-center gap-2 text-rose-700 dark:text-rose-300 text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {isLoading ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Evaluating active employee compensation structures...
          </div>
        ) : data ? (
          <div className="space-y-4">
            {/* Impact Metric Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-3 bg-slate-50 dark:bg-[var(--surface-2)] rounded-lg border border-slate-200 dark:border-[var(--color-border)]">
                <div className="text-[11px] text-slate-500">Total Evaluated</div>
                <div className="text-lg font-bold text-slate-900 dark:text-white">
                  {data.summary.evaluatedCount}
                </div>
              </div>
              <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg border border-amber-200 dark:border-amber-800">
                <div className="text-[11px] text-amber-700 dark:text-amber-300">Gross Changing</div>
                <div className="text-lg font-bold text-amber-900 dark:text-amber-100">
                  {data.summary.grossChangedCount}
                </div>
              </div>
              <div className="p-3 bg-blue-50 dark:bg-blue-950/30 rounded-lg border border-blue-200 dark:border-blue-800">
                <div className="text-[11px] text-blue-700 dark:text-blue-300">Net Changing</div>
                <div className="text-lg font-bold text-blue-900 dark:text-blue-100">
                  {data.summary.netChangedCount}
                </div>
              </div>
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-lg border border-emerald-200 dark:border-emerald-800">
                <div className="text-[11px] text-emerald-700 dark:text-emerald-300">Unchanged</div>
                <div className="text-lg font-bold text-emerald-900 dark:text-emerald-100">
                  {data.summary.unchangedCount}
                </div>
              </div>
            </div>

            {/* Diffs Preview Table */}
            <div className="border border-slate-200 dark:border-[var(--color-border)] rounded-xl overflow-hidden max-h-72 overflow-y-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 font-bold sticky top-0 border-b border-slate-200 dark:border-[var(--color-border)]">
                  <tr>
                    <th className="py-2.5 px-3">Employee</th>
                    <th className="py-2.5 px-3 text-right">Monthly CTC</th>
                    <th className="py-2.5 px-3 text-right">Gross (Old → New)</th>
                    <th className="py-2.5 px-3 text-right">Net (Old → New)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                  {data.rows.map((r: any) => (
                    <tr key={r.employeeId} className="hover:bg-slate-50 dark:hover:bg-[var(--surface-2)]">
                      <td className="py-2 px-3">
                        <div className="font-semibold text-slate-900 dark:text-white">{r.employeeName}</div>
                        <div className="text-[10px] text-slate-400">{r.employeeCode} • {r.designation}</div>
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums font-semibold">
                        ₹{r.monthlyCtc.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums">
                        <span className="text-slate-400">₹{r.oldGross.toLocaleString('en-IN')}</span>
                        <ArrowRight className="w-3 h-3 inline mx-1 text-slate-400" />
                        <span className="font-bold text-slate-900 dark:text-white">
                          ₹{r.newGross.toLocaleString('en-IN')}
                        </span>
                        <span className={`ml-1 text-[10px] ${r.grossDiff >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                          ({r.grossDiff >= 0 ? `+${r.grossDiff}` : r.grossDiff})
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums">
                        <span className="text-slate-400">₹{r.oldNet.toLocaleString('en-IN')}</span>
                        <ArrowRight className="w-3 h-3 inline mx-1 text-slate-400" />
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          ₹{r.newNet.toLocaleString('en-IN')}
                        </span>
                        <span className={`ml-1 text-[10px] ${r.netDiff >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                          ({r.netDiff >= 0 ? `+${r.netDiff}` : r.netDiff})
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Confirmation checkbox */}
            <div className="p-3 bg-slate-50 dark:bg-[var(--surface-2)] rounded-lg border border-slate-200 dark:border-[var(--color-border)]">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmApply}
                  onChange={(e) => setConfirmApply(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                <span className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                  I confirm applying this CTC calculation alignment for {periodLabel}. This will create SalaryRevisions effective {periodLabel} in a single atomic transaction.
                </span>
              </label>
            </div>
          </div>
        ) : null}

        {/* Footer actions */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-[var(--color-border)]">
          <Button variant="outline" onClick={onClose} disabled={isApplying}>
            Close
          </Button>
          <Button
            variant="primary"
            onClick={handleApply}
            disabled={!confirmApply || isApplying || isLoading}
            className="flex items-center gap-2"
          >
            {isApplying ? 'Applying Transaction...' : `Apply for ${periodLabel}`}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

