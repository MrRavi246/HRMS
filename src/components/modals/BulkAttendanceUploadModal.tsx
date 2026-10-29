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
} from 'lucide-react';
import { bulkAttendanceService } from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';
import { ButtonLoader, InlineLoader } from '../common/Loader';

export interface BulkAttendanceUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

type ConflictPolicy = 'protect_manual' | 'review_manual' | 'overwrite_manual';

export const BulkAttendanceUploadModal: React.FC<BulkAttendanceUploadModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { showToast } = useHRMS();

  // Step state: 1 = upload & config, 2 = review scan result, 3 = completion summary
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
  const [activeTab, setActiveTab] = useState<'matched' | 'conflicts' | 'notInSystem' | 'issues'>('matched');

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
    const ready = scanResult.summary?.readyToApplyCount ?? (scanResult.readyToApply?.length || 0);
    return ready + explicitlyOverriddenCount;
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
      const blob = await bulkAttendanceService.downloadTemplate();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'cmk_bulk_attendance_template.xlsx';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      showToast('Attendance Excel template downloaded successfully.');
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

      const res = await bulkAttendanceService.scan(selectedFile, policy);
      if (res.data) {
        setScanResult(res.data);

        // Initialize override decisions based on policy
        const initialDecisions: Record<string, 'keep_manual' | 'apply_uploaded'> = {};
        const defaultChoice = policy === 'overwrite_manual' ? 'apply_uploaded' : 'keep_manual';
        if (res.data.manualConflicts) {
          res.data.manualConflicts.forEach((r: any) => {
            initialDecisions[r.id] = defaultChoice;
          });
        }
        setOverrideDecisions(initialDecisions);

        // Auto-select most relevant tab
        if (res.data.summary.conflictCount > 0) {
          setActiveTab('conflicts');
        } else if (res.data.summary.readyToApplyCount > 0) {
          setActiveTab('matched');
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

  const handleToggleDecision = (rowId: string, decision: 'keep_manual' | 'apply_uploaded') => {
    setOverrideDecisions((prev) => ({
      ...prev,
      [rowId]: decision,
    }));
  };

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
      a.download = `bulk_attendance_execution_report.${format}`;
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-5xl max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-[#15171C] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bulk-attendance-modal-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 id="bulk-attendance-modal-title" className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Bulk Attendance Upload</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold uppercase tracking-wider">
                  Daily Attendance
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 font-medium">
                  {step === 1 ? 'Step 1: Upload & Config' : step === 2 ? 'Step 2: Scan & Reconcile' : 'Step 3: Completion Summary'}
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {step === 1
                  ? 'Upload Excel/CSV file with Daily Attendance statuses, punch timings & notes for workforce.'
                  : step === 2
                  ? `Parsed ${summary.rowsInFile} rows against workforce database.`
                  : 'Bulk attendance operation complete. Database records synchronized.'}
              </p>
            </div>
          </div>

          <button
            onClick={handleClose}
            disabled={isScanning || isApplying}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
            title="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Error Banner */}
        {errorMessage && (
          <div className="mx-6 mt-4 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 flex items-start gap-3 text-xs text-red-800 dark:text-red-300 shrink-0">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
            <div className="flex-1">
              <p className="font-semibold">Unable to proceed</p>
              <p className="mt-0.5">{errorMessage}</p>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-red-500 hover:text-red-700 dark:hover:text-red-300 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* ========================================================
              STEP 1: UPLOAD & CONFIGURATION
              ======================================================== */}
          {step === 1 && (
            <div className="space-y-6">
              {/* Conflict Policy Mode Selection - 3 Clean Cards */}
              <div className="space-y-3">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Manual Attendance Conflict Policy
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {/* Option 1: Protect Manual Overrides */}
                  <label
                    className={`relative flex flex-col p-4 rounded-xl border cursor-pointer transition-all ${
                      policy === 'protect_manual'
                        ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/20 dark:border-blue-500 shadow-xs ring-1 ring-blue-600/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/40'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2 font-bold text-xs text-slate-900 dark:text-white">
                        <ShieldCheck className="w-4 h-4 text-blue-600" />
                        <span>Protect Manual Overrides</span>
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
                      Manual entries created or edited by an admin take priority. Preserved by default without accidental overwriting. Recommended.
                    </span>
                  </label>

                  {/* Option 2: Review Each Conflict */}
                  <label
                    className={`relative flex flex-col p-4 rounded-xl border cursor-pointer transition-all ${
                      policy === 'review_manual'
                        ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/20 dark:border-blue-500 shadow-xs ring-1 ring-blue-600/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/40'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2 font-bold text-xs text-slate-900 dark:text-white">
                        <Clock className="w-4 h-4 text-blue-600" />
                        <span>Review & Select Overrides</span>
                      </div>
                      <input
                        type="radio"
                        name="conflict_policy"
                        value="review_manual"
                        checked={policy === 'review_manual'}
                        onChange={() => setPolicy('review_manual')}
                        className="text-blue-600 focus:ring-blue-500"
                      />
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      Flags all manual conflicts during preview, allowing an administrator to inspect before-and-after values and explicitly confirm row-by-row overrides.
                    </span>
                  </label>

                  {/* Option 3: Overwrite with Audit */}
                  <label
                    className={`relative flex flex-col p-4 rounded-xl border cursor-pointer transition-all ${
                      policy === 'overwrite_manual'
                        ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-950/20 dark:border-amber-500 shadow-xs ring-1 ring-amber-500/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900/40'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2 font-bold text-xs text-slate-900 dark:text-white">
                        <Layers className="w-4 h-4 text-amber-600" />
                        <span>Overwrite with Audit</span>
                      </div>
                      <input
                        type="radio"
                        name="conflict_policy"
                        value="overwrite_manual"
                        checked={policy === 'overwrite_manual'}
                        onChange={() => setPolicy('overwrite_manual')}
                        className="text-amber-600 focus:ring-amber-500"
                      />
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      Pre-selects file values for all matched rows while recording an immutable enterprise audit trail of previous manual edits.
                    </span>
                  </label>
                </div>

                {/* Overwrite Warning Box */}
                {policy === 'overwrite_manual' && (
                  <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200 animate-in fade-in duration-200">
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">Manual Record Overwrite Mode</p>
                      <p className="mt-0.5 text-[11px] text-amber-800/90 dark:text-amber-300/80 leading-relaxed">
                        Selecting "Overwrite with Audit" will pre-select uploaded spreadsheet values over existing manually approved records.
                        All previous manual modifications will be preserved in enterprise audit logs.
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
                    <strong className="text-slate-800 dark:text-slate-200">Matching:</strong> Employees are matched strictly by <code>Employee Code</code>. Names are not overwritten.
                  </li>
                  <li>
                    <strong className="text-slate-800 dark:text-slate-200">Date Format:</strong> Accepts standard dates (<code>YYYY-MM-DD</code> or <code>DD/MM/YYYY</code>). Future dates are prohibited.
                  </li>
                  <li>
                    <strong className="text-slate-800 dark:text-slate-200">Statuses:</strong> Permitted values: <code>Present, Absent, Half Day, Late, On Leave, Holiday, Weekly Off</code>.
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
              {/* Summary KPI Cards - Exact CTC 5-Card Layout */}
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
                    {summary.readyToApplyCount}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40">
                  <span className="text-[10px] uppercase font-bold text-amber-700 dark:text-amber-400">
                    Manual Conflicts
                  </span>
                  <p className="text-xl font-bold font-mono text-amber-700 dark:text-amber-400 mt-1">
                    {summary.conflictCount}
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
                    Matched ({summary.readyToApplyCount})
                  </button>

                  <button
                    onClick={() => setActiveTab('conflicts')}
                    className={`pb-3 px-3 text-xs font-bold transition-all relative cursor-pointer ${
                      activeTab === 'conflicts'
                        ? 'text-amber-600 dark:text-amber-400 border-b-2 border-amber-600 dark:border-amber-400'
                        : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                    }`}
                  >
                    Manual Conflicts ({summary.conflictCount})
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
              </div>

              {/* TAB 1: MATCHED RECORDS */}
              {activeTab === 'matched' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>These records matched valid employees and will be updated upon confirmation.</span>
                    <span className="font-semibold text-emerald-600">
                      Mode: {policy === 'protect_manual' ? 'Protect Manual' : policy === 'review_manual' ? 'Review Conflicts' : 'Overwrite with Audit'}
                    </span>
                  </div>

                  <div className="max-h-80 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-900 sticky top-0 z-10 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase font-bold text-slate-500">
                        <tr>
                          <th className="py-2.5 px-3">Code</th>
                          <th className="py-2.5 px-3">Employee Name</th>
                          <th className="py-2.5 px-3">Date</th>
                          <th className="py-2.5 px-3">Current Status</th>
                          <th className="py-2.5 px-3">Uploaded Status</th>
                          <th className="py-2.5 px-3">Timings (In / Out)</th>
                          <th className="py-2.5 px-3">Type</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {scanResult.readyToApply.map((r: any) => (
                          <tr key={r.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors">
                            <td className="py-2 px-3 font-mono font-bold text-slate-900 dark:text-white">
                              {r.code}
                            </td>
                            <td className="py-2 px-3">
                              <p className="font-medium text-slate-900 dark:text-white">{r.dbName || r.nameInFile || '—'}</p>
                              {r.nameInFile && r.dbName && r.nameInFile !== r.dbName && (
                                <p className="text-[10px] text-amber-600">File: {r.nameInFile}</p>
                              )}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-400">
                              {r.date}
                            </td>
                            <td className="py-2 px-3">
                              {r.existingStatus ? (
                                <span className="capitalize px-1.5 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                  {r.existingStatus}
                                </span>
                              ) : (
                                <span className="text-slate-400 text-[11px]">None (New)</span>
                              )}
                            </td>
                            <td className="py-2 px-3">
                              <span className="capitalize px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40">
                                {r.uploadedStatus}
                              </span>
                            </td>
                            <td className="py-2 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                              {r.proposedPunchIn || '--:--'} - {r.proposedPunchOut || '--:--'}
                            </td>
                            <td className="py-2 px-3">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40">
                                {r.classification === 'new_record' ? 'New Record' : 'Update'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 2: MANUAL CONFLICTS */}
              {activeTab === 'conflicts' && (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">Note: Manual Attendance Records Have Priority</p>
                        <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5">
                          By default, existing manual records are preserved. Select "Apply Uploaded" on any row you explicitly want to override.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleBulkSetDecision('keep_manual')}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 hover:bg-amber-100/50 transition-colors cursor-pointer"
                      >
                        Keep All Manual (Default)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkSetDecision('apply_uploaded')}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white transition-colors cursor-pointer shadow-2xs"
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
                    <div className="max-h-80 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 dark:bg-slate-900 sticky top-0 z-10 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase font-bold text-slate-500">
                          <tr>
                            <th className="py-2.5 px-3">Sheet</th>
                            <th className="py-2.5 px-3">Row</th>
                            <th className="py-2.5 px-3">Code</th>
                            <th className="py-2.5 px-3">Employee Name</th>
                            <th className="py-2.5 px-3">Date</th>
                            <th className="py-2.5 px-3">Existing (Manual)</th>
                            <th className="py-2.5 px-3">Uploaded Value</th>
                            <th className="py-2.5 px-3">Decision</th>
                            <th className="py-2.5 px-3">Modifier / Note</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {scanResult.manualConflicts.map((r: any) => {
                            const decision = overrideDecisions[r.id] || 'keep_manual';
                            const isOverriding = decision === 'apply_uploaded';

                            return (
                              <tr
                                key={r.id}
                                className={`transition-colors ${
                                  isOverriding
                                    ? 'bg-amber-50/40 dark:bg-amber-950/20'
                                    : 'hover:bg-slate-50/50 dark:hover:bg-slate-900/30'
                                }`}
                              >
                                <td className="py-2 px-3 text-slate-500 font-medium">{r.sheet || 'Sheet1'}</td>
                                <td className="py-2 px-3 font-mono text-slate-500">{r.rowNumber}</td>
                                <td className="py-2 px-3 font-mono font-bold text-slate-900 dark:text-white">
                                  {r.code}
                                </td>
                                <td className="py-2 px-3 text-slate-900 dark:text-white font-medium">
                                  {r.dbName || r.nameInFile || '—'}
                                </td>
                                <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-400">
                                  {r.date}
                                </td>
                                <td className="py-2 px-3">
                                  <div className="flex items-center gap-1.5">
                                    <span className="capitalize px-1.5 py-0.5 rounded text-[11px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700/60">
                                      {r.existingStatus}
                                    </span>
                                    <span className="text-[10px] text-amber-700 dark:text-amber-400 font-semibold">
                                      (Manual)
                                    </span>
                                  </div>
                                </td>
                                <td className="py-2 px-3">
                                  <span className="capitalize px-1.5 py-0.5 rounded text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                    {r.uploadedStatus}
                                  </span>
                                </td>
                                <td className="py-2 px-3">
                                  <div className="inline-flex rounded-lg p-0.5 border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleDecision(r.id, 'keep_manual')}
                                      className={`px-2 py-0.5 text-[11px] font-bold rounded transition-all cursor-pointer ${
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
                                      className={`px-2 py-0.5 text-[11px] font-bold rounded transition-all cursor-pointer ${
                                        isOverriding
                                          ? 'bg-amber-600 text-white shadow-2xs'
                                          : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                                      }`}
                                    >
                                      Apply Uploaded
                                    </button>
                                  </div>
                                </td>
                                <td className="py-2 px-3 text-[11px] text-slate-500 dark:text-slate-400 max-w-xs truncate" title={r.reason}>
                                  {r.manualModifiedByName ? `By ${r.manualModifiedByName}: ` : ''}
                                  {r.manualRemarks || r.reason}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: NOT IN SYSTEM */}
              {activeTab === 'notInSystem' && (
                <div className="space-y-2">
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/40 text-xs text-rose-900 dark:text-rose-200">
                    <p className="font-semibold">Unmatched file records</p>
                    <p className="text-[11px] text-rose-800 dark:text-rose-300 mt-0.5">
                      These employee codes in your spreadsheet do not correspond to any registered employee in HRMS. They will be skipped.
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
                          <th className="py-2.5 px-3">Date</th>
                          <th className="py-2.5 px-3">Status in File</th>
                          <th className="py-2.5 px-3">Reason</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {scanResult.notInSystem.map((r: any, idx: number) => (
                          <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors">
                            <td className="py-2 px-3 text-slate-500 font-medium">{r.sheet || 'Sheet1'}</td>
                            <td className="py-2 px-3 font-mono text-slate-500">{r.rowNumber}</td>
                            <td className="py-2 px-3 font-mono font-bold text-rose-600 dark:text-rose-400">
                              {r.code}
                            </td>
                            <td className="py-2 px-3 text-slate-800 dark:text-slate-200">
                              {r.nameInFile || '—'}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-500">{r.date}</td>
                            <td className="py-2 px-3 font-medium text-slate-600 dark:text-slate-400">
                              {r.uploadedStatus}
                            </td>
                            <td className="py-2 px-3 text-rose-600 dark:text-rose-400 text-[11px]">
                              {r.reason}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 4: ISSUES & ERRORS */}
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
                        {scanResult.issues?.map((issue: any, idx: number) => (
                          <tr
                            key={idx}
                            className={`transition-colors ${
                              issue.severity === 'error'
                                ? 'bg-red-50/30 dark:bg-red-950/10'
                                : 'bg-amber-50/20 dark:bg-amber-950/10'
                            }`}
                          >
                            <td className="py-2 px-3">
                              {issue.severity === 'error' ? (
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
                            <td className="py-2 px-3 font-mono text-slate-500">{issue.rowNumber || issue.row}</td>
                            <td className="py-2 px-3 font-mono font-bold text-slate-900 dark:text-white">
                              {issue.code || '—'}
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

          {/* ========================================================
              STEP 3: COMPLETION SUMMARY
              ======================================================== */}
          {step === 3 && applyResult && (
            <div className="space-y-6 py-4">
              <div className="text-center space-y-2">
                <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-sm">
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Bulk Attendance Applied Successfully
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  {applyResult.message || 'All eligible attendance records have been synchronized with the database.'}
                </p>
              </div>

              {/* Operation Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40">
                  <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-400">
                    Records Created
                  </span>
                  <p className="text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-400 mt-1">
                    {applyResult.newCount}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/40">
                  <span className="text-[10px] uppercase font-bold text-blue-700 dark:text-blue-400">
                    Records Updated
                  </span>
                  <p className="text-2xl font-bold font-mono text-blue-700 dark:text-blue-400 mt-1">
                    {applyResult.updateCount}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40">
                  <span className="text-[10px] uppercase font-bold text-amber-700 dark:text-amber-400">
                    Manual Preserved
                  </span>
                  <p className="text-2xl font-bold font-mono text-amber-700 dark:text-amber-400 mt-1">
                    {applyResult.manualPreservedCount}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800/40">
                  <span className="text-[10px] uppercase font-bold text-purple-700 dark:text-purple-400">
                    Manual Overridden
                  </span>
                  <p className="text-2xl font-bold font-mono text-purple-700 dark:text-purple-400 mt-1">
                    {applyResult.manualOverriddenCount}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-500">
                    Unchanged / Skipped
                  </span>
                  <p className="text-2xl font-bold font-mono text-slate-700 dark:text-slate-300 mt-1">
                    {applyResult.unchangedCount + applyResult.skippedCount}
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleDownloadReport('xlsx')}
                  disabled={isDownloadingReport}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors flex items-center gap-2 cursor-pointer"
                >
                  {isDownloadingReport ? <InlineLoader size="xs" /> : <Download className="w-4 h-4" />}
                  <span>Download Excel Execution Report</span>
                </button>

                <button
                  type="button"
                  onClick={handleClose}
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold transition-colors cursor-pointer shadow-sm"
                >
                  Return to Attendance
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Controls */}
        {step !== 3 && (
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
                  disabled={totalEligibleChanges === 0 || isApplying}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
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
