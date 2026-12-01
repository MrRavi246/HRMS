import React, { useState, useRef } from 'react';
import {
  X,
  UploadCloud,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { dailyWageService } from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';

interface BulkDailyWageUploadModalProps {
  isOpen: boolean;
  periodKey: string;
  monthLabel: string;
  onClose: () => void;
  onSuccess: () => void;
}

export const BulkDailyWageUploadModal: React.FC<BulkDailyWageUploadModalProps> = ({
  isOpen,
  periodKey,
  monthLabel,
  onClose,
  onSuccess,
}) => {
  const { showToast } = useHRMS();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<1 | 2>(1);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<any | null>(null);
  const [reviewTab, setReviewTab] = useState<'matched' | 'missing' | 'issues'>('matched');

  if (!isOpen) return null;

  const handleClose = () => {
    setStep(1);
    setSelectedFile(null);
    setScanResult(null);
    setErrorMessage(null);
    onClose();
  };

  const handleDownloadTemplate = async () => {
    try {
      await dailyWageService.downloadBulkTemplate(periodKey);
      showToast(`Downloaded blank daily wage template for ${monthLabel}`);
    } catch (err: any) {
      setErrorMessage(err?.response?.data?.message || err?.message || 'Failed to download template');
    }
  };

  const handleScan = async () => {
    if (!selectedFile) {
      setErrorMessage('Select an .xlsx or .csv file first.');
      return;
    }
    setIsScanning(true);
    setErrorMessage(null);
    try {
      const res = await dailyWageService.scanBulkUpload(selectedFile, periodKey);
      if (res?.success && res.data) {
        setScanResult(res.data);
        setStep(2);
        setReviewTab(res.data.summary?.errorCount > 0 ? 'issues' : 'matched');
      } else {
        setErrorMessage(res?.message || 'Failed to scan wage file');
      }
    } catch (err: any) {
      setErrorMessage(err?.response?.data?.message || err?.message || 'Scan failed');
    } finally {
      setIsScanning(false);
    }
  };

  const handleApply = async () => {
    if (!scanResult?.token) return;
    setIsApplying(true);
    setErrorMessage(null);
    try {
      const res = await dailyWageService.applyBulkUpload(scanResult.token);
      if (res?.success) {
        showToast(
          `Applied daily wages for ${res.data?.appliedCount || 0} worker(s) in ${monthLabel}`
        );
        onSuccess();
        handleClose();
      } else {
        setErrorMessage(res?.message || 'Failed to apply wages');
      }
    } catch (err: any) {
      setErrorMessage(err?.response?.data?.message || err?.message || 'Apply failed');
    } finally {
      setIsApplying(false);
    }
  };

  const summary = scanResult?.summary || {};
  const canApply = (summary.matchedCount || 0) > 0 && (summary.errorCount || 0) === 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Bulk Daily Wage Upload — {monthLabel}
              </h3>
              <p className="text-[11px] text-slate-500">
                Download blank worker template, fill daily rates, scan &amp; review before applying
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMessage && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/40 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          {step === 1 ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    1. Download Blank Template (.xlsx)
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Pre-filled with active daily-wage workers ({monthLabel}). Daily Wage column is intentionally blank.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-800 dark:text-white font-semibold hover:bg-slate-50 flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-teal-600" />
                  <span>Download Template</span>
                </button>
              </div>

              <div
                onClick={() => fileInputRef.current?.click()}
                className="p-8 rounded-2xl border-2 border-dashed border-slate-300 dark:border-zinc-700 bg-slate-50/50 dark:bg-zinc-900/40 hover:border-teal-500 transition-colors text-center cursor-pointer space-y-2"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setSelectedFile(f);
                      setErrorMessage(null);
                    }
                  }}
                />
                <UploadCloud className="w-8 h-8 mx-auto text-teal-600" />
                <p className="font-bold text-slate-800 dark:text-white">
                  {selectedFile ? selectedFile.name : 'Click to select completed Daily Wages Excel / CSV file'}
                </p>
                <p className="text-[11px] text-slate-500">
                  Columns expected: Employee Code, Name (reference only), Daily Wage (₹1 – ₹1,00,000)
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40">
                  <span className="text-[10px] font-bold uppercase text-emerald-700">Matched</span>
                  <p className="text-lg font-mono font-bold text-emerald-800 dark:text-emerald-300">{summary.matchedCount || 0}</p>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40">
                  <span className="text-[10px] font-bold uppercase text-amber-700">Missing Workers</span>
                  <p className="text-lg font-mono font-bold text-amber-800 dark:text-amber-300">{summary.missingWorkersCount || 0}</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700">
                  <span className="text-[10px] font-bold uppercase text-slate-600">Non-Workers</span>
                  <p className="text-lg font-mono font-bold text-slate-800 dark:text-white">{summary.notWorkerCount || 0}</p>
                </div>
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/40">
                  <span className="text-[10px] font-bold uppercase text-rose-700">Not Found</span>
                  <p className="text-lg font-mono font-bold text-rose-800 dark:text-rose-300">{summary.notFoundCount || 0}</p>
                </div>
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/40">
                  <span className="text-[10px] font-bold uppercase text-red-700">Blocking Errors</span>
                  <p className="text-lg font-mono font-bold text-red-800 dark:text-red-300">{summary.errorCount || 0}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 border-b border-slate-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setReviewTab('matched')}
                  className={`pb-2 px-3 font-bold cursor-pointer ${reviewTab === 'matched' ? 'text-emerald-600 border-b-2 border-emerald-600' : 'text-slate-500'}`}
                >
                  Matched ({scanResult?.matched?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setReviewTab('missing')}
                  className={`pb-2 px-3 font-bold cursor-pointer ${reviewTab === 'missing' ? 'text-amber-600 border-b-2 border-amber-600' : 'text-slate-500'}`}
                >
                  Missing From File ({scanResult?.missingWorkers?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setReviewTab('issues')}
                  className={`pb-2 px-3 font-bold cursor-pointer ${reviewTab === 'issues' ? 'text-rose-600 border-b-2 border-rose-600' : 'text-slate-500'}`}
                >
                  Errors &amp; Warnings ({scanResult?.issues?.length || 0})
                </button>
              </div>

              {reviewTab === 'matched' && (
                <div className="max-h-72 overflow-y-auto border border-slate-200 dark:border-zinc-800 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-zinc-800 text-[10px] uppercase font-bold text-slate-500 sticky top-0">
                      <tr>
                        <th className="py-2 px-3">Code</th>
                        <th className="py-2 px-3">Worker Name</th>
                        <th className="py-2 px-3">Previous Rate</th>
                        <th className="py-2 px-3">New Daily Wage</th>
                        <th className="py-2 px-3">Change</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                      {(scanResult?.matched || []).map((m: any) => (
                        <tr key={m.employeeId}>
                          <td className="py-2 px-3 font-mono font-bold">
                            {m.code}
                            {m.matchedViaLeadingZero && (
                              <span className="ml-1 text-[9px] text-amber-600">(0-trim)</span>
                            )}
                          </td>
                          <td className="py-2 px-3">{m.name}</td>
                          <td className="py-2 px-3 font-mono text-slate-500">
                            {m.previousRate !== null ? `₹${m.previousRate}` : 'Missing'}
                          </td>
                          <td className="py-2 px-3 font-mono font-bold text-emerald-700 dark:text-emerald-400">
                            ₹{m.newRate}
                          </td>
                          <td className="py-2 px-3 font-mono">
                            {m.delta === null
                              ? 'New'
                              : m.delta === 0
                              ? 'Unchanged'
                              : `${m.delta > 0 ? '+' : ''}₹${m.delta}`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {reviewTab === 'missing' && (
                <div className="max-h-72 overflow-y-auto border border-slate-200 dark:border-zinc-800 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-zinc-800 text-[10px] uppercase font-bold text-slate-500 sticky top-0">
                      <tr>
                        <th className="py-2 px-3">Code</th>
                        <th className="py-2 px-3">Name</th>
                        <th className="py-2 px-3">Department</th>
                        <th className="py-2 px-3">Current Rate</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                      {(scanResult?.missingWorkers || []).map((w: any) => (
                        <tr key={w.employeeId}>
                          <td className="py-2 px-3 font-mono font-bold">{w.code}</td>
                          <td className="py-2 px-3">{w.name}</td>
                          <td className="py-2 px-3 text-slate-500">{w.department}</td>
                          <td className="py-2 px-3 font-mono">
                            {w.currentRate !== null ? `₹${w.currentRate}` : 'Wage Missing'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {reviewTab === 'issues' && (
                <div className="max-h-72 overflow-y-auto space-y-1.5">
                  {(scanResult?.issues || []).length === 0 ? (
                    <p className="text-emerald-600 font-semibold p-4">No issues detected.</p>
                  ) : (
                    (scanResult?.issues || []).map((iss: any, idx: number) => (
                      <div
                        key={idx}
                        className={`p-2.5 rounded-lg border text-xs flex items-start gap-2 ${
                          iss.type === 'error'
                            ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 text-rose-800 dark:text-rose-200'
                            : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 text-amber-800 dark:text-amber-200'
                        }`}
                      >
                        {iss.type === 'error' ? (
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        )}
                        <span>
                          Row {iss.rowNumber} {iss.code ? `(#${iss.code})` : ''}: {iss.message}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 dark:border-zinc-800 flex items-center justify-between text-xs bg-slate-50/70 dark:bg-zinc-900">
          {step === 2 ? (
            <button
              type="button"
              onClick={() => setStep(1)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-zinc-700 font-semibold cursor-pointer"
            >
              Back / Upload Another File
            </button>
          ) : (
            <span className="text-slate-500">Staging token valid for 30 minutes after scan</span>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-zinc-700 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            {step === 1 ? (
              <button
                type="button"
                onClick={handleScan}
                disabled={isScanning || !selectedFile}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {isScanning && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>{isScanning ? 'Scanning...' : 'Scan & Preview'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleApply}
                disabled={isApplying || !canApply}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                title={!canApply ? 'Resolve blocking file errors before applying' : 'Apply daily wages for matched workers'}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{isApplying ? 'Applying...' : `Apply ${summary.matchedCount || 0} Wage(s)`}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
