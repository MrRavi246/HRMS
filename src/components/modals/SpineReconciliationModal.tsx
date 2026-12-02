import React, { useState } from 'react';
import { MasterModal } from '../common/MasterModal';
import { payrollService } from '../../services/api';
import { ButtonLoader } from '../common/Loader';
import {
  FileSpreadsheet,
  Upload,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';

interface SpineReconciliationModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultPeriodKey: string;
  onSuccess?: () => void;
}

export const SpineReconciliationModal: React.FC<SpineReconciliationModalProps> = ({
  isOpen,
  onClose,
  defaultPeriodKey,
  onSuccess,
}) => {
  const [periodKey, setPeriodKey] = useState(defaultPeriodKey || '2026-11');
  const [staffFile, setStaffFile] = useState<File | null>(null);
  const [workerFile, setWorkerFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<any | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<'all' | 'mismatches' | 'unmapped'>('all');

  if (!isOpen) return null;

  const handlePreview = async () => {
    if (!staffFile && !workerFile) {
      setError('Please select at least one Staff or Worker Salary Spine Excel file.');
      return;
    }
    setError(null);
    setLoadingPreview(true);
    try {
      const fd = new FormData();
      if (periodKey) fd.append('periodKey', periodKey);
      if (staffFile) fd.append('staffFile', staffFile);
      if (workerFile) fd.append('workerFile', workerFile);
      const res = await payrollService.previewSpineReconciliation(fd);
      if (res.success && res.data) {
        setPreview(res.data);
        if (res.data.periodKey) setPeriodKey(res.data.periodKey);
      } else {
        setError(res.message || 'Failed to parse Salary Spine files.');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to preview reconciliation.');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleApply = async () => {
    if (!preview?.rows?.length) return;
    setError(null);
    setApplying(true);
    try {
      const filenames = [staffFile?.name, workerFile?.name].filter(Boolean).join(' + ');
      const res = await payrollService.applySpineReconciliation({
        periodKey: preview.periodKey || periodKey,
        rows: preview.rows,
        sourceFilename: filenames || undefined,
      });
      if (res.success) {
        if (onSuccess) onSuccess();
        onClose();
      } else {
        setError(res.message || 'Failed to apply reconciliation overrides.');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to apply reconciliation.');
    } finally {
      setApplying(false);
    }
  };

  const filteredRows = (preview?.rows || []).filter((r: any) => {
    if (filterMode === 'mismatches') return r.mismatches && r.mismatches.length > 0;
    if (filterMode === 'unmapped') return r.mappingStatus === 'missing_employee' || r.mappingStatus === 'duplicate_mapping';
    return true;
  });

  return (
    <MasterModal
      isOpen={isOpen}
      onClose={onClose}
      width="xl"
      leadIcon={
        <div className="w-10 h-10 rounded-xl border border-indigo-500/20 bg-indigo-500/10 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
          <FileSpreadsheet className="w-5 h-5" />
        </div>
      }
      title="Salary Spine Payroll Reconciliation"
      description="Upload Staff & Worker Salary Spine Excel files to preview employee-wise diffs and save approved period overrides."
      footerLeft={
        <div className="flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-md border border-amber-200 dark:border-amber-800/60 font-medium">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Historical attendance rows remain untouched; audited period snapshot saved</span>
        </div>
      }
      footerRight={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 text-xs font-semibold rounded-lg border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            Cancel
          </button>
          {preview && (
            <button
              type="button"
              onClick={handleApply}
              disabled={applying}
              className="h-9 px-5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 flex items-center gap-2 cursor-pointer"
            >
              {applying ? <ButtonLoader text="Applying..." size="xs" /> : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Approve & Apply ({preview.summary?.matchedCount || 0} Matched)</span>
                </>
              )}
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        {error && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)]">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Payroll Period (YYYY-MM)
            </label>
            <input
              type="month"
              value={periodKey}
              onChange={(e) => setPeriodKey(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Staff Salary Spine (.xlsx)
            </label>
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={(e) => setStaffFile(e.target.files?.[0] || null)}
              className="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 cursor-pointer"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Worker Salary Spine (.xlsx, Master sheet)
            </label>
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={(e) => setWorkerFile(e.target.files?.[0] || null)}
              className="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-amber-50 file:text-amber-700 cursor-pointer"
            />
          </div>
        </div>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={handlePreview}
            disabled={loadingPreview || (!staffFile && !workerFile)}
            className="h-9 px-4 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-900 text-white disabled:opacity-50 flex items-center gap-2 cursor-pointer"
          >
            {loadingPreview ? <ButtonLoader text="Scanning..." size="xs" /> : (
              <>
                <Upload className="w-3.5 h-3.5" />
                <span>Scan & Preview Differences</span>
              </>
            )}
          </button>

          {preview && (
            <div className="flex items-center gap-1.5 text-xs">
              {(['all', 'mismatches', 'unmapped'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setFilterMode(m)}
                  className={`px-2.5 py-1 rounded-lg font-semibold capitalize cursor-pointer ${
                    filterMode === m
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          )}
        </div>

        {preview && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)]">
                <div className="text-[10px] text-slate-500">Staff / Workers</div>
                <div className="font-bold font-mono">{preview.summary.totalStaff} / {preview.summary.totalWorkers}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                <div className="text-[10px] text-emerald-700 dark:text-emerald-300">Matched</div>
                <div className="font-bold font-mono text-emerald-700 dark:text-emerald-300">{preview.summary.matchedCount}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800">
                <div className="text-[10px] text-rose-700 dark:text-rose-300">Missing / Dup</div>
                <div className="font-bold font-mono text-rose-700 dark:text-rose-300">
                  {preview.summary.missingEmployees} / {preview.summary.duplicateMappings}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                <div className="text-[10px] text-amber-700 dark:text-amber-300">Spine Net Total</div>
                <div className="font-bold font-mono">₹{Number(preview.summary.totalSpineNetPay).toLocaleString('en-IN')}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800">
                <div className="text-[10px] text-indigo-700 dark:text-indigo-300">Net Diff</div>
                <div className="font-bold font-mono">₹{Number(preview.summary.totalDifference).toLocaleString('en-IN')}</div>
              </div>
            </div>

            <div className="max-h-80 overflow-auto border border-slate-200 dark:border-[var(--color-border)] rounded-xl">
              <table className="w-full text-[11px]">
                <thead className="bg-slate-100 dark:bg-[var(--surface-2)] sticky top-0 text-left">
                  <tr>
                    <th className="p-2">Code</th>
                    <th className="p-2">Employee</th>
                    <th className="p-2">Type</th>
                    <th className="p-2">Mapping</th>
                    <th className="p-2 text-right">Paid Days (S/H)</th>
                    <th className="p-2 text-right">Spine Net</th>
                    <th className="p-2 text-right">HRMS Net</th>
                    <th className="p-2 text-right">Diff</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                  {filteredRows.map((r: any, idx: number) => (
                    <tr key={`${r.sourceCode}-${idx}`} className={r.mappingStatus === 'missing_employee' ? 'bg-rose-50/50 dark:bg-rose-950/20' : ''}>
                      <td className="p-2 font-mono font-semibold">{r.sourceCode}</td>
                      <td className="p-2">{r.employeeName}</td>
                      <td className="p-2">{r.payType === 'daily_wage' ? 'Worker' : 'Staff'}</td>
                      <td className="p-2">
                        {r.mappingStatus === 'matched' && <span className="text-emerald-600 font-semibold">Matched ({r.employeeCode})</span>}
                        {r.mappingStatus === 'alias_mapped' && <span className="text-indigo-600 font-semibold">Alias → {r.employeeCode}</span>}
                        {r.mappingStatus === 'missing_employee' && (
                          <span className="inline-flex items-center gap-1 text-rose-600 font-semibold">
                            <AlertTriangle className="w-3 h-3" /> Missing
                          </span>
                        )}
                        {r.mappingStatus === 'duplicate_mapping' && <span className="text-amber-600 font-semibold">Duplicate</span>}
                      </td>
                      <td className="p-2 text-right font-mono">{r.spinePaidDays} / {r.hrmsPaidDays ?? '—'}</td>
                      <td className="p-2 text-right font-mono">₹{Number(r.spineNetPay).toLocaleString('en-IN')}</td>
                      <td className="p-2 text-right font-mono">{r.hrmsNetPay !== null ? `₹${Number(r.hrmsNetPay).toLocaleString('en-IN')}` : '—'}</td>
                      <td className={`p-2 text-right font-mono font-bold ${Math.abs(r.netDiff) > 0.01 ? 'text-rose-600' : 'text-emerald-600'}`}>
                        ₹{Number(r.netDiff).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </MasterModal>
  );
};
