import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Upload,
  FileSpreadsheet,
  Download,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  RefreshCw,
  X,
  FileCheck,
} from 'lucide-react';
import { MasterModal } from '../common/MasterModal';
import { leaveService } from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';

interface BulkLeaveUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const BulkLeaveUploadModal: React.FC<BulkLeaveUploadModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const queryClient = useQueryClient();
  const { showToast } = useHRMS();

  const [mode, setMode] = useState<'set_balance' | 'adjust'>('set_balance');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [scanResult, setScanResult] = useState<any | null>(null);
  const [activeTab, setActiveTab] = useState<'matched' | 'unmatched'>('matched');

  const handleDownloadTemplate = async () => {
    try {
      const blob = await leaveService.downloadTemplate();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'CMK_Leave_Balance_Upload_Template.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast('Template downloaded successfully');
    } catch (err: any) {
      showToast(err?.message || 'Failed to download template');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processFile(file);
  };

  const processFile = async (file: File) => {
    setSelectedFile(file);
    setIsScanning(true);
    setScanResult(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('mode', mode);

      const res = await leaveService.scanBulkUpload(formData);
      if (res.success && res.data) {
        setScanResult(res.data);
        showToast(`Scanned ${res.data.matchedCount} matching records`);
      } else {
        throw new Error(res.message || 'Scanning failed');
      }
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Failed to scan file');
    } finally {
      setIsScanning(false);
    }
  };

  const handleApply = async () => {
    if (!scanResult?.token) return;
    setIsApplying(true);

    try {
      const res = await leaveService.applyBulkUpload(scanResult.token);
      if (res.success) {
        showToast(res.message || 'Leave balances successfully updated!');
        queryClient.invalidateQueries({ queryKey: ['leaveBalances'] });
        queryClient.invalidateQueries({ queryKey: ['leaveRequests'] });
        if (onSuccess) onSuccess();
        handleClose();
      } else {
        throw new Error(res.message || 'Failed to apply upload');
      }
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Application failed');
    } finally {
      setIsApplying(false);
    }
  };

  const handleClose = () => {
    setSelectedFile(null);
    setScanResult(null);
    setIsScanning(false);
    setIsApplying(false);
    onClose();
  };

  return (
    <MasterModal
      isOpen={isOpen}
      onClose={handleClose}
      title="Bulk Leave Balance Upload"
      description="Upload monthly leave reconciliation or bulk adjustments for employees"
      width="lg"
    >
      <div className="space-y-5">
        {/* Step 1: Mode & Template Download */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-slate-50 dark:bg-zinc-800/50 rounded-xl border border-slate-200/80 dark:border-zinc-700/80">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">Upload Mode:</span>
            <div className="inline-flex items-center p-0.5 bg-white dark:bg-zinc-900 rounded-lg border border-slate-200 dark:border-zinc-700 text-xs font-medium">
              <button
                type="button"
                onClick={() => setMode('set_balance')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  mode === 'set_balance'
                    ? 'bg-black text-white dark:bg-white dark:text-black font-semibold shadow-2xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Set Balance (Reconcile)
              </button>
              <button
                type="button"
                onClick={() => setMode('adjust')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  mode === 'adjust'
                    ? 'bg-black text-white dark:bg-white dark:text-black font-semibold shadow-2xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Adjust (+ / - Delta)
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-lg border border-slate-200 dark:border-zinc-700 transition-colors cursor-pointer self-start sm:self-auto"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Download Pre-filled Template</span>
          </button>
        </div>

        {/* Step 2: Dropzone */}
        {!scanResult && (
          <div className="relative border-2 border-dashed border-slate-200 dark:border-zinc-700 hover:border-slate-400 dark:hover:border-zinc-500 rounded-xl p-8 text-center transition-all bg-white dark:bg-zinc-900/50">
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              disabled={isScanning}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
            />
            <div className="flex flex-col items-center justify-center gap-2">
              <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-slate-600 dark:text-zinc-300">
                {isScanning ? (
                  <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
                ) : (
                  <Upload className="w-6 h-6" />
                )}
              </div>
              <div className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                {isScanning ? 'Scanning and reconciling spreadsheet...' : 'Click or drag Excel / CSV file here'}
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-md">
                Supports standard template or client custom format (Full Name - Code, Used Leaves, Balance Leaves).
              </p>
            </div>
          </div>
        )}

        {/* Step 3: Scan Preview & Diff Review */}
        {scanResult && (
          <div className="space-y-4">
            {/* Summary KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 bg-slate-50 dark:bg-zinc-800/60 rounded-xl border border-slate-200/80 dark:border-zinc-700/80">
                <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">Total Rows</span>
                <p className="text-xl font-bold text-slate-900 dark:text-zinc-100 mt-0.5">{scanResult.totalRows}</p>
              </div>
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/20 rounded-xl border border-emerald-200 dark:border-emerald-800/40">
                <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">Matched Staff</span>
                <p className="text-xl font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">{scanResult.matchedCount}</p>
              </div>
              <div className="p-3 bg-amber-50 dark:bg-amber-950/20 rounded-xl border border-amber-200 dark:border-amber-800/40">
                <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">Warnings</span>
                <p className="text-xl font-bold text-amber-700 dark:text-amber-400 mt-0.5">{scanResult.warningCount}</p>
              </div>
              <div className="p-3 bg-rose-50 dark:bg-rose-950/20 rounded-xl border border-rose-200 dark:border-rose-800/40">
                <span className="text-[11px] font-medium text-rose-700 dark:text-rose-400">Unmatched</span>
                <p className="text-xl font-bold text-rose-700 dark:text-rose-400 mt-0.5">{scanResult.unmatchedCount}</p>
              </div>
            </div>

            {/* Sub-tabs: Matched vs Unmatched */}
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 pb-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('matched')}
                  className={`text-xs font-semibold px-2.5 py-1 rounded-md transition-colors ${
                    activeTab === 'matched'
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-black'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Matched Employees ({scanResult.matched.length})
                </button>
                {scanResult.unmatched.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('unmatched')}
                    className={`text-xs font-semibold px-2.5 py-1 rounded-md transition-colors ${
                      activeTab === 'unmatched'
                        ? 'bg-rose-600 text-white'
                        : 'text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30'
                    }`}
                  >
                    Unmatched Records ({scanResult.unmatched.length})
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setScanResult(null)}
                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-zinc-200 underline cursor-pointer"
              >
                Upload different file
              </button>
            </div>

            {/* Matched Diff Table */}
            {activeTab === 'matched' && (
              <div className="max-h-80 overflow-y-auto rounded-lg border border-slate-200 dark:border-zinc-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 font-semibold sticky top-0">
                    <tr>
                      <th className="py-2 px-3">Staff</th>
                      <th className="py-2 px-3">Before Balance</th>
                      <th className="py-2 px-3">New Balance</th>
                      <th className="py-2 px-3">Delta</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800 bg-white dark:bg-zinc-900">
                    {scanResult.matched.map((r: any, idx: number) => {
                      const isNegative = r.afterRemaining < 0;
                      return (
                        <tr key={idx} className={isNegative ? 'bg-amber-50/50 dark:bg-amber-950/10' : ''}>
                          <td className="py-2 px-3">
                            <div className="font-medium text-slate-900 dark:text-zinc-100">{r.employeeName}</div>
                            <div className="text-[10px] text-slate-400">Code: {r.employeeCode} • {r.department}</div>
                          </td>
                          <td className="py-2 px-3 text-slate-600 dark:text-zinc-400">
                            <div>Rem: <strong className="text-slate-800 dark:text-zinc-200">{r.beforeRemaining}</strong></div>
                            <div className="text-[10px] text-slate-400">Used: {r.beforeUsed} | Alloc: {r.beforeAllocated}</div>
                          </td>
                          <td className="py-2 px-3">
                            <div className={isNegative ? 'text-red-600 font-bold' : 'text-slate-900 dark:text-zinc-100 font-semibold'}>
                              Rem: {r.afterRemaining}
                            </div>
                            <div className="text-[10px] text-slate-400">Used: {r.afterUsed} | Alloc: {r.afterAllocated}</div>
                          </td>
                          <td className="py-2 px-3">
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                r.delta > 0
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : r.delta < 0
                                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                                  : 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'
                              }`}
                            >
                              {r.delta > 0 ? `+${r.delta}` : r.delta}
                            </span>
                          </td>
                          <td className="py-2 px-3">
                            {isNegative ? (
                              <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                                <AlertTriangle className="w-3 h-3" />
                                Negative
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 className="w-3 h-3" />
                                Invariant OK
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Unmatched Table */}
            {activeTab === 'unmatched' && (
              <div className="max-h-80 overflow-y-auto rounded-lg border border-slate-200 dark:border-zinc-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 font-semibold sticky top-0">
                    <tr>
                      <th className="py-2 px-3">Row #</th>
                      <th className="py-2 px-3">File Code</th>
                      <th className="py-2 px-3">File Name</th>
                      <th className="py-2 px-3">Values</th>
                      <th className="py-2 px-3">Issue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800 bg-white dark:bg-zinc-900">
                    {scanResult.unmatched.map((u: any, idx: number) => (
                      <tr key={idx}>
                        <td className="py-2 px-3 text-slate-500">{u.rowNumber}</td>
                        <td className="py-2 px-3 font-mono">{u.rawCode || '-'}</td>
                        <td className="py-2 px-3">{u.rawName || '-'}</td>
                        <td className="py-2 px-3 text-slate-500">Used: {u.used ?? '-'} | Bal: {u.balance ?? '-'}</td>
                        <td className="py-2 px-3 text-rose-600 font-medium">{u.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Modal Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={handleClose}
            disabled={isApplying}
            className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
          >
            Cancel
          </button>
          {scanResult && (
            <button
              type="button"
              onClick={handleApply}
              disabled={isApplying || scanResult.matchedCount === 0}
              className="px-4 py-2 text-xs font-semibold bg-black dark:bg-white text-white dark:text-black hover:bg-slate-800 dark:hover:bg-zinc-200 disabled:opacity-50 rounded-lg shadow-2xs transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              {isApplying ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Applying Balances...</span>
                </>
              ) : (
                <>
                  <FileCheck className="w-3.5 h-3.5" />
                  <span>Apply {scanResult.matchedCount} Updates</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </MasterModal>
  );
};
