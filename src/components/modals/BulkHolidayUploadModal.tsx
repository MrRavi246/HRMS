import React, { useState, useRef, useEffect } from 'react';
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  HelpCircle,
  Download,
  ArrowRight,
  RefreshCw,
  X,
  Calendar,
  Building2,
  MapPin,
  Clock,
  ArrowLeft,
  Layers,
  Sparkles,
  AlertCircle,
  Filter,
} from 'lucide-react';
import { holidayService } from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';

export interface BulkHolidayUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  branches?: { id: string; name: string }[];
}

export const BulkHolidayUploadModal: React.FC<BulkHolidayUploadModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  branches = [],
}) => {
  const { showToast } = useHRMS();

  // Step state: 1 = upload, 2 = review scan result & changes diff
  const [step, setStep] = useState<1 | 2>(1);

  // Form states
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [fallbackBranchId, setFallbackBranchId] = useState<string>('all');
  const [isDragging, setIsDragging] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);

  // Scan result state
  const [scanResult, setScanResult] = useState<any | null>(null);
  const [selectedBranchFilter, setSelectedBranchFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'new' | 'modified' | 'unchanged'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Keyboard shortcut: Escape to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isScanning && !isApplying) {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isScanning, isApplying]);

  if (!isOpen) return null;

  const handleClose = () => {
    setSelectedFile(null);
    setScanResult(null);
    setStep(1);
    setErrorMessage(null);
    setSelectedBranchFilter('all');
    setStatusFilter('all');
    onClose();
  };

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const validateAndSetFile = (file: File) => {
    const validExtensions = ['.xlsx', '.xls', '.csv'];
    const fileName = file.name.toLowerCase();
    const isValid = validExtensions.some((ext) => fileName.endsWith(ext));

    if (!isValid) {
      showToast('Please select a valid Excel (.xlsx, .xls) or CSV (.csv) file.');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      showToast('File size exceeds the 10 MB limit.');
      return;
    }

    setSelectedFile(file);
    setErrorMessage(null);
  };

  const handleDownloadTemplate = async () => {
    try {
      setIsDownloadingTemplate(true);
      const blob = await holidayService.downloadTemplate();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'CMK_Branch_Holiday_Calendar_Template.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast('Branch Holiday multi-sheet Excel template downloaded successfully.');
    } catch (err: any) {
      showToast('Failed to download template: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsDownloadingTemplate(false);
    }
  };

  const handleUploadAndScan = async () => {
    if (!selectedFile) return;

    try {
      setIsScanning(true);
      setErrorMessage(null);
      const response = await holidayService.scanBulk(
        selectedFile,
        fallbackBranchId !== 'all' ? fallbackBranchId : undefined
      );
      if (response.success && response.data) {
        setScanResult(response.data);
        setStep(2);
        setSelectedBranchFilter('all');
        setStatusFilter('all');
      } else {
        setErrorMessage(response.message || 'Failed to scan holiday file.');
      }
    } catch (err: any) {
      const message = err.response?.data?.message || err.message || 'Failed to scan holiday file';
      setErrorMessage(message);
    } finally {
      setIsScanning(false);
    }
  };

  const handleConfirmAndApply = async () => {
    if (!scanResult?.token) return;

    try {
      setIsApplying(true);
      setErrorMessage(null);

      const response = await holidayService.applyBulk(scanResult.token, mode);
      if (response.success) {
        showToast(response.message || 'Successfully applied branch holidays!');
        if (onSuccess) onSuccess();
        handleClose();
      } else {
        setErrorMessage(response.message || 'Failed to apply holidays');
      }
    } catch (err: any) {
      const message = err.response?.data?.message || err.message || 'Failed to apply holiday updates';
      setErrorMessage(message);
    } finally {
      setIsApplying(false);
    }
  };

  const summary = scanResult?.summary || {
    totalHolidaysInFile: 0,
    newCount: 0,
    modifiedCount: 0,
    unchangedCount: 0,
    branchesCount: 0,
    sheetsDetected: [],
  };

  const branchSummaries = scanResult?.branchSummaries || [];

  const filteredHolidays = (scanResult?.holidays || []).filter((h: any) => {
    if (selectedBranchFilter !== 'all') {
      const matchesBranchId = h.branchId === selectedBranchFilter;
      const matchesBranchName = h.sheetName.toLowerCase().includes(selectedBranchFilter.toLowerCase());
      if (!matchesBranchId && !matchesBranchName) return false;
    }

    if (statusFilter !== 'all' && h.status !== statusFilter) return false;

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      h.name.toLowerCase().includes(q) ||
      h.date.includes(q) ||
      h.dayOfWeek.toLowerCase().includes(q) ||
      h.branchName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-5xl max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-[#15171C] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bulk-holiday-modal-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400 flex items-center justify-center font-bold">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="bulk-holiday-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                  Multi-Campus Holiday Calendar Bulk Upload
                </h2>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 font-bold uppercase tracking-wider">
                  Enterprise
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 font-medium">
                  {step === 1 ? 'Step 1: Upload File' : 'Step 2: Preview & Reconcile'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {step === 1
                  ? 'Upload Multi-Sheet Excel (e.g. Rajkot, Pune, Indore, Banglore, Faridabad, Jaipur) or CSV file.'
                  : `Parsed ${summary.totalHolidaysInFile} holidays across ${summary.branchesCount} campuses. Review changes before saving.`}
              </p>
            </div>
          </div>

          <button
            onClick={handleClose}
            disabled={isScanning || isApplying}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
            title="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {errorMessage && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div className="flex-1 text-xs text-rose-700 dark:text-rose-300">
                <p className="font-semibold text-sm">Upload Error</p>
                <p className="mt-0.5">{errorMessage}</p>
              </div>
            </div>
          )}

          {step === 1 ? (
            /* STEP 1: UPLOAD & CONFIGURATION */
            <div className="space-y-6">
              {/* Instructions Banner */}
              <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-200/70 dark:border-indigo-900/40 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-indigo-900 dark:text-indigo-200 uppercase tracking-wider">
                      Multi-Campus Holiday Format
                    </h4>
                    <p className="text-xs text-indigo-800 dark:text-indigo-300/90 mt-1 max-w-2xl leading-relaxed">
                      Accepts workbooks matching <strong>holidays data (1).xlsx</strong> with separate sheets for each campus (e.g. <strong>Rajkot, Pune, Indore, Banglore, FARIDABAD, jaipur</strong>) and columns <strong>Sr., Month, Name of Holiday, Date, Day, No. of Days, Remarks</strong>.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  disabled={isDownloadingTemplate}
                  className="px-3 py-2 rounded-xl border border-indigo-300 dark:border-indigo-800 bg-white dark:bg-slate-900 text-indigo-900 dark:text-indigo-200 text-xs font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-950/50 transition-colors flex items-center gap-1.5 shrink-0 shadow-2xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isDownloadingTemplate ? 'Generating...' : 'Download Template (.xlsx)'}</span>
                </button>
              </div>

              {/* Mode & Branch Settings */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Sync Mode:
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setMode('merge')}
                      className={`p-2.5 rounded-xl border text-xs font-medium text-left transition-colors ${
                        mode === 'merge'
                          ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30 text-indigo-900 dark:text-indigo-200 font-bold'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Merge & Update</span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1">
                        Add new dates and update changed names (keeps existing)
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMode('replace')}
                      className={`p-2.5 rounded-xl border text-xs font-medium text-left transition-colors ${
                        mode === 'replace'
                          ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30 text-indigo-900 dark:text-indigo-200 font-bold'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-bold">
                        <RefreshCw className="w-3.5 h-3.5 text-amber-600" />
                        <span>Replace Branch Calendar</span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1">
                        Overwrites existing branch calendar with this file
                      </p>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Fallback Campus (for single-sheet files):
                  </label>
                  <select
                    value={fallbackBranchId}
                    onChange={(e) => setFallbackBranchId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-900 dark:text-white outline-none cursor-pointer"
                  >
                    <option value="all">Auto-detect from sheet names (Rajkot, Pune, Indore, etc.)</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        Assign to: {b.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-slate-400">
                    Multi-sheet files automatically map sheets to campuses.
                  </p>
                </div>
              </div>

              {/* Drop Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleFileDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center cursor-pointer transition-all ${
                  isDragging
                    ? 'border-indigo-500 bg-indigo-500/5 scale-[0.99]'
                    : selectedFile
                    ? 'border-emerald-500/80 bg-emerald-500/5'
                    : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 bg-slate-50/50 dark:bg-slate-900/20'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileSelect}
                  className="hidden"
                />

                <div className="flex flex-col items-center justify-center gap-3">
                  <div
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-transform ${
                      selectedFile
                        ? 'bg-emerald-600/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400'
                        : 'bg-indigo-600/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400'
                    }`}
                  >
                    {selectedFile ? <FileSpreadsheet className="w-7 h-7" /> : <Upload className="w-7 h-7" />}
                  </div>

                  {selectedFile ? (
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white flex items-center justify-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>{selectedFile.name}</span>
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {(selectedFile.size / 1024).toFixed(1)} KB • Ready to parse multi-campus sheets
                      </p>
                    </div>
                  ) : (
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        Click or drag & drop your Holiday Excel workbook here
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Supports <strong>.xlsx</strong>, <strong>.xls</strong>, or <strong>.csv</strong> up to 10 MB
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Upload CTA */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleUploadAndScan}
                  disabled={!selectedFile || isScanning}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold shadow-lg shadow-indigo-600/20 transition-all flex items-center gap-2"
                >
                  {isScanning ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Scanning Multi-Campus Sheets...</span>
                    </>
                  ) : (
                    <>
                      <span>Scan & Preview Calendar Diff</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            /* STEP 2: REVIEW SCAN RESULT & CHANGES DIFF */
            <div className="space-y-6">
              {/* Summary Metric Badges */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Holidays in File</p>
                  <p className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">{summary.totalHolidaysInFile}</p>
                  <span className="text-[10px] text-slate-500">Across all sheets</span>
                </div>

                <div className="p-3.5 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/60 dark:border-indigo-900/40">
                  <p className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">Campuses</p>
                  <p className="text-xl font-bold text-indigo-900 dark:text-indigo-200 mt-0.5">{summary.branchesCount}</p>
                  <span className="text-[10px] text-indigo-600/80">Branches mapped</span>
                </div>

                <div className="p-3.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40">
                  <p className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">New Dates</p>
                  <p className="text-xl font-bold text-emerald-900 dark:text-emerald-200 mt-0.5">+{summary.newCount}</p>
                  <span className="text-[10px] text-emerald-600/80">To be inserted</span>
                </div>

                <div className="p-3.5 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40">
                  <p className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider">Modified</p>
                  <p className="text-xl font-bold text-amber-900 dark:text-amber-200 mt-0.5">{summary.modifiedCount}</p>
                  <span className="text-[10px] text-amber-600/80">Name/details update</span>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800">
                  <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Unchanged</p>
                  <p className="text-xl font-bold text-slate-800 dark:text-slate-200 mt-0.5">{summary.unchangedCount}</p>
                  <span className="text-[10px] text-slate-400">Already in DB</span>
                </div>
              </div>

              {/* Campus Selector Pills */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Filter by Campus Sheet:
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Showing {filteredHolidays.length} holidays
                  </span>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setSelectedBranchFilter('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                      selectedBranchFilter === 'all'
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    All Campuses ({summary.totalHolidaysInFile})
                  </button>

                  {branchSummaries.map((bs: any) => (
                    <button
                      key={bs.sheetName}
                      type="button"
                      onClick={() => setSelectedBranchFilter(bs.sheetName)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                        selectedBranchFilter === bs.sheetName
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      <span>{bs.sheetName}</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/10 dark:bg-white/20">
                        {bs.totalHolidays}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Status and Search Filter Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <label className="text-xs text-slate-500 font-medium">Status Filter:</label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as any)}
                    className="px-2.5 py-1 rounded-lg text-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white outline-none cursor-pointer"
                  >
                    <option value="all">All ({summary.totalHolidaysInFile})</option>
                    <option value="new">New Dates (+{summary.newCount})</option>
                    <option value="modified">Modified ({summary.modifiedCount})</option>
                    <option value="unchanged">Unchanged ({summary.unchangedCount})</option>
                  </select>
                </div>

                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search holiday name, date, day..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full sm:w-64 px-3 py-1.5 rounded-xl text-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white outline-none"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              {/* Holiday Diff Table */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="overflow-x-auto max-h-96">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 z-10 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      <tr>
                        <th className="py-2.5 px-3">Campus / Sheet</th>
                        <th className="py-2.5 px-3 font-mono">Date</th>
                        <th className="py-2.5 px-3">Day</th>
                        <th className="py-2.5 px-3">Holiday Name & Change Details</th>
                        <th className="py-2.5 px-3">Days</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredHolidays.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400">
                            No holidays match your current filter.
                          </td>
                        </tr>
                      ) : (
                        filteredHolidays.map((h: any, idx: number) => (
                          <tr key={idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-900/40 transition-colors">
                            <td className="py-2.5 px-3">
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {h.branchName}
                              </span>
                              <span className="text-[10px] text-slate-400 block font-mono">
                                Sheet: {h.sheetName}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                              {h.date}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 font-medium">
                              {h.dayOfWeek}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-slate-900 dark:text-white">
                                {h.name}
                              </div>
                              {h.status === 'modified' && h.existingHoliday && (
                                <div className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5 flex items-center gap-1 font-medium">
                                  <span className="line-through text-slate-400">{h.existingHoliday.name}</span>
                                  <span>→</span>
                                  <span>{h.name}</span>
                                </div>
                              )}
                              {h.remarks && (
                                <div className="text-[10px] text-slate-400 italic mt-0.5">
                                  {h.remarks}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400">
                              {h.daysCount || 1} day
                            </td>
                            <td className="py-2.5 px-3">
                              {h.status === 'new' && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                  + New Holiday
                                </span>
                              )}
                              {h.status === 'modified' && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                                  Modified Name
                                </span>
                              )}
                              {h.status === 'unchanged' && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                  Unchanged
                                </span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Actions Footer */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  disabled={isApplying}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Upload Another File</span>
                </button>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={isApplying}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    onClick={handleConfirmAndApply}
                    disabled={isApplying || summary.totalHolidaysInFile === 0}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold shadow-lg shadow-emerald-600/20 transition-all flex items-center gap-2"
                  >
                    {isApplying ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Applying Holidays to Database...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          Confirm & Apply {summary.totalHolidaysInFile} Holidays ({summary.branchesCount} Branches)
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
