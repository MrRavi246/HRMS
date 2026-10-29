import React, { useState, useRef, useEffect, useMemo } from 'react';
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
  ShieldCheck,
  ShieldAlert,
  Check,
  CalendarCheck,
} from 'lucide-react';
import { bulkAttendanceService } from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';
import { ButtonLoader, InlineLoader } from '../common/Loader';

export interface BulkAttendanceUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

type ConflictPolicy = 'protect_manual' | 'review_manual';

export const BulkAttendanceUploadModal: React.FC<BulkAttendanceUploadModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { showToast } = useHRMS();

  // Step state: 1 = upload & config, 2 = scan & reconcile, 3 = completion summary
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Form states
  const [policy, setPolicy] = useState<ConflictPolicy>('protect_manual');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);
  const [isDownloadingReport, setIsDownloadingReport] = useState(false);

  // Scan result state
  const [scanResult, setScanResult] = useState<any | null>(null);
  const [activeTab, setActiveTab] = useState<
    'ready' | 'conflicts' | 'new' | 'unchanged' | 'notInSystem' | 'issues'
  >('ready');

  // Conflict overrides decision map: { [rowId]: 'keep_manual' | 'apply_uploaded' }
  const [overrideDecisions, setOverrideDecisions] = useState<Record<string, 'keep_manual' | 'apply_uploaded'>>({});
  const [adminRemarks, setAdminRemarks] = useState<string>('');

  // Completion summary state
  const [applyResult, setApplyResult] = useState<any | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Count how many manual conflicts the user explicitly chose to override
  const explicitlyOverriddenCount = useMemo(() => {
    return Object.values(overrideDecisions).filter((d) => d === 'apply_uploaded').length;
  }, [overrideDecisions]);

  // Total changes that will actually be applied: Ready to apply + explicitly overridden manual records
  const totalEligibleChanges = useMemo(() => {
    if (!scanResult) return 0;
    return (scanResult.summary?.readyToApplyCount || 0) + explicitlyOverriddenCount;
  }, [scanResult, explicitlyOverriddenCount]);

  const handleClose = () => {
    setSelectedFile(null);
    setScanResult(null);
    setApplyResult(null);
    setOverrideDecisions({});
    setAdminRemarks('');
    setStep(1);
    setErrorMessage(null);
    onClose();
  };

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
    setErrorMessage(null);
    const validExtensions = ['.xlsx', '.xls', '.csv'];
    const fileName = file.name.toLowerCase();
    const hasValidExt = validExtensions.some((ext) => fileName.endsWith(ext));

    if (!hasValidExt) {
      setErrorMessage('Please upload a valid Excel (.xlsx, .xls) or CSV (.csv) file.');
      setSelectedFile(null);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage('File size exceeds 5 MB. Please upload a smaller file or split the records.');
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
  };

  const handleDownloadTemplate = async () => {
    try {
      setIsDownloadingTemplate(true);
      const blob = await bulkAttendanceService.downloadTemplate();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'bulk_attendance_upload_template.xlsx';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      showToast('Attendance template downloaded successfully');
    } catch (err: any) {
      showToast(err.message || 'Failed to download template', 'error');
    } finally {
      setIsDownloadingTemplate(false);
    }
  };

  const handleUploadAndScan = async () => {
    if (!selectedFile) return;

    try {
      setIsScanning(true);
      setErrorMessage(null);

      const res = await bulkAttendanceService.scan(selectedFile, policy);
      if (res.data) {
        setScanResult(res.data);

        // Initialize override decisions to default 'keep_manual'
        const initialDecisions: Record<string, 'keep_manual' | 'apply_uploaded'> = {};
        if (res.data.manualConflicts) {
          res.data.manualConflicts.forEach((r: any) => {
            initialDecisions[r.id] = 'keep_manual';
          });
        }
        setOverrideDecisions(initialDecisions);

        // Auto-select most relevant tab
        if (res.data.summary.conflictCount > 0) {
          setActiveTab('conflicts');
        } else if (res.data.summary.readyToApplyCount > 0) {
          setActiveTab('ready');
        } else if (res.data.summary.notInSystemCount > 0) {
          setActiveTab('notInSystem');
        } else {
          setActiveTab('issues');
        }

        setStep(2);
        showToast('Spreadsheet scanned and reconciled successfully');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to scan attendance spreadsheet');
      showToast(err.message || 'Failed to scan file', 'error');
    } finally {
      setIsScanning(false);
    }
  };

  // Toggle single manual conflict decision
  const handleToggleDecision = (rowId: string, decision: 'keep_manual' | 'apply_uploaded') => {
    setOverrideDecisions((prev) => ({
      ...prev,
      [rowId]: decision,
    }));
  };

  // Bulk set all manual conflicts
  const handleBulkSetDecision = (decision: 'keep_manual' | 'apply_uploaded') => {
    if (!scanResult?.manualConflicts) return;
    const next: Record<string, 'keep_manual' | 'apply_uploaded'> = {};
    scanResult.manualConflicts.forEach((r: any) => {
      next[r.id] = decision;
    });
    setOverrideDecisions(next);
  };

  const handleConfirmAndApply = async () => {
    if (!scanResult?.token) return;

    try {
      setIsApplying(true);
      setErrorMessage(null);

      const res = await bulkAttendanceService.apply(
        scanResult.token,
        overrideDecisions,
        adminRemarks || undefined
      );

      if (res.data) {
        setApplyResult(res.data);
        setStep(3);
        showToast(res.data.message || 'Attendance records applied successfully');
        if (onSuccess) onSuccess();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to apply attendance changes');
      showToast(err.message || 'Failed to apply changes', 'error');
    } finally {
      setIsApplying(false);
    }
  };

  const handleDownloadReport = async (format: 'xlsx' | 'csv' = 'xlsx') => {
    const token = applyResult?.token || scanResult?.token;
    if (!token) return;

    try {
      setIsDownloadingReport(true);
      const blob = await bulkAttendanceService.downloadReport(token, format);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bulk_attendance_report.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      showToast(`Report downloaded successfully (.${format})`);
    } catch (err: any) {
      showToast(err.message || 'Failed to download execution report', 'error');
    } finally {
      setIsDownloadingReport(false);
    }
  };

  const summary = scanResult?.summary || {
    rowsInFile: 0,
    validCount: 0,
    readyToApplyCount: 0,
    newCount: 0,
    updateCount: 0,
    conflictCount: 0,
    unchangedCount: 0,
    notInSystemCount: 0,
    errorCount: 0,
    warningCount: 0,
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col rounded-3xl bg-white dark:bg-[#15171C] border border-slate-200/80 dark:border-white/10 shadow-2xl overflow-hidden transition-all">
        {/* Header */}
        <div className="px-6 py-4.5 border-b border-slate-100 dark:border-white/5 flex items-center justify-between bg-white dark:bg-[#15171C] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200/60 dark:border-blue-800/60 flex items-center justify-center text-blue-600 dark:text-blue-400 shadow-2xs">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white tracking-tight">
                  Bulk Attendance Upload
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800/40">
                  Daily Attendance
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-white/10">
                  {step === 1 ? 'Step 1: Upload & Configure' : step === 2 ? 'Step 2: Scan & Reconcile' : 'Step 3: Completion Summary'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {step === 1
                  ? 'Upload Excel or CSV file to update attendance records across multiple employees and dates.'
                  : step === 2
                  ? `Reconciled ${summary.rowsInFile} rows against workforce database. Manual modifications are protected.`
                  : 'Bulk attendance operation complete. Database records synchronized.'}
              </p>
            </div>
          </div>

          <button
            onClick={handleClose}
            className="w-8 h-8 rounded-xl border border-slate-200/80 dark:border-white/10 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Global Error Banner */}
        {errorMessage && (
          <div className="mx-6 mt-4 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 flex items-start gap-3 text-xs text-rose-900 dark:text-rose-200 shrink-0">
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="flex-1 font-medium">{errorMessage}</div>
          </div>
        )}

        {/* Modal Scrollable Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {/* ========================================================
              STEP 1: UPLOAD & CONFIGURE
              ======================================================== */}
          {step === 1 && (
            <div className="space-y-6">
              {/* Conflict Policy Configuration Section */}
              <div className="space-y-2.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Manual Attendance Conflict Policy
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {/* Option 1: Protect Manual Records */}
                  <label
                    className={`relative flex flex-col p-4.5 rounded-2xl border cursor-pointer transition-all ${
                      policy === 'protect_manual'
                        ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/20 dark:border-blue-500 shadow-xs ring-1 ring-blue-600/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/40'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2 font-bold text-xs text-slate-900 dark:text-white">
                        <ShieldCheck className="w-4 h-4 text-blue-600" />
                        <span>Protect Manual Overrides (Recommended)</span>
                      </div>
                      <input
                        type="radio"
                        name="conflict_policy"
                        value="protect_manual"
                        checked={policy === 'protect_manual'}
                        onChange={() => setPolicy('protect_manual')}
                        className="text-blue-600 focus:ring-blue-500"
                      />
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      Manual entries created or edited by an administrator take priority. They are flagged in the preview and preserved by default without accidental overwriting.
                    </span>
                  </label>

                  {/* Option 2: Review & Allow Explicit Overrides */}
                  <label
                    className={`relative flex flex-col p-4.5 rounded-2xl border cursor-pointer transition-all ${
                      policy === 'review_manual'
                        ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-950/20 dark:border-amber-500 shadow-xs ring-1 ring-amber-500/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/40'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2 font-bold text-xs text-slate-900 dark:text-white">
                        <ShieldAlert className="w-4 h-4 text-amber-600" />
                        <span>Review & Select Overrides</span>
                      </div>
                      <input
                        type="radio"
                        name="conflict_policy"
                        value="review_manual"
                        checked={policy === 'review_manual'}
                        onChange={() => setPolicy('review_manual')}
                        className="text-amber-600 focus:ring-amber-500"
                      />
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      Flags all manual conflicts during preview, allowing an authorized administrator to inspect before-and-after values and explicitly confirm row-by-row overrides.
                    </span>
                  </label>
                </div>
              </div>

              {/* Upload Dropzone */}
              <div className="space-y-2">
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
                    {isDownloadingTemplate ? <InlineLoader size="xs" /> : <Download className="w-3.5 h-3.5" />}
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
                  className={`border-2 border-dashed rounded-3xl p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center min-h-[190px] ${
                    isDragging
                      ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/30'
                      : selectedFile
                      ? 'border-emerald-400 bg-emerald-50/30 dark:bg-emerald-950/10'
                      : 'border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20 bg-slate-50/50 dark:bg-white/[0.02]'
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
                      <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                        <FileSpreadsheet className="w-6 h-6" />
                      </div>
                      <div className="text-center">
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {selectedFile.name}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {(selectedFile.size / 1024).toFixed(1)} KB — Click or drag another file to replace
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedFile(null);
                        }}
                        className="mt-1 px-3 py-1 rounded-xl bg-slate-200/80 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-300 font-medium hover:bg-slate-300 transition-colors"
                      >
                        Remove file
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                        <Upload className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                          Click to browse or drag and drop spreadsheet here
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Supported formats: .xlsx, .xls, .csv (Max 5 MB, up to 5,000 rows)
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* File Parsing Guidelines Callout Box */}
              <div className="p-4.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs space-y-2">
                <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                  <HelpCircle className="w-4 h-4 text-blue-600" />
                  <span>File Parsing Guidelines</span>
                </div>
                <ul className="space-y-1.5 text-slate-600 dark:text-slate-400 pl-6 list-disc leading-relaxed">
                  <li>
                    <strong className="text-slate-800 dark:text-slate-200">Matching:</strong> Employees are matched strictly by <strong className="text-blue-600 dark:text-blue-400">Employee Code</strong>. Names in file are for visual reference and will not overwrite profiles.
                  </li>
                  <li>
                    <strong className="text-slate-800 dark:text-slate-200">Date Format:</strong> Accepts standard dates (<code className="px-1 py-0.5 rounded bg-slate-200/60 dark:bg-slate-800 font-mono text-[11px]">YYYY-MM-DD</code> or <code className="px-1 py-0.5 rounded bg-slate-200/60 dark:bg-slate-800 font-mono text-[11px]">DD/MM/YYYY</code>). Future dates are prohibited.
                  </li>
                  <li>
                    <strong className="text-slate-800 dark:text-slate-200">Statuses:</strong> Permitted values include: <strong className="text-slate-800 dark:text-slate-200">Present, Absent, Half Day, Late, On Leave, Holiday, Weekly Off</strong>.
                  </li>
                  <li>
                    <strong className="text-slate-800 dark:text-slate-200">Manual Priority:</strong> Manually approved attendance records are protected from accidental bulk overwriting.
                  </li>
                  <li>
                    <strong className="text-slate-800 dark:text-slate-200">Blank Cells:</strong> Blank check-in/out times preserve existing timings. Blank cells never mark employees absent.
                  </li>
                </ul>
              </div>
            </div>
          )}

          {/* ========================================================
              STEP 2: SCAN RESULTS & RECONCILIATION
              ======================================================== */}
          {step === 2 && scanResult && (
            <div className="space-y-6">
              {/* Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-500">Rows in File</span>
                  <p className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-1">
                    {summary.rowsInFile}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40">
                  <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-400">
                    Ready to Apply
                  </span>
                  <p className="text-xl font-bold font-mono text-emerald-700 dark:text-emerald-400 mt-1">
                    {summary.readyToApplyCount}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40">
                  <span className="text-[10px] uppercase font-bold text-amber-700 dark:text-amber-400">
                    Manual Conflicts
                  </span>
                  <p className="text-xl font-bold font-mono text-amber-700 dark:text-amber-400 mt-1">
                    {summary.conflictCount}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/40">
                  <span className="text-[10px] uppercase font-bold text-blue-700 dark:text-blue-400">
                    New Records
                  </span>
                  <p className="text-xl font-bold font-mono text-blue-700 dark:text-blue-400 mt-1">
                    {summary.newCount}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-500">Unchanged</span>
                  <p className="text-xl font-bold font-mono text-slate-700 dark:text-slate-300 mt-1">
                    {summary.unchangedCount}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/40">
                  <span className="text-[10px] uppercase font-bold text-rose-700 dark:text-rose-400">
                    Not in System / Err
                  </span>
                  <p className="text-xl font-bold font-mono text-rose-700 dark:text-rose-400 mt-1">
                    {summary.notInSystemCount + summary.errorCount}
                  </p>
                </div>
              </div>

              {/* Sub-tabs Navigation */}
              <div className="flex items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 overflow-x-auto pb-0.5">
                <button
                  onClick={() => setActiveTab('ready')}
                  className={`pb-3 px-3 text-xs font-bold transition-all relative cursor-pointer whitespace-nowrap ${
                    activeTab === 'ready'
                      ? 'text-emerald-600 dark:text-emerald-400 border-b-2 border-emerald-600 dark:border-emerald-400'
                      : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                  }`}
                >
                  Ready to Apply ({summary.readyToApplyCount})
                </button>

                <button
                  onClick={() => setActiveTab('conflicts')}
                  className={`pb-3 px-3 text-xs font-bold transition-all relative cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    activeTab === 'conflicts'
                      ? 'text-amber-600 dark:text-amber-400 border-b-2 border-amber-600 dark:border-amber-400'
                      : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                  }`}
                >
                  <span>Manual Conflicts</span>
                  {summary.conflictCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300">
                      {summary.conflictCount}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => setActiveTab('new')}
                  className={`pb-3 px-3 text-xs font-bold transition-all relative cursor-pointer whitespace-nowrap ${
                    activeTab === 'new'
                      ? 'text-blue-600 dark:text-blue-400 border-b-2 border-blue-600 dark:border-blue-400'
                      : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                  }`}
                >
                  New Records ({summary.newCount})
                </button>

                <button
                  onClick={() => setActiveTab('unchanged')}
                  className={`pb-3 px-3 text-xs font-bold transition-all relative cursor-pointer whitespace-nowrap ${
                    activeTab === 'unchanged'
                      ? 'text-slate-800 dark:text-white border-b-2 border-slate-800 dark:border-white'
                      : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                  }`}
                >
                  Unchanged ({summary.unchangedCount})
                </button>

                <button
                  onClick={() => setActiveTab('notInSystem')}
                  className={`pb-3 px-3 text-xs font-bold transition-all relative cursor-pointer whitespace-nowrap ${
                    activeTab === 'notInSystem'
                      ? 'text-rose-600 dark:text-rose-400 border-b-2 border-rose-600 dark:border-rose-400'
                      : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                  }`}
                >
                  Not in System ({summary.notInSystemCount})
                </button>

                <button
                  onClick={() => setActiveTab('issues')}
                  className={`pb-3 px-3 text-xs font-bold transition-all relative cursor-pointer whitespace-nowrap ${
                    activeTab === 'issues'
                      ? 'text-red-600 dark:text-red-400 border-b-2 border-red-600 dark:border-red-400'
                      : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                  }`}
                >
                  Errors & Warnings ({scanResult?.issues?.length || 0})
                </button>
              </div>

              {/* TAB 1: READY TO APPLY */}
              {activeTab === 'ready' && (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40 text-xs text-emerald-900 dark:text-emerald-300 flex items-center justify-between">
                    <span>
                      These <strong>{scanResult.readyToApply.length} records</strong> pass all validation and will be created or updated upon confirmation.
                    </span>
                  </div>

                  <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
                    <div className="max-h-[360px] overflow-y-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 uppercase text-[10px] font-bold tracking-wider sticky top-0 z-10 border-b border-slate-200 dark:border-slate-800">
                          <tr>
                            <th className="py-2.5 px-3.5">Code</th>
                            <th className="py-2.5 px-3.5">Employee Name</th>
                            <th className="py-2.5 px-3.5">Date</th>
                            <th className="py-2.5 px-3.5">Current Status</th>
                            <th className="py-2.5 px-3.5">Uploaded Status</th>
                            <th className="py-2.5 px-3.5">Timings (In / Out)</th>
                            <th className="py-2.5 px-3.5">Classification</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                          {scanResult.readyToApply.map((r: any) => (
                            <tr key={r.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/40">
                              <td className="py-2.5 px-3.5 font-bold font-mono text-slate-900 dark:text-white">
                                {r.code}
                              </td>
                              <td className="py-2.5 px-3.5 text-slate-800 dark:text-slate-200">
                                {r.dbName || r.nameInFile || 'N/A'}
                              </td>
                              <td className="py-2.5 px-3.5 font-mono text-slate-600 dark:text-slate-400">
                                {r.date}
                              </td>
                              <td className="py-2.5 px-3.5">
                                {r.existingStatus ? (
                                  <span className="capitalize px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                    {r.existingStatus}
                                  </span>
                                ) : (
                                  <span className="text-slate-400 text-[11px]">None (New)</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3.5">
                                <span className="capitalize px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                                  {r.uploadedStatus}
                                </span>
                              </td>
                              <td className="py-2.5 px-3.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                                {r.proposedPunchIn || '--:--'} - {r.proposedPunchOut || '--:--'}
                              </td>
                              <td className="py-2.5 px-3.5">
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40">
                                  {r.classification === 'new_record' ? 'New Record' : 'Eligible Update'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: MANUAL CONFLICTS */}
              {activeTab === 'conflicts' && (
                <div className="space-y-3">
                  {/* Explanatory Priority Banner */}
                  <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
                    <div className="flex items-start gap-2.5">
                      <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">Manual Attendance Records Have Priority</p>
                        <p className="mt-0.5 text-[11px] text-amber-800/90 dark:text-amber-300/80 leading-relaxed">
                          By default, existing manually modified records are preserved. To overwrite a manual record with the spreadsheet value, explicitly select "Apply Uploaded".
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleBulkSetDecision('keep_manual')}
                        className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 hover:bg-amber-100/50 transition-colors cursor-pointer"
                      >
                        Keep All Manual (Default)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkSetDecision('apply_uploaded')}
                        className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white transition-colors cursor-pointer shadow-2xs"
                      >
                        Apply All Uploaded
                      </button>
                    </div>
                  </div>

                  {scanResult.manualConflicts.length === 0 ? (
                    <div className="py-12 text-center text-xs text-slate-500">
                      No manual attendance conflicts detected in this spreadsheet upload.
                    </div>
                  ) : (
                    <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
                      <div className="max-h-[360px] overflow-y-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 uppercase text-[10px] font-bold tracking-wider sticky top-0 z-10 border-b border-slate-200 dark:border-slate-800">
                            <tr>
                              <th className="py-2.5 px-3.5">Code</th>
                              <th className="py-2.5 px-3.5">Employee Name</th>
                              <th className="py-2.5 px-3.5">Date</th>
                              <th className="py-2.5 px-3.5">Existing (Manual)</th>
                              <th className="py-2.5 px-3.5">Uploaded Value</th>
                              <th className="py-2.5 px-3.5">Resolution Decision</th>
                              <th className="py-2.5 px-3.5">Modifier & Note</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                            {scanResult.manualConflicts.map((r: any) => {
                              const decision = overrideDecisions[r.id] || 'keep_manual';
                              const isOverriding = decision === 'apply_uploaded';

                              return (
                                <tr
                                  key={r.id}
                                  className={`transition-colors ${
                                    isOverriding
                                      ? 'bg-amber-50/40 dark:bg-amber-950/20'
                                      : 'hover:bg-slate-50/50 dark:hover:bg-slate-900/40'
                                  }`}
                                >
                                  <td className="py-2.5 px-3.5 font-bold font-mono text-slate-900 dark:text-white">
                                    {r.code}
                                  </td>
                                  <td className="py-2.5 px-3.5 text-slate-800 dark:text-slate-200">
                                    {r.dbName || r.nameInFile || 'N/A'}
                                  </td>
                                  <td className="py-2.5 px-3.5 font-mono text-slate-600 dark:text-slate-400">
                                    {r.date}
                                  </td>
                                  <td className="py-2.5 px-3.5">
                                    <div className="flex items-center gap-1.5">
                                      <span className="capitalize px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700/60">
                                        {r.existingStatus}
                                      </span>
                                      <span className="text-[10px] text-amber-700 dark:text-amber-400 font-semibold">
                                        (Manual)
                                      </span>
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3.5">
                                    <span className="capitalize px-2 py-0.5 rounded text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                      {r.uploadedStatus}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3.5">
                                    <div className="inline-flex rounded-xl p-0.5 border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
                                      <button
                                        type="button"
                                        onClick={() => handleToggleDecision(r.id, 'keep_manual')}
                                        className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                                          !isOverriding
                                            ? 'bg-white dark:bg-slate-800 text-amber-700 dark:text-amber-300 shadow-2xs'
                                            : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                                        }`}
                                      >
                                        Keep Manual
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleToggleDecision(r.id, 'apply_uploaded')}
                                        className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                                          isOverriding
                                            ? 'bg-amber-600 text-white shadow-2xs'
                                            : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                                        }`}
                                      >
                                        Apply Uploaded
                                      </button>
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3.5 text-[11px] text-slate-500 dark:text-slate-400 max-w-xs truncate" title={r.reason}>
                                    {r.manualModifiedByName ? `By ${r.manualModifiedByName}: ` : ''}
                                    {r.manualRemarks || r.reason}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: NEW RECORDS */}
              {activeTab === 'new' && (
                <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
                  <div className="max-h-[360px] overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 uppercase text-[10px] font-bold tracking-wider sticky top-0 z-10 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2.5 px-3.5">Code</th>
                          <th className="py-2.5 px-3.5">Employee Name</th>
                          <th className="py-2.5 px-3.5">Date</th>
                          <th className="py-2.5 px-3.5">Proposed Status</th>
                          <th className="py-2.5 px-3.5">Timings (In / Out)</th>
                          <th className="py-2.5 px-3.5">Working Hours</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                        {scanResult.newRecords.map((r: any) => (
                          <tr key={r.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/40">
                            <td className="py-2.5 px-3.5 font-bold font-mono text-slate-900 dark:text-white">
                              {r.code}
                            </td>
                            <td className="py-2.5 px-3.5 text-slate-800 dark:text-slate-200">
                              {r.dbName || r.nameInFile || 'N/A'}
                            </td>
                            <td className="py-2.5 px-3.5 font-mono text-slate-600 dark:text-slate-400">
                              {r.date}
                            </td>
                            <td className="py-2.5 px-3.5">
                              <span className="capitalize px-2 py-0.5 rounded text-[11px] font-bold bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                                {r.uploadedStatus}
                              </span>
                            </td>
                            <td className="py-2.5 px-3.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                              {r.proposedPunchIn || '--:--'} - {r.proposedPunchOut || '--:--'}
                            </td>
                            <td className="py-2.5 px-3.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                              {r.proposedWorkingHours}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 4: UNCHANGED */}
              {activeTab === 'unchanged' && (
                <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
                  <div className="max-h-[360px] overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 uppercase text-[10px] font-bold tracking-wider sticky top-0 z-10 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2.5 px-3.5">Code</th>
                          <th className="py-2.5 px-3.5">Employee Name</th>
                          <th className="py-2.5 px-3.5">Date</th>
                          <th className="py-2.5 px-3.5">Status</th>
                          <th className="py-2.5 px-3.5">Reason</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                        {scanResult.unchangedRecords.map((r: any) => (
                          <tr key={r.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/40">
                            <td className="py-2.5 px-3.5 font-bold font-mono text-slate-900 dark:text-white">
                              {r.code}
                            </td>
                            <td className="py-2.5 px-3.5 text-slate-800 dark:text-slate-200">
                              {r.dbName || r.nameInFile || 'N/A'}
                            </td>
                            <td className="py-2.5 px-3.5 font-mono text-slate-600 dark:text-slate-400">
                              {r.date}
                            </td>
                            <td className="py-2.5 px-3.5">
                              <span className="capitalize px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                {r.uploadedStatus}
                              </span>
                            </td>
                            <td className="py-2.5 px-3.5 text-[11px] text-slate-500">
                              {r.reason}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 5: NOT IN SYSTEM */}
              {activeTab === 'notInSystem' && (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 text-xs text-rose-900 dark:text-rose-200">
                    <p className="font-bold">Unmatched Employee Codes</p>
                    <p className="mt-0.5 text-[11px] text-rose-800/90 dark:text-rose-300/80">
                      These employee codes in your spreadsheet do not correspond to any registered employee in HRMS. They will be skipped automatically.
                    </p>
                  </div>

                  <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
                    <div className="max-h-[360px] overflow-y-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 uppercase text-[10px] font-bold tracking-wider sticky top-0 z-10 border-b border-slate-200 dark:border-slate-800">
                          <tr>
                            <th className="py-2.5 px-3.5">Sheet</th>
                            <th className="py-2.5 px-3.5">Row</th>
                            <th className="py-2.5 px-3.5">Code in File</th>
                            <th className="py-2.5 px-3.5">Name in File</th>
                            <th className="py-2.5 px-3.5">Date</th>
                            <th className="py-2.5 px-3.5">Status in File</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                          {scanResult.notInSystem.map((r: any) => (
                            <tr key={r.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/40">
                              <td className="py-2.5 px-3.5 text-slate-500">{r.sheet}</td>
                              <td className="py-2.5 px-3.5 font-mono text-slate-500">{r.rowNumber}</td>
                              <td className="py-2.5 px-3.5 font-bold font-mono text-rose-600 dark:text-rose-400">
                                {r.code}
                              </td>
                              <td className="py-2.5 px-3.5 text-slate-800 dark:text-slate-200">
                                {r.nameInFile || 'N/A'}
                              </td>
                              <td className="py-2.5 px-3.5 font-mono text-slate-600 dark:text-slate-400">
                                {r.date}
                              </td>
                              <td className="py-2.5 px-3.5 capitalize">{r.uploadedStatus}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 6: ERRORS & WARNINGS */}
              {activeTab === 'issues' && (
                <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
                  <div className="max-h-[360px] overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 uppercase text-[10px] font-bold tracking-wider sticky top-0 z-10 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2.5 px-3.5">Severity</th>
                          <th className="py-2.5 px-3.5">Sheet</th>
                          <th className="py-2.5 px-3.5">Row</th>
                          <th className="py-2.5 px-3.5">Code</th>
                          <th className="py-2.5 px-3.5">Date</th>
                          <th className="py-2.5 px-3.5">Issue Description</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                        {(scanResult.issues || []).map((iss: any, idx: number) => (
                          <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/40">
                            <td className="py-2.5 px-3.5">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                  iss.severity === 'error'
                                    ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                                    : 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                                }`}
                              >
                                {iss.severity}
                              </span>
                            </td>
                            <td className="py-2.5 px-3.5 text-slate-500">{iss.sheet}</td>
                            <td className="py-2.5 px-3.5 font-mono text-slate-500">{iss.rowNumber}</td>
                            <td className="py-2.5 px-3.5 font-mono font-bold text-slate-900 dark:text-white">
                              {iss.code}
                            </td>
                            <td className="py-2.5 px-3.5 font-mono text-slate-600 dark:text-slate-400">
                              {iss.date}
                            </td>
                            <td className="py-2.5 px-3.5 text-slate-800 dark:text-slate-200 font-normal">
                              {iss.message}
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

          {/* ========================================================
              STEP 3: COMPLETION SUMMARY
              ======================================================== */}
          {step === 3 && applyResult && (
            <div className="py-6 text-center space-y-6">
              <div className="w-16 h-16 rounded-3xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-sm">
                <Check className="w-8 h-8 stroke-[3]" />
              </div>

              <div className="space-y-1">
                <h3 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                  Bulk Attendance Import Completed!
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  {applyResult.message}
                </p>
              </div>

              {/* Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 max-w-3xl mx-auto text-left">
                <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40">
                  <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-400">
                    Records Created
                  </span>
                  <p className="text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-400 mt-1">
                    {applyResult.newCount}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/40">
                  <span className="text-[10px] uppercase font-bold text-blue-700 dark:text-blue-400">
                    Records Updated
                  </span>
                  <p className="text-2xl font-bold font-mono text-blue-700 dark:text-blue-400 mt-1">
                    {applyResult.updateCount}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40">
                  <span className="text-[10px] uppercase font-bold text-amber-700 dark:text-amber-400">
                    Manual Preserved
                  </span>
                  <p className="text-2xl font-bold font-mono text-amber-700 dark:text-amber-400 mt-1">
                    {applyResult.manualPreservedCount}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800/40">
                  <span className="text-[10px] uppercase font-bold text-purple-700 dark:text-purple-400">
                    Manual Overridden
                  </span>
                  <p className="text-2xl font-bold font-mono text-purple-700 dark:text-purple-400 mt-1">
                    {applyResult.manualOverriddenCount}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-500">
                    Unchanged / Skipped
                  </span>
                  <p className="text-2xl font-bold font-mono text-slate-700 dark:text-slate-300 mt-1">
                    {applyResult.unchangedCount + applyResult.skippedCount}
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-center gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => handleDownloadReport('xlsx')}
                  disabled={isDownloadingReport}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 transition-colors flex items-center gap-2 cursor-pointer"
                >
                  {isDownloadingReport ? <InlineLoader size="xs" /> : <Download className="w-4 h-4" />}
                  <span>Download Excel Execution Report</span>
                </button>

                <button
                  type="button"
                  onClick={handleClose}
                  className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold transition-colors cursor-pointer shadow-sm"
                >
                  Return to Attendance
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Controls */}
        {step !== 3 && (
          <div className="px-6 py-4 border-t border-slate-100 dark:border-white/5 bg-slate-50/50 dark:bg-[#15171C] flex items-center justify-between shrink-0">
            <div>
              {step === 2 && (
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  disabled={isApplying}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800 flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Upload</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleClose}
                disabled={isScanning || isApplying}
                className="px-4 py-2 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>

              {step === 1 ? (
                <button
                  type="button"
                  onClick={handleUploadAndScan}
                  disabled={!selectedFile || isScanning}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-2"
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
                  disabled={isApplying || totalEligibleChanges === 0}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-2"
                >
                  {isApplying ? (
                    <ButtonLoader text="Applying Changes to Database..." />
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Confirm & Apply ({totalEligibleChanges})</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

