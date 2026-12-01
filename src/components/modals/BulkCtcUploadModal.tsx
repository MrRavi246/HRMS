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
  ChevronRight,
  Users,
  UserCheck,
  UserMinus,
  FileText,
  AlertCircle,
  Clock,
  ArrowLeft,
  Calendar,
  Layers,
} from 'lucide-react';
import { bulkCtcService } from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';
import { ButtonLoader, InlineLoader } from '../common/Loader';

export interface BulkCtcUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

type UploadMode = 'next_month' | 'current_month' | 'all_time';

export const BulkCtcUploadModal: React.FC<BulkCtcUploadModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { showToast } = useHRMS();

  // Step state: 1 = upload, 2 = review scan result
  const [step, setStep] = useState<1 | 2>(1);

  // Form states
  const [mode, setMode] = useState<UploadMode>('next_month');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);

  // Scan result state
  const [scanResult, setScanResult] = useState<any | null>(null);
  const [activeTab, setActiveTab] = useState<'matched' | 'missing' | 'notInSystem' | 'issues'>('matched');
  const [missingFilter, setMissingFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Confirmation modal for 'all_time' mode
  const [showAllTimeConfirm, setShowAllTimeConfirm] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Keyboard shortcut: Escape to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isScanning && !isApplying) {
        if (showAllTimeConfirm) {
          setShowAllTimeConfirm(false);
        } else {
          handleClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isScanning, isApplying, showAllTimeConfirm]);

  if (!isOpen) return null;

  const handleClose = () => {
    setSelectedFile(null);
    setScanResult(null);
    setStep(1);
    setErrorMessage(null);
    setShowAllTimeConfirm(false);
    onClose();
  };

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      validateAndSetFile(file);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      validateAndSetFile(file);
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

    if (file.size > 5 * 1024 * 1024) {
      showToast('File size exceeds the 5 MB limit.');
      return;
    }

    setSelectedFile(file);
    setErrorMessage(null);
  };

  const handleDownloadTemplate = async () => {
    try {
      setIsDownloadingTemplate(true);
      const blob = await bulkCtcService.downloadTemplate();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'cmk_bulk_ctc_upload_template.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast('CTC Excel template downloaded successfully.');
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
      const response = await bulkCtcService.scan(selectedFile, mode);
      if (response.success && response.data) {
        setScanResult(response.data);
        setStep(2);
        setActiveTab('matched');
      } else {
        setErrorMessage(response.message || 'Failed to scan the file.');
      }
    } catch (err: any) {
      const message = err.response?.data?.message || err.message || 'Failed to scan file';
      setErrorMessage(message);
    } finally {
      setIsScanning(false);
    }
  };

  const handleConfirmAndApply = async () => {
    if (!scanResult?.token) return;

    if (mode === 'all_time' && !showAllTimeConfirm) {
      setShowAllTimeConfirm(true);
      return;
    }

    try {
      setIsApplying(true);
      setErrorMessage(null);
      setShowAllTimeConfirm(false);

      const response = await bulkCtcService.apply(scanResult.token, mode);
      if (response.success) {
        showToast(response.message || `Successfully applied CTC updates!`);
        if (onSuccess) onSuccess();
        handleClose();
      } else {
        setErrorMessage(response.message || 'Failed to apply CTC updates');
      }
    } catch (err: any) {
      const message = err.response?.data?.message || err.message || 'Failed to apply CTC revisions';
      setErrorMessage(message);
    } finally {
      setIsApplying(false);
    }
  };

  const summary = scanResult?.summary || {
    rowsInFile: 0,
    matchedCount: 0,
    missingFromCount: 0,
    notInSystemCount: 0,
    errorCount: 0,
    warningCount: 0,
  };

  const filteredMissing = (scanResult?.missingFrom || []).filter((m: any) => {
    if (missingFilter === 'active') return m.isActive;
    if (missingFilter === 'inactive') return !m.isActive;
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-5xl max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-[#15171C] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bulk-ctc-modal-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 id="bulk-ctc-modal-title" className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Bulk CTC Upload</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold uppercase tracking-wider">
                  Per Month CTC
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 font-medium">
                  {step === 1 ? 'Step 1: Upload & Config' : 'Step 2: Scan & Reconcile'}
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {step === 1
                  ? 'Upload Excel/CSV with Per Month CTC, Basic, HRA & Special Allowance for workforce salary structures.'
                  : `Parsed ${summary.rowsInFile} rows against ${summary.matchedCount + summary.missingFromCount} workforce profiles.`}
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

        {/* Error Banner */}
        {errorMessage && (
          <div className="mx-6 mt-4 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 flex items-start gap-3 text-xs text-red-800 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
            <div className="flex-1">
              <p className="font-semibold">Unable to proceed</p>
              <p className="mt-0.5">{errorMessage}</p>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-red-500 hover:text-red-700 dark:hover:text-red-300"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {step === 1 ? (
            /* STEP 1: UPLOAD & CONFIGURATION */
            <div className="space-y-6">
              {/* Mode Selection */}
              <div className="space-y-3">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Apply This CTC Structure
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {/* Option 1: Next Month */}
                  <label
                    className={`relative flex flex-col p-4 rounded-xl border cursor-pointer transition-all ${
                      mode === 'next_month'
                        ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/20 dark:border-blue-500 shadow-xs ring-1 ring-blue-600/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/40'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2 font-bold text-xs text-slate-900 dark:text-white">
                        <Calendar className="w-4 h-4 text-blue-600" />
                        <span>From Next Month</span>
                      </div>
                      <input
                        type="radio"
                        name="ctc_mode"
                        value="next_month"
                        checked={mode === 'next_month'}
                        onChange={() => setMode('next_month')}
                        className="text-blue-600 focus:ring-blue-500"
                      />
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      Effective date = 1st of next month. Closes current revision at the end of this month. Recommended.
                    </span>
                  </label>

                  {/* Option 2: Current Month */}
                  <label
                    className={`relative flex flex-col p-4 rounded-xl border cursor-pointer transition-all ${
                      mode === 'current_month'
                        ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/20 dark:border-blue-500 shadow-xs ring-1 ring-blue-600/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/40'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2 font-bold text-xs text-slate-900 dark:text-white">
                        <Clock className="w-4 h-4 text-blue-600" />
                        <span>From Current Month</span>
                      </div>
                      <input
                        type="radio"
                        name="ctc_mode"
                        value="current_month"
                        checked={mode === 'current_month'}
                        onChange={() => setMode('current_month')}
                        className="text-blue-600 focus:ring-blue-500"
                      />
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      Effective date = 1st of current month. Updates active salary structures and refreshes open payroll records.
                    </span>
                  </label>

                  {/* Option 3: All Time */}
                  <label
                    className={`relative flex flex-col p-4 rounded-xl border cursor-pointer transition-all ${
                      mode === 'all_time'
                        ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-950/20 dark:border-amber-500 shadow-xs ring-1 ring-amber-500/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/40'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2 font-bold text-xs text-slate-900 dark:text-white">
                        <Layers className="w-4 h-4 text-amber-600" />
                        <span>For All Time</span>
                      </div>
                      <input
                        type="radio"
                        name="ctc_mode"
                        value="all_time"
                        checked={mode === 'all_time'}
                        onChange={() => setMode('all_time')}
                        className="text-amber-600 focus:ring-amber-500"
                      />
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      Overwrites ALL existing CTC revisions of matched employees with this single structure.
                    </span>
                  </label>
                </div>

                {/* All Time Warning Box */}
                {mode === 'all_time' && (
                  <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200 animate-in fade-in duration-200">
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">Permanent Overwrite Warning</p>
                      <p className="mt-0.5 text-[11px] text-amber-800/90 dark:text-amber-300/80 leading-relaxed">
                        Selecting "For all time" will replace all historical compensation revisions for matched employees.
                        If any month's payroll is already processed or locked, the operation will be strictly blocked to maintain compliance integrity.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Drag & Drop File Picker */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Upload Spreadsheet File (.xlsx, .xls, .csv)
                  </label>
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    disabled={isDownloadingTemplate}
                    className="text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400 font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {isDownloadingTemplate ? (
                      <InlineLoader size="xs" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    <span>Download Excel Template</span>
                  </button>
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleFileDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`p-8 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                    isDragging
                      ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/20'
                      : selectedFile
                      ? 'border-emerald-400 bg-emerald-50/20 dark:bg-emerald-950/10'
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

                  {selectedFile ? (
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                        <CheckCircle2 className="w-6 h-6" />
                      </div>
                      <div className="text-center">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">{selectedFile.name}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {(selectedFile.size / 1024).toFixed(1)} KB • Ready to scan
                        </p>
                      </div>
                      <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 mt-1 hover:underline">
                        Click or drag another file to replace
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                        <Upload className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          Click to browse or drag and drop spreadsheet here
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          Supported formats: .xlsx, .xls, .csv (Max 5 MB, up to 5,000 rows)
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Template Guidance Info */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 space-y-1.5">
                <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5 text-blue-600" />
                  <span>File Parsing Guidelines</span>
                </p>
                <ul className="list-disc list-inside space-y-1 pl-1 text-[11px]">
                  <li>
                    <strong className="text-slate-800 dark:text-slate-200">Matching:</strong> Employees are matched exclusively by <code>Employee Code</code>. Names are not overwritten.
                  </li>
                  <li>
                    <strong className="text-slate-800 dark:text-slate-200">Tolerant Headers:</strong> Auto-detects headers within the first 10 rows (accepts "Code", "CTC ", "H.R.A", "P.Tax", "PF Employer ", etc.).
                  </li>
                  <li>
                    <strong className="text-slate-800 dark:text-slate-200">Multi-Sheet & Workers:</strong> Scans all sheets. Sheets named "Worker" or rows with "Monthly" will map directly to CTC.
                  </li>
                  <li>
                    <strong className="text-slate-800 dark:text-slate-200">Computed Values:</strong> Take Home and Total Deductions are calculated automatically by the engine.
                  </li>
                </ul>
              </div>
            </div>
          ) : (
            /* STEP 2: SCAN RESULTS & RECONCILIATION */
            <div className="space-y-6">
              {/* Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-500">Rows in File</span>
                  <p className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-1">
                    {summary.rowsInFile}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40">
                  <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-400">
                    Matched (Will Update)
                  </span>
                  <p className="text-xl font-bold font-mono text-emerald-700 dark:text-emerald-400 mt-1">
                    {summary.matchedCount}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40">
                  <span className="text-[10px] uppercase font-bold text-amber-700 dark:text-amber-400">
                    Missing from File
                  </span>
                  <p className="text-xl font-bold font-mono text-amber-700 dark:text-amber-400 mt-1">
                    {summary.missingFromCount}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/40">
                  <span className="text-[10px] uppercase font-bold text-rose-700 dark:text-rose-400">
                    Not in System
                  </span>
                  <p className="text-xl font-bold font-mono text-rose-700 dark:text-rose-400 mt-1">
                    {summary.notInSystemCount}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-red-50/60 dark:bg-red-950/20 border border-red-200 dark:border-red-800/40">
                  <span className="text-[10px] uppercase font-bold text-red-700 dark:text-red-400">
                    Rows with Errors
                  </span>
                  <p className="text-xl font-bold font-mono text-red-700 dark:text-red-400 mt-1">
                    {summary.errorCount}
                  </p>
                </div>
              </div>

              {(summary.skippedWorkersCount ?? 0) > 0 && (
                <div className="p-3.5 rounded-xl bg-teal-50/70 dark:bg-teal-950/25 border border-teal-200 dark:border-teal-800/40 text-xs text-teal-900 dark:text-teal-200 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">
                      {summary.skippedWorkersCount} Daily-Wage Worker Row(s) Skipped Automatically
                    </p>
                    <p className="text-[11px] text-teal-800/90 dark:text-teal-300/80 mt-0.5">
                      Daily-wage workers do not use monthly CTC structures ({(scanResult?.skippedWorkers || []).slice(0, 6).map((w: any) => `#${w.code}`).join(', ')}). Manage their daily rates in Salary Processing → Daily Wage Workers.
                    </p>
                  </div>
                </div>
              )}

              {/* Sub-tabs Navigation */}
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActiveTab('matched')}
                    className={`pb-3 px-3 text-xs font-bold transition-all relative cursor-pointer ${
                      activeTab === 'matched'
                        ? 'text-emerald-600 dark:text-emerald-400 border-b-2 border-emerald-600 dark:border-emerald-400'
                        : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                  >
                    Matched ({summary.matchedCount})
                  </button>

                  <button
                    onClick={() => setActiveTab('missing')}
                    className={`pb-3 px-3 text-xs font-bold transition-all relative cursor-pointer ${
                      activeTab === 'missing'
                        ? 'text-amber-600 dark:text-amber-400 border-b-2 border-amber-600 dark:border-amber-400'
                        : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                  >
                    Missing from File ({summary.missingFromCount})
                  </button>

                  <button
                    onClick={() => setActiveTab('notInSystem')}
                    className={`pb-3 px-3 text-xs font-bold transition-all relative cursor-pointer ${
                      activeTab === 'notInSystem'
                        ? 'text-rose-600 dark:text-rose-400 border-b-2 border-rose-600 dark:border-rose-400'
                        : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                  >
                    Not in System ({summary.notInSystemCount})
                  </button>

                  <button
                    onClick={() => setActiveTab('issues')}
                    className={`pb-3 px-3 text-xs font-bold transition-all relative cursor-pointer ${
                      activeTab === 'issues'
                        ? 'text-red-600 dark:text-red-400 border-b-2 border-red-600 dark:border-red-400'
                        : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                  >
                    Errors / Warnings ({scanResult?.issues?.length || 0})
                  </button>
                </div>

                {activeTab === 'missing' && (
                  <div className="flex items-center gap-1.5 pb-2">
                    <span className="text-[11px] text-slate-500">Filter:</span>
                    <button
                      onClick={() => setMissingFilter('all')}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                        missingFilter === 'all'
                          ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                          : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      All ({scanResult?.missingFrom?.length || 0})
                    </button>
                    <button
                      onClick={() => setMissingFilter('active')}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                        missingFilter === 'active'
                          ? 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300'
                          : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      Active Only
                    </button>
                    <button
                      onClick={() => setMissingFilter('inactive')}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                        missingFilter === 'inactive'
                          ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                          : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      Inactive/Left
                    </button>
                  </div>
                )}
              </div>

              {/* Tab 1: Matched Records */}
              {activeTab === 'matched' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>These records matched valid employees and will be updated upon confirmation.</span>
                    <span className="font-semibold text-emerald-600">
                      Mode: {mode === 'next_month' ? 'From Next Month' : mode === 'current_month' ? 'From Current Month' : 'All Time'}
                    </span>
                  </div>

                  <div className="max-h-80 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-900 sticky top-0 z-10 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase font-bold text-slate-500">
                        <tr>
                          <th className="py-2.5 px-3">Code</th>
                          <th className="py-2.5 px-3">Employee Name</th>
                          <th className="py-2.5 px-3">Dept / Desig</th>
                          <th className="py-2.5 px-3">Old CTC (Per Month)</th>
                          <th className="py-2.5 px-3">New CTC (Per Month)</th>
                          <th className="py-2.5 px-3">Difference</th>
                          <th className="py-2.5 px-3">Breakdown (Basic / HRA / Spl Allowance)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {scanResult?.matched?.map((r: any, idx: number) => (
                          <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors">
                            <td className="py-2 px-3 font-mono font-bold text-slate-900 dark:text-white">
                              {r.code}
                            </td>
                            <td className="py-2 px-3">
                              <p className="font-medium text-slate-900 dark:text-white">{r.employeeName}</p>
                              {r.employeeName !== r.dbName && (
                                <p className="text-[10px] text-amber-600">DB: {r.dbName}</p>
                              )}
                            </td>
                            <td className="py-2 px-3 text-slate-500">
                              <p className="text-[11px] font-medium">{r.department}</p>
                              <p className="text-[10px]">{r.designation}</p>
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-500">
                              ₹{r.oldCtc?.toLocaleString('en-IN')}
                            </td>
                            <td className="py-2 px-3 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                              ₹{r.newCtc?.toLocaleString('en-IN')}
                            </td>
                            <td className="py-2 px-3 font-mono">
                              <span
                                className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-bold ${
                                  r.difference > 0
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                    : r.difference < 0
                                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                }`}
                              >
                                {r.difference > 0 ? `+₹${r.difference.toLocaleString('en-IN')}` : `₹${r.difference.toLocaleString('en-IN')}`}
                              </span>
                            </td>
                            <td className="py-2 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                              ₹{r.newBasic?.toLocaleString('en-IN')} / ₹{r.hra?.toLocaleString('en-IN')} / ₹{r.otherAllowance?.toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Tab 2: Missing from File */}
              {activeTab === 'missing' && (
                <div className="space-y-2">
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 text-xs text-amber-900 dark:text-amber-200">
                    <p className="font-semibold">Note: These employees' CTC will NOT be altered.</p>
                    <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5">
                      Employees highlighted in amber are currently Active and may have been forgotten in your upload.
                    </p>
                  </div>

                  <div className="max-h-80 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-900 sticky top-0 z-10 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase font-bold text-slate-500">
                        <tr>
                          <th className="py-2.5 px-3">Code</th>
                          <th className="py-2.5 px-3">Employee Name</th>
                          <th className="py-2.5 px-3">Branch</th>
                          <th className="py-2.5 px-3">Department</th>
                          <th className="py-2.5 px-3">Designation</th>
                          <th className="py-2.5 px-3">Workforce Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredMissing.map((m: any, idx: number) => (
                          <tr
                            key={idx}
                            className={`transition-colors ${
                              m.isActive
                                ? 'bg-amber-50/30 dark:bg-amber-950/10 hover:bg-amber-50/60'
                                : 'hover:bg-slate-50/50 dark:hover:bg-slate-900/30 opacity-75'
                            }`}
                          >
                            <td className="py-2 px-3 font-mono font-bold text-slate-900 dark:text-white">
                              {m.code}
                            </td>
                            <td className="py-2 px-3 font-medium text-slate-900 dark:text-white">
                              {m.name}
                            </td>
                            <td className="py-2 px-3 text-slate-500">{m.branch || '—'}</td>
                            <td className="py-2 px-3 text-slate-500">{m.department || '—'}</td>
                            <td className="py-2 px-3 text-slate-500">{m.designation || '—'}</td>
                            <td className="py-2 px-3">
                              {m.isActive ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                                  Active (Check Omission)
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 capitalize">
                                  {m.status.replace('_', ' ')}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Tab 3: Not in System */}
              {activeTab === 'notInSystem' && (
                <div className="space-y-2">
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/40 text-xs text-rose-900 dark:text-rose-200">
                    <p className="font-semibold">Unmatched file records</p>
                    <p className="text-[11px] text-rose-800 dark:text-rose-300 mt-0.5">
                      These employee codes in your spreadsheet do not correspond to any registered employee in HRMS.
                      They will be skipped.
                    </p>
                  </div>

                  <div className="max-h-80 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-900 sticky top-0 z-10 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase font-bold text-slate-500">
                        <tr>
                          <th className="py-2.5 px-3">Sheet</th>
                          <th className="py-2.5 px-3">Row</th>
                          <th className="py-2.5 px-3">Code in File</th>
                          <th className="py-2.5 px-3">Name in File</th>
                          <th className="py-2.5 px-3">Department</th>
                          <th className="py-2.5 px-3">CTC (Per Month)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {scanResult?.notInSystem?.map((r: any, idx: number) => (
                          <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors">
                            <td className="py-2 px-3 text-slate-500 font-medium">{r.sheet}</td>
                            <td className="py-2 px-3 font-mono text-slate-500">{r.rowNumber}</td>
                            <td className="py-2 px-3 font-mono font-bold text-rose-600 dark:text-rose-400">
                              {r.code}
                            </td>
                            <td className="py-2 px-3 text-slate-800 dark:text-slate-200">{r.name || '—'}</td>
                            <td className="py-2 px-3 text-slate-500">{r.department || '—'}</td>
                            <td className="py-2 px-3 font-mono">₹{r.ctc?.toLocaleString('en-IN')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Tab 4: Errors and Warnings */}
              {activeTab === 'issues' && (
                <div className="space-y-2">
                  <div className="max-h-80 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-900 sticky top-0 z-10 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase font-bold text-slate-500">
                        <tr>
                          <th className="py-2.5 px-3">Severity</th>
                          <th className="py-2.5 px-3">Sheet</th>
                          <th className="py-2.5 px-3">Row</th>
                          <th className="py-2.5 px-3">Code</th>
                          <th className="py-2.5 px-3">Name</th>
                          <th className="py-2.5 px-3">Issue Description</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {scanResult?.issues?.map((issue: any, idx: number) => (
                          <tr
                            key={idx}
                            className={`transition-colors ${
                              issue.type === 'error'
                                ? 'bg-red-50/30 dark:bg-red-950/10'
                                : 'bg-amber-50/20 dark:bg-amber-950/10'
                            }`}
                          >
                            <td className="py-2 px-3">
                              {issue.type === 'error' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-600 dark:text-red-400">
                                  <XCircle className="w-3.5 h-3.5" /> Error
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                                  <AlertTriangle className="w-3.5 h-3.5" /> Warning
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-slate-500 font-medium">{issue.sheet}</td>
                            <td className="py-2 px-3 font-mono text-slate-500">{issue.rowNumber}</td>
                            <td className="py-2 px-3 font-mono font-bold text-slate-900 dark:text-white">
                              {issue.code}
                            </td>
                            <td className="py-2 px-3 text-slate-700 dark:text-slate-300">{issue.name || '—'}</td>
                            <td className="py-2 px-3 font-medium text-slate-800 dark:text-slate-200">
                              {issue.message}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40">
          <div>
            {step === 2 && (
              <button
                type="button"
                onClick={() => setStep(1)}
                disabled={isApplying}
                className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Upload</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={isScanning || isApplying}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>

            {step === 1 ? (
              <button
                type="button"
                onClick={handleUploadAndScan}
                disabled={!selectedFile || isScanning}
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {isScanning ? (
                  <ButtonLoader text="Uploading & Scanning..." />
                ) : (
                  <>
                    <span>Upload & Scan</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleConfirmAndApply}
                disabled={summary.matchedCount === 0 || isApplying}
                className={`px-5 py-2 rounded-xl text-white text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors cursor-pointer disabled:opacity-50 ${
                  mode === 'all_time' ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {isApplying ? (
                  <ButtonLoader text="Applying in Database..." />
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Confirm & Apply ({summary.matchedCount})</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Extra Confirmation Dialog for "All Time" Mode */}
      {showAllTimeConfirm && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md p-6 rounded-2xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Final Confirmation: Overwrite All Revisions?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                You selected <strong className="text-amber-600">For all time</strong> mode. This will replace all existing compensation history and revisions for{' '}
                <strong className="text-slate-900 dark:text-white font-mono">{summary.matchedCount} employees</strong> with this single package.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-[11px] text-amber-900 dark:text-amber-300">
              This operation executes atomically in a single transaction. If any month is locked by payroll, it will fail safely without modifying records.
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAllTimeConfirm(false)}
                className="flex-1 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAndApply}
                disabled={isApplying}
                className="flex-1 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
              >
                {isApplying ? <ButtonLoader size="xs" text="Applying All Time..." /> : <span>Yes, Apply All Time</span>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
