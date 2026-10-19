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
  ChevronDown,
  ChevronUp,
  Users,
  UserCheck,
  UserMinus,
  Sparkles,
  AlertCircle,
  Clock,
  ArrowLeft,
  Calendar,
  Layers,
  TrendingUp,
  Percent,
  PlusCircle,
  RotateCcw,
  FileCheck,
} from 'lucide-react';
import { bonusUploadService } from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';

export interface BulkBonusUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  initialYear?: number;
}

export const BulkBonusUploadModal: React.FC<BulkBonusUploadModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialYear = 2026,
}) => {
  const { showToast } = useHRMS();

  // Step 1: Upload & Config, Step 2: Review Scan & Changes Diff
  const [step, setStep] = useState<1 | 2>(1);

  // Form states
  const [year, setYear] = useState<number>(initialYear);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [mode, setMode] = useState<'add' | 'replace'>('replace');
  const [isDragging, setIsDragging] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);

  // Scan result state
  const [scanResult, setScanResult] = useState<any | null>(null);
  const [activeTab, setActiveTab] = useState<'matched' | 'missing' | 'notInSystem' | 'issues'>('matched');
  const [statusFilter, setStatusFilter] = useState<'all' | 'new' | 'modified' | 'unchanged'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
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
    setMode('replace');
    setErrorMessage(null);
    setExpandedRows({});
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
      const blob = await bonusUploadService.downloadTemplate(year);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `CMK_Bonus_${year}_Template.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast('Bonus Excel template downloaded successfully.');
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
      const response = await bonusUploadService.scan(selectedFile, year);
      if (response.success && response.data) {
        setScanResult(response.data);
        setStep(2);
        setActiveTab('matched');
      } else {
        setErrorMessage(response.message || 'Failed to scan the file.');
      }
    } catch (err: any) {
      const message = err.response?.data?.message || err.message || 'Failed to scan bonus spreadsheet';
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

      const response = await bonusUploadService.apply(scanResult.token, mode);
      if (response.success) {
        showToast(
          response.message ||
            (mode === 'replace'
              ? `Successfully replaced bonus data! Only the ${summary.matchedCount} employees in the file are now counted.`
              : `Successfully applied bonus updates for ${summary.matchedCount} employees!`)
        );
        if (onSuccess) onSuccess();
        handleClose();
      } else {
        setErrorMessage(response.message || 'Failed to apply bonus updates');
      }
    } catch (err: any) {
      const message = err.response?.data?.message || err.message || 'Failed to apply bonus allocations';
      setErrorMessage(message);
    } finally {
      setIsApplying(false);
    }
  };

  const toggleRowExpansion = (empId: string) => {
    setExpandedRows((prev) => ({ ...prev, [empId]: !prev[empId] }));
  };

  const summary = scanResult?.summary || {
    rowsInFile: 0,
    matchedCount: 0,
    newCount: 0,
    modifiedCount: 0,
    unchangedCount: 0,
    missingCount: 0,
    notInSystemCount: 0,
    totalFileBonus: 0,
    totalExistingBonus: 0,
    bonusDifference: 0,
    monthColumns: [],
  };

  const filteredMatched = (scanResult?.matched || []).filter((m: any) => {
    if (statusFilter !== 'all' && m.status !== statusFilter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      m.matchedEmployeeName.toLowerCase().includes(q) ||
      m.fileEmployeeName.toLowerCase().includes(q) ||
      m.matchedEmployeeCode.toLowerCase().includes(q) ||
      m.department.toLowerCase().includes(q) ||
      m.branch.toLowerCase().includes(q)
    );
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-5xl max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-[#15171C] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bulk-bonus-modal-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400 flex items-center justify-center font-bold">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="bulk-bonus-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                  Diwali Bonus Bulk Upload & Changes Diff
                </h2>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-bold uppercase tracking-wider">
                  Cycle {year}
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 font-medium">
                  {step === 1 ? 'Step 1: Upload Spreadsheet' : 'Step 2: Review Changes & Apply'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {step === 1
                  ? 'Upload Excel formatted with Nov-Oct monthly bonus columns (matching 26 BONUS format).'
                  : `Parsed ${summary.rowsInFile} rows against active workforce. Review old vs new allocations before committing.`}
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
              <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/40 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wider">
                      Standard Bonus Upload Format
                    </h4>
                    <p className="text-xs text-amber-800 dark:text-amber-300/90 mt-1 max-w-2xl leading-relaxed">
                      Accepts spreadsheets matching the <strong>26 BONUS.xlsx</strong> layout: Row 1 Company Title, Row 2 Subtitle, Row 3 Headers (<strong>SR. NO., NAME, 12 Month Columns [Nov to Oct], TOTAL</strong>). Matches employee names against active workforce records and provides live difference tracking.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  disabled={isDownloadingTemplate}
                  className="px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 text-amber-900 dark:text-amber-200 text-xs font-semibold hover:bg-amber-100 dark:hover:bg-amber-950/50 transition-colors flex items-center gap-1.5 shrink-0 shadow-2xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isDownloadingTemplate ? 'Generating...' : 'Download Template (.xlsx)'}</span>
                </button>
              </div>

              {/* Upload Mode Selector: Replace Data vs Add Data */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Upload Strategy: Choose how to handle bonus data
                  </label>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Selected mode: <strong className={mode === 'replace' ? 'text-amber-600' : 'text-blue-600'}>{mode === 'replace' ? 'Replace Data (Strict)' : 'Add Data (Merge)'}</strong>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Option 1: Replace Data */}
                  <label
                    onClick={() => setMode('replace')}
                    className={`relative flex flex-col p-4 rounded-xl border cursor-pointer transition-all ${
                      mode === 'replace'
                        ? 'border-amber-500 bg-amber-50/60 dark:bg-amber-950/30 dark:border-amber-500 shadow-xs ring-2 ring-amber-500/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/40'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2 font-bold text-xs text-slate-900 dark:text-white">
                        <RotateCcw className="w-4 h-4 text-amber-600" />
                        <span>Replace Data</span>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 uppercase tracking-wide">
                        Strict File Roster
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Only count bonus for employees in the uploaded file.
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      All other active employees not present in this spreadsheet will have their bonus reset to ₹0 and will be excluded from the Diwali bonus register.
                    </p>
                    {mode === 'replace' && (
                      <div className="mt-2.5 pt-2 border-t border-amber-200 dark:border-amber-900/60 flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Only employees from this file will have active bonus</span>
                      </div>
                    )}
                  </label>

                  {/* Option 2: Add Data */}
                  <label
                    onClick={() => setMode('add')}
                    className={`relative flex flex-col p-4 rounded-xl border cursor-pointer transition-all ${
                      mode === 'add'
                        ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30 dark:border-blue-500 shadow-xs ring-2 ring-blue-600/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/40'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2 font-bold text-xs text-slate-900 dark:text-white">
                        <PlusCircle className="w-4 h-4 text-blue-600" />
                        <span>Add Data</span>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-200 uppercase tracking-wide">
                        Merge & Retain Others
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Add or update bonus for employees in this file.
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      Preserves existing bonus for all other employees not mentioned in this file without clearing or resetting them.
                    </p>
                    {mode === 'add' && (
                      <div className="mt-2.5 pt-2 border-t border-blue-200 dark:border-blue-900/60 flex items-center gap-1.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Other employees' existing bonus records will remain intact</span>
                      </div>
                    )}
                  </label>
                </div>
              </div>

              {/* Year Selector */}
              <div className="flex items-center gap-4">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Bonus Year:</label>
                <select
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-900 dark:text-white outline-none cursor-pointer"
                >
                  <option value={2026}>2026 (Diwali Festival Payout Nov 2026)</option>
                  <option value={2025}>2025 (Historical)</option>
                  <option value={2027}>2027 (Next Financial Cycle)</option>
                </select>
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
                    ? 'border-amber-500 bg-amber-500/5 scale-[0.99]'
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
                        : 'bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400'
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
                        {(selectedFile.size / 1024).toFixed(1)} KB • Ready to scan and reconcile
                      </p>
                    </div>
                  ) : (
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        Click or drag & drop your Bonus Excel sheet here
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
                  className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-bold shadow-lg shadow-amber-600/20 transition-all flex items-center gap-2"
                >
                  {isScanning ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Scanning & Reconciling...</span>
                    </>
                  ) : (
                    <>
                      <span>Scan & Preview Changes</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            /* STEP 2: REVIEW SCAN RESULT & CHANGES DIFF */
            <div className="space-y-6">
              {/* Mode Strategy Notice & Quick Toggle Banner */}
              <div
                className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-all ${
                  mode === 'replace'
                    ? 'bg-amber-50/80 dark:bg-amber-950/25 border-amber-300 dark:border-amber-800/60'
                    : 'bg-blue-50/80 dark:bg-blue-950/25 border-blue-300 dark:border-blue-800/60'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`p-2 rounded-xl mt-0.5 shrink-0 ${
                      mode === 'replace'
                        ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300'
                        : 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300'
                    }`}
                  >
                    {mode === 'replace' ? <RotateCcw className="w-5 h-5" /> : <PlusCircle className="w-5 h-5" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-xs font-bold uppercase tracking-wider ${
                          mode === 'replace' ? 'text-amber-900 dark:text-amber-200' : 'text-blue-900 dark:text-blue-200'
                        }`}
                      >
                        {mode === 'replace' ? 'Replace Data Mode Selected' : 'Add Data Mode Selected'}
                      </span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                          mode === 'replace'
                            ? 'bg-amber-200/90 dark:bg-amber-900 text-amber-900 dark:text-amber-100'
                            : 'bg-blue-200/90 dark:bg-blue-900 text-blue-900 dark:text-blue-100'
                        }`}
                      >
                        {mode === 'replace' ? 'Strict File Roster Only' : 'Merge Mode'}
                      </span>
                    </div>
                    <p
                      className={`text-xs mt-1 leading-relaxed ${
                        mode === 'replace' ? 'text-amber-800 dark:text-amber-300' : 'text-blue-800 dark:text-blue-300'
                      }`}
                    >
                      {mode === 'replace' ? (
                        <>
                          <strong>Strict Mode Active:</strong> Only the <strong>{summary.matchedCount} employees</strong> in this uploaded spreadsheet will have bonus counted for {year}. The <strong>{summary.missingCount} active employees</strong> not in this spreadsheet will have bonus reset to ₹0.
                        </>
                      ) : (
                        <>
                          <strong>Merge Mode Active:</strong> Bonus for <strong>{summary.matchedCount} employees</strong> will be added/updated. The <strong>{summary.missingCount} active employees</strong> not in this spreadsheet will keep their existing bonus allocations.
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {/* Mode Switcher Buttons */}
                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shrink-0 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setMode('replace')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                      mode === 'replace'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Replace Data</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('add')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                      mode === 'add'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Add Data</span>
                  </button>
                </div>
              </div>

              {/* Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">File Rows</p>
                  <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">{summary.rowsInFile}</p>
                  <span className="text-[10px] text-slate-500">Total in sheet</span>
                </div>

                <div className="p-3.5 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-900/40">
                  <p className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider">Matched</p>
                  <p className="text-lg font-bold text-blue-900 dark:text-blue-200 mt-0.5">{summary.matchedCount}</p>
                  <span className="text-[10px] text-blue-600/80">Employees found</span>
                </div>

                <div className="p-3.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40">
                  <p className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">New Allocations</p>
                  <p className="text-lg font-bold text-emerald-900 dark:text-emerald-200 mt-0.5">+{summary.newCount}</p>
                  <span className="text-[10px] text-emerald-600/80">First-time bonus</span>
                </div>

                <div className="p-3.5 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40">
                  <p className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider">Modified</p>
                  <p className="text-lg font-bold text-amber-900 dark:text-amber-200 mt-0.5">{summary.modifiedCount}</p>
                  <span className="text-[10px] text-amber-600/80">Bonus adjusted</span>
                </div>

                <div className={`p-3.5 rounded-xl border ${
                  mode === 'replace'
                    ? 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200/60 dark:border-rose-900/40'
                    : 'bg-slate-50/70 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800'
                }`}>
                  <p className={`text-[10px] font-semibold uppercase tracking-wider ${
                    mode === 'replace' ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500'
                  }`}>
                    {mode === 'replace' ? 'Cleared (Set to ₹0)' : 'Missing from File'}
                  </p>
                  <p className={`text-lg font-bold mt-0.5 ${
                    mode === 'replace' ? 'text-rose-900 dark:text-rose-200' : 'text-slate-800 dark:text-slate-200'
                  }`}>
                    {summary.missingCount}
                  </p>
                  <span className={`text-[10px] ${mode === 'replace' ? 'text-rose-600/80 font-medium' : 'text-slate-400'}`}>
                    {mode === 'replace' ? 'Reset in Replace Mode' : 'Not in sheet'}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200/60 dark:border-purple-900/40">
                  <p className="text-[10px] font-semibold text-purple-600 dark:text-purple-400 uppercase tracking-wider">Total Fund</p>
                  <p className="text-base font-bold text-purple-900 dark:text-purple-200 mt-0.5 font-mono">
                    ₹{summary.totalFileBonus.toLocaleString('en-IN')}
                  </p>
                  <span className={`text-[10px] font-semibold ${summary.bonusDifference >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {summary.bonusDifference >= 0 ? `+₹${summary.bonusDifference.toLocaleString('en-IN')}` : `-₹${Math.abs(summary.bonusDifference).toLocaleString('en-IN')}`}
                  </span>
                </div>
              </div>

              {/* Tabs and Filters */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2 overflow-x-auto">
                  <button
                    onClick={() => setActiveTab('matched')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 ${
                      activeTab === 'matched'
                        ? 'bg-amber-600 text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Matched & Changes ({summary.matchedCount})</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('missing')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 ${
                      activeTab === 'missing'
                        ? 'bg-amber-600 text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <UserMinus className="w-3.5 h-3.5" />
                    <span>
                      {mode === 'replace' ? `Reset to ₹0 (${summary.missingCount})` : `Missing from File (${summary.missingCount})`}
                    </span>
                  </button>

                  {summary.notInSystemCount > 0 && (
                    <button
                      onClick={() => setActiveTab('notInSystem')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 ${
                        activeTab === 'notInSystem'
                          ? 'bg-amber-600 text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                      <span>Not in System ({summary.notInSystemCount})</span>
                    </button>
                  )}
                </div>

                {activeTab === 'matched' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="text"
                      placeholder="Search matched..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="px-2.5 py-1 rounded-lg text-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white outline-none"
                    />

                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as any)}
                      className="px-2.5 py-1 rounded-lg text-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white outline-none cursor-pointer"
                    >
                      <option value="all">All Statuses ({summary.matchedCount})</option>
                      <option value="new">New Allocations ({summary.newCount})</option>
                      <option value="modified">Modified ({summary.modifiedCount})</option>
                      <option value="unchanged">Unchanged ({summary.unchangedCount})</option>
                    </select>
                  </div>
                )}
              </div>

              {/* Tab 1: Matched & Changes Diff Table */}
              {activeTab === 'matched' && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <div className="overflow-x-auto max-h-96">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 z-10 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        <tr>
                          <th className="py-2.5 px-3">#</th>
                          <th className="py-2.5 px-3">Employee</th>
                          <th className="py-2.5 px-3">Branch & Dept</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 font-mono">Current HRMS Total</th>
                          <th className="py-2.5 px-3 font-mono">New Excel Total</th>
                          <th className="py-2.5 px-3 font-mono">Diff</th>
                          <th className="py-2.5 px-3 text-right">Months Breakdown</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredMatched.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="py-8 text-center text-slate-400">
                              No employees matching the current filter.
                            </td>
                          </tr>
                        ) : (
                          filteredMatched.map((row: any) => {
                            const isExpanded = !!expandedRows[row.matchedEmployeeId];
                            return (
                              <React.Fragment key={row.matchedEmployeeId}>
                                <tr className="hover:bg-slate-50/80 dark:hover:bg-slate-900/40 transition-colors">
                                  <td className="py-2.5 px-3 text-slate-400 font-mono text-[11px]">{row.srNo || row.rowNumber}</td>
                                  <td className="py-2.5 px-3">
                                    <div className="font-semibold text-slate-900 dark:text-white">
                                      {row.matchedEmployeeName}
                                    </div>
                                    <div className="text-[10px] text-slate-400 font-mono">
                                      #{row.matchedEmployeeCode} {row.fileEmployeeName !== row.matchedEmployeeName && `(File: "${row.fileEmployeeName}")`}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">
                                    <span className="font-medium">{row.branch}</span>
                                    <span className="text-[10px] block text-slate-400">{row.department}</span>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    {row.status === 'new' && (
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                        + New Allocation
                                      </span>
                                    )}
                                    {row.status === 'modified' && (
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                                        Modified
                                      </span>
                                    )}
                                    {row.status === 'unchanged' && (
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                        Unchanged
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 font-mono text-slate-500">
                                    ₹{row.oldTotal.toLocaleString('en-IN')}
                                  </td>
                                  <td className="py-2.5 px-3 font-mono font-bold text-slate-900 dark:text-white">
                                    ₹{row.newTotal.toLocaleString('en-IN')}
                                  </td>
                                  <td className="py-2.5 px-3 font-mono font-bold">
                                    {row.difference > 0 ? (
                                      <span className="text-emerald-600 dark:text-emerald-400">
                                        +₹{row.difference.toLocaleString('en-IN')}
                                      </span>
                                    ) : row.difference < 0 ? (
                                      <span className="text-rose-600 dark:text-rose-400">
                                        -₹{Math.abs(row.difference).toLocaleString('en-IN')}
                                      </span>
                                    ) : (
                                      <span className="text-slate-400">₹0</span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 text-right">
                                    <button
                                      type="button"
                                      onClick={() => toggleRowExpansion(row.matchedEmployeeId)}
                                      className="px-2 py-1 rounded-lg text-[11px] font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 transition-colors inline-flex items-center gap-1"
                                    >
                                      <span>12 Mo. Grid</span>
                                      {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                    </button>
                                  </td>
                                </tr>

                                {/* Expandable 12-Month Grid */}
                                {isExpanded && (
                                  <tr className="bg-amber-50/30 dark:bg-amber-950/10">
                                    <td colSpan={8} className="p-3">
                                      <div className="space-y-2">
                                        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                                          12-Month Allocation Breakdown for {row.matchedEmployeeName}:
                                        </div>
                                        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2">
                                          {row.monthlyBreakdown.map((m: any, idx: number) => (
                                            <div
                                              key={idx}
                                              className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center"
                                            >
                                              <p className="text-[10px] font-medium text-slate-400">{m.month}</p>
                                              <p className="text-xs font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                                                ₹{m.newAmount.toLocaleString('en-IN')}
                                              </p>
                                              {m.diff !== 0 && (
                                                <p
                                                  className={`text-[9px] font-mono ${
                                                    m.diff > 0 ? 'text-emerald-600' : 'text-rose-600'
                                                  }`}
                                                >
                                                  {m.diff > 0 ? `+₹${m.diff}` : `-₹${Math.abs(m.diff)}`}
                                                </p>
                                              )}
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Tab 2: Missing From File */}
              {activeTab === 'missing' && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <div className={`p-3 border-b text-xs flex items-center justify-between ${
                    mode === 'replace'
                      ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200/60 dark:border-rose-900/40 text-rose-900 dark:text-rose-200'
                      : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500'
                  }`}>
                    <div className="flex items-center gap-2">
                      {mode === 'replace' ? (
                        <>
                          <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                          <span>
                            <strong>Replace Mode Impact:</strong> These <strong>{summary.missingCount} active employees</strong> will have bonus set to ₹0 and will not be counted in the Diwali Bonus Fund.
                          </span>
                        </>
                      ) : (
                        <>
                          <HelpCircle className="w-4 h-4 text-slate-400 shrink-0" />
                          <span>
                            Active workforce members not listed in this file (their existing bonus balances remain untouched in Add Data mode):
                          </span>
                        </>
                      )}
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-white/70 dark:bg-slate-800/80">
                      {summary.missingCount} Staff
                    </span>
                  </div>
                  <div className="overflow-x-auto max-h-96">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-50 dark:bg-slate-900 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        <tr>
                          <th className="py-2.5 px-3">Employee</th>
                          <th className="py-2.5 px-3">Branch & Dept</th>
                          <th className="py-2.5 px-3">Designation</th>
                          <th className="py-2.5 px-3 font-mono">Current Monthly Deduction</th>
                          <th className="py-2.5 px-3 font-mono">Current Annual Total</th>
                          {mode === 'replace' && <th className="py-2.5 px-3 text-rose-600 font-bold">Action on Apply</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {(scanResult?.missingFrom || []).map((emp: any) => (
                          <tr key={emp.employeeId} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/30">
                            <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white">
                              {emp.name} <span className="text-slate-400 font-mono text-[10px]">#{emp.employeeCode}</span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-500">{emp.branch} • {emp.department}</td>
                            <td className="py-2.5 px-3 text-slate-500">{emp.designation}</td>
                            <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400">
                              ₹{emp.currentMonthlyDeduction.toLocaleString('en-IN')}/mo
                            </td>
                            <td className="py-2.5 px-3 font-mono font-semibold text-slate-800 dark:text-slate-200">
                              ₹{emp.currentAnnualBonus.toLocaleString('en-IN')}
                            </td>
                            {mode === 'replace' && (
                              <td className="py-2.5 px-3">
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                                  Reset to ₹0
                                </span>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Tab 3: Not In System */}
              {activeTab === 'notInSystem' && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <div className="overflow-x-auto max-h-96">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-50 dark:bg-slate-900 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        <tr>
                          <th className="py-2.5 px-3">Row</th>
                          <th className="py-2.5 px-3">Name in Spreadsheet</th>
                          <th className="py-2.5 px-3 font-mono">Total in File</th>
                          <th className="py-2.5 px-3">Issue Reason</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {(scanResult?.notInSystem || []).map((row: any, idx: number) => (
                          <tr key={idx} className="hover:bg-rose-50/30 dark:hover:bg-rose-950/10">
                            <td className="py-2.5 px-3 font-mono text-slate-400">{row.rowNumber}</td>
                            <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">{row.name}</td>
                            <td className="py-2.5 px-3 font-mono">₹{row.total.toLocaleString('en-IN')}</td>
                            <td className="py-2.5 px-3 text-rose-600 dark:text-rose-400">{row.reason}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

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
                    disabled={isApplying || summary.matchedCount === 0}
                    className={`px-5 py-2.5 rounded-xl disabled:opacity-50 text-white text-xs font-bold shadow-lg transition-all flex items-center gap-2 ${
                      mode === 'replace'
                        ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/20'
                        : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
                    }`}
                  >
                    {isApplying ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Applying {mode === 'replace' ? 'Replace' : 'Add'} Updates...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {mode === 'replace'
                            ? `Replace & Count Only These ${summary.matchedCount} Employees`
                            : `Add / Merge Bonus (${summary.matchedCount} Employees)`}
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
