import React, { useState } from 'react';
import { MasterModal } from '../common/MasterModal';
import { ButtonLoader } from '../common/Loader';
import { ShieldCheck, CheckCircle2, AlertTriangle, Users } from 'lucide-react';

interface PayrollEligibilityModalProps {
  isOpen: boolean;
  onClose: () => void;
  summary: any | null;
  onProceed: () => Promise<void> | void;
  proceeding?: boolean;
}

export const PayrollEligibilityModal: React.FC<PayrollEligibilityModalProps> = ({
  isOpen,
  onClose,
  summary,
  onProceed,
  proceeding = false,
}) => {
  const [activeTab, setActiveTab] = useState<
    'exceptions' | 'activeEligible' | 'resignedBeforePeriod' | 'resignedDuringPeriod' | 'terminated' | 'completedFnf' | 'pendingFnf' | 'requiresHrReview'
  >('exceptions');

  if (!isOpen || !summary) return null;

  const counts = summary.counts || {};
  const exceptionRows = [
    ...(summary.requiresHrReview || []),
    ...(summary.resignedBeforePeriod || []),
    ...(summary.resignedDuringPeriod || []),
    ...(summary.terminated || []),
    ...(summary.completedFnf || []),
    ...(summary.pendingFnf || []),
  ];

  const rows =
    activeTab === 'exceptions'
      ? exceptionRows
      : summary[activeTab] || [];

  return (
    <MasterModal
      isOpen={isOpen}
      onClose={onClose}
      width="xl"
      leadIcon={
        <div className="w-10 h-10 rounded-xl border border-amber-500/20 bg-amber-500/10 flex items-center justify-center text-amber-600 dark:text-amber-400">
          <Users className="w-5 h-5" />
        </div>
      }
      title={`Payroll Eligibility & Exclusion Review (${summary.formattedMonth || summary.periodKey})`}
      description="Review resigned, terminated, F&F, and HR-review employees before generating payroll."
      footerLeft={
        <div className="flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-md border border-amber-200 dark:border-amber-800/60 font-medium">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Excluded employees and already-paid payslips are protected automatically</span>
        </div>
      }
      footerRight={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={proceeding}
            className="h-9 px-4 text-xs font-semibold rounded-lg border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onProceed}
            disabled={proceeding}
            className="h-9 px-5 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-900 text-white disabled:opacity-50 flex items-center gap-2 cursor-pointer"
          >
            {proceeding ? <ButtonLoader text="Generating..." size="xs" /> : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
                <span>Confirm & Generate Payroll ({counts.activeEligible + counts.resignedDuringPeriod})</span>
              </>
            )}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-[11px]">
          {[
            { key: 'activeEligible', label: 'Active Eligible', count: counts.activeEligible || 0, cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
            { key: 'resignedBeforePeriod', label: 'Resigned Before', count: counts.resignedBeforePeriod || 0, cls: 'bg-slate-50 text-slate-700 border-slate-200' },
            { key: 'resignedDuringPeriod', label: 'Resigned During', count: counts.resignedDuringPeriod || 0, cls: 'bg-sky-50 text-sky-700 border-sky-200' },
            { key: 'terminated', label: 'Terminated', count: counts.terminated || 0, cls: 'bg-rose-50 text-rose-700 border-rose-200' },
            { key: 'completedFnf', label: 'Completed F&F', count: counts.completedFnf || 0, cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
            { key: 'pendingFnf', label: 'Pending F&F', count: counts.pendingFnf || 0, cls: 'bg-amber-50 text-amber-700 border-amber-200' },
            { key: 'requiresHrReview', label: 'HR Review', count: counts.requiresHrReview || 0, cls: 'bg-rose-100 text-rose-800 border-rose-300' },
          ].map((b) => (
            <button
              key={b.key}
              type="button"
              onClick={() => setActiveTab(b.key as any)}
              className={`p-2 rounded-lg border text-left transition cursor-pointer ${b.cls} ${activeTab === b.key ? 'ring-2 ring-slate-900/20 font-bold' : ''}`}
            >
              <div className="text-[10px] opacity-80">{b.label}</div>
              <div className="text-sm font-mono font-bold">{b.count}</div>
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('exceptions')}
            className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
              activeTab === 'exceptions'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'bg-slate-100 text-slate-600 dark:bg-[var(--surface-2)] dark:text-slate-300'
            }`}
          >
            All Exceptions & Exits ({exceptionRows.length})
          </button>
          <span className="text-[11px] text-slate-500">Showing {rows.length} record(s)</span>
        </div>

        <div className="max-h-72 overflow-auto border border-slate-200 dark:border-[var(--color-border)] rounded-xl">
          <table className="w-full text-[11px]">
            <thead className="bg-slate-100 dark:bg-[var(--surface-2)] sticky top-0 text-left">
              <tr>
                <th className="p-2">Code</th>
                <th className="p-2">Employee Name</th>
                <th className="p-2">Status</th>
                <th className="p-2">Resign Date</th>
                <th className="p-2">Last Working Date</th>
                <th className="p-2">Treatment / Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-slate-400">
                    No records in this category.
                  </td>
                </tr>
              ) : (
                rows.map((r: any) => (
                  <tr key={r.employeeId}>
                    <td className="p-2 font-mono font-semibold">{r.employeeCode}</td>
                    <td className="p-2 font-medium">{r.employeeName}</td>
                    <td className="p-2">
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px]">
                        {r.employmentStatus}
                      </span>
                    </td>
                    <td className="p-2 font-mono">{r.resignationDate || '—'}</td>
                    <td className="p-2 font-mono">{r.lastWorkingDate || '—'}</td>
                    <td className="p-2">
                      <span className={`inline-flex items-center gap-1 ${r.isEligibleForRegularPayroll ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                        {!r.isEligibleForRegularPayroll && <AlertTriangle className="w-3 h-3 shrink-0" />}
                        {r.reason}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </MasterModal>
  );
};
