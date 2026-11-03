import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  FileText,
  Upload,
  Download,
  Eye,
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  RefreshCw,
  Trash2,
  Filter,
  Search,
  Plus,
  ShieldCheck,
  Calendar,
  Hash,
  ZoomIn,
  ZoomOut,
  RotateCw,
  X,
  ExternalLink,
  ChevronRight,
  ShieldAlert,
  Info,
  Check,
  FileCheck,
} from 'lucide-react';
import { employeeDocumentService } from '../../services/employeeDocumentService';
import {
  DocumentType,
  EmployeeDocument,
  MandatoryChecklistItem,
  DocumentMetrics,
} from '../../types/documents';
import { formatDate } from '../../utils/formatters';
import { SectionLoader, InlineLoader } from '../common/Loader';
import { useHRMS } from '../../context/HRMSContext';

interface DocumentsManagerProps {
  employeeId?: string;
  employeeName?: string;
  isHrView?: boolean;
  onDossierStatsChange?: (stats: { uploaded: number; total: number; percentage: number }) => void;
}

const REJECTION_PRESETS = [
  'Blurred, illegible, or low-resolution image',
  'Document is expired or near expiry date',
  'Name or details do not match official HRMS profile',
  'Incorrect document number entered',
  'Incomplete document / edges or pages cut off',
  'Unsupported or corrupted document format',
];

export const DocumentsManager: React.FC<DocumentsManagerProps> = ({
  employeeId = 'me',
  employeeName,
  isHrView = false,
  onDossierStatsChange,
}) => {
  const { showToast } = useHRMS();

  // Data States
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [documents, setDocuments] = useState<EmployeeDocument[]>([]);
  const [mandatoryChecklist, setMandatoryChecklist] = useState<MandatoryChecklistItem[]>([]);
  const [metrics, setMetrics] = useState<DocumentMetrics>({
    totalDocuments: 0,
    verifiedDocuments: 0,
    pendingDocuments: 0,
    rejectedDocuments: 0,
    expiredDocuments: 0,
    expiringSoonDocuments: 0,
    mandatoryUploaded: 0,
    mandatoryTotal: 0,
    completionPercentage: 0,
  });
  const [documentTypes, setDocumentTypes] = useState<DocumentType[]>([]);

  // Filter States
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [expiryFilter, setExpiryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [isReplaceModalOpen, setIsReplaceModalOpen] = useState<boolean>(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState<boolean>(false);
  const [previewDoc, setPreviewDoc] = useState<EmployeeDocument | null>(null);
  const [selectedDocForAction, setSelectedDocForAction] = useState<EmployeeDocument | null>(null);

  // Upload Form State
  const [uploadTypeId, setUploadTypeId] = useState<string>('');
  const [uploadTitle, setUploadTitle] = useState<string>('');
  const [uploadDocNumber, setUploadDocNumber] = useState<string>('');
  const [uploadIssueDate, setUploadIssueDate] = useState<string>('');
  const [uploadExpiryDate, setUploadExpiryDate] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Reject Form State
  const [rejectionReason, setRejectionReason] = useState<string>('');

  // Image Viewer Transform States
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [rotationDegree, setRotationDegree] = useState<number>(0);

  // Fetch Documents
  const fetchDocuments = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await employeeDocumentService.getDocuments(employeeId, {
        status: statusFilter !== 'all' ? statusFilter : undefined,
        typeId: typeFilter !== 'all' ? typeFilter : undefined,
        expiring: expiryFilter !== 'all' ? expiryFilter : undefined,
      });

      if (res.success && res.data) {
        setDocuments(res.data.documents || []);
        setMandatoryChecklist(res.data.mandatoryChecklist || []);
        setMetrics(res.data.metrics);

        if (onDossierStatsChange && res.data.metrics) {
          onDossierStatsChange({
            uploaded: res.data.metrics.mandatoryUploaded,
            total: res.data.metrics.mandatoryTotal,
            percentage: res.data.metrics.completionPercentage,
          });
        }
      }
    } catch (err: any) {
      console.warn('Failed to load documents:', err);
    } finally {
      setIsLoading(false);
    }
  }, [employeeId, statusFilter, typeFilter, expiryFilter, onDossierStatsChange]);

  // Fetch Master Document Types
  const fetchDocumentTypes = useCallback(async () => {
    try {
      const res = await employeeDocumentService.getDocumentTypes();
      if (res.success && Array.isArray(res.data)) {
        setDocumentTypes(res.data);
      }
    } catch (err) {
      console.warn('Failed to fetch document types:', err);
    }
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  useEffect(() => {
    fetchDocumentTypes();
  }, [fetchDocumentTypes]);

  // Selected Type Flags Helper
  const selectedTypeObj = useMemo(() => {
    return documentTypes.find((t) => t.id === uploadTypeId);
  }, [documentTypes, uploadTypeId]);

  // Format 12-hour AM/PM datetime
  const format12Hour = (isoString?: string | null) => {
    if (!isoString) return '—';
    try {
      const d = new Date(isoString);
      const datePart = formatDate(d, 'standard');
      const timePart = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
      return `${datePart}, ${timePart}`;
    } catch {
      return isoString;
    }
  };

  // Filtered Documents
  const filteredDocuments = useMemo(() => {
    return documents.filter((doc) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchTitle = doc.title.toLowerCase().includes(q);
        const matchType = doc.documentTypeName.toLowerCase().includes(q);
        const matchNumber = doc.documentNumber?.toLowerCase().includes(q);
        const matchFile = doc.originalName.toLowerCase().includes(q);
        if (!matchTitle && !matchType && !matchNumber && !matchFile) return false;
      }
      return true;
    });
  }, [documents, searchQuery]);

  // Open Upload Modal
  const handleOpenUpload = (defaultTypeId?: string) => {
    const initialType = defaultTypeId || (documentTypes.length > 0 ? documentTypes[0].id : '');
    const typeObj = documentTypes.find((t) => t.id === initialType);

    setUploadTypeId(initialType);
    setUploadTitle(typeObj ? typeObj.name : '');
    setUploadDocNumber('');
    setUploadIssueDate('');
    setUploadExpiryDate('');
    setSelectedFile(null);
    setUploadProgress(0);
    setFormError(null);
    setIsUploadModalOpen(true);
  };

  // Open Replace Modal
  const handleOpenReplace = (doc: EmployeeDocument) => {
    setSelectedDocForAction(doc);
    setUploadTypeId(doc.documentTypeId);
    setUploadTitle(doc.title);
    setUploadDocNumber(doc.documentNumber || '');
    setUploadIssueDate(doc.issueDate || '');
    setUploadExpiryDate(doc.expiryDate || '');
    setSelectedFile(null);
    setUploadProgress(0);
    setFormError(null);
    setIsReplaceModalOpen(true);
  };

  // Handle File Input Selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check size limit: 5MB
    if (file.size > 5 * 1024 * 1024) {
      setFormError('File size exceeds 5MB limit. Please choose a smaller file.');
      setSelectedFile(null);
      return;
    }

    setFormError(null);
    setSelectedFile(file);
  };

  // Submit Upload
  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadTypeId) {
      setFormError('Please select a document type.');
      return;
    }
    if (!selectedFile) {
      setFormError('Please select a file to upload.');
      return;
    }

    setIsSubmitting(true);
    setFormError(null);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('documentTypeId', uploadTypeId);
      formData.append('title', uploadTitle || selectedTypeObj?.name || 'Document');
      if (uploadDocNumber.trim()) formData.append('documentNumber', uploadDocNumber.trim());
      if (uploadIssueDate) formData.append('issueDate', uploadIssueDate);
      if (uploadExpiryDate) formData.append('expiryDate', uploadExpiryDate);

      const res = await employeeDocumentService.uploadDocument(employeeId, formData, (percent) => {
        setUploadProgress(percent);
      });

      if (res.success) {
        showToast('✓ Document uploaded successfully and archived securely.');
        setIsUploadModalOpen(false);
        fetchDocuments();
      } else {
        setFormError(res.message || 'Failed to upload document.');
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Upload failed.';
      setFormError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit Replace
  const handleReplaceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDocForAction) return;

    setIsSubmitting(true);
    setFormError(null);

    try {
      const formData = new FormData();
      if (selectedFile) {
        formData.append('file', selectedFile);
      }
      if (uploadTitle.trim()) formData.append('title', uploadTitle.trim());
      formData.append('documentNumber', uploadDocNumber.trim());
      if (uploadIssueDate) formData.append('issueDate', uploadIssueDate);
      if (uploadExpiryDate) formData.append('expiryDate', uploadExpiryDate);

      const res = await employeeDocumentService.replaceDocument(
        employeeId,
        selectedDocForAction.id,
        formData,
        (percent) => {
          setUploadProgress(percent);
        }
      );

      if (res.success) {
        showToast('✓ Document replaced/updated. Status reset to Pending Verification.');
        setIsReplaceModalOpen(false);
        setSelectedDocForAction(null);
        fetchDocuments();
      } else {
        setFormError(res.message || 'Failed to update document.');
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Replacement failed.';
      setFormError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Document
  const handleDeleteDoc = async (doc: EmployeeDocument) => {
    if (!window.confirm(`Are you sure you want to delete "${doc.title}"?`)) {
      return;
    }

    try {
      const res = await employeeDocumentService.deleteDocument(employeeId, doc.id);
      if (res.success) {
        showToast('✓ Document deleted successfully.');
        fetchDocuments();
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to delete document.';
      showToast(msg);
    }
  };

  // Verify Document (HR Only)
  const handleVerify = async (doc: EmployeeDocument) => {
    try {
      const res = await employeeDocumentService.verifyDocument(
        doc.employeeId,
        doc.id,
        'VERIFIED'
      );
      if (res.success) {
        showToast(`✓ "${doc.title}" successfully verified.`);
        fetchDocuments();
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Verification failed.';
      showToast(msg);
    }
  };

  // Open Reject Modal (HR Only)
  const handleOpenRejectModal = (doc: EmployeeDocument) => {
    setSelectedDocForAction(doc);
    setRejectionReason('');
    setIsRejectModalOpen(true);
  };

  // Submit Reject (HR Only)
  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDocForAction) return;
    if (!rejectionReason.trim()) {
      showToast('A reason must be specified for rejecting this document.');
      return;
    }

    try {
      const res = await employeeDocumentService.verifyDocument(
        selectedDocForAction.employeeId,
        selectedDocForAction.id,
        'REJECTED',
        rejectionReason.trim()
      );
      if (res.success) {
        showToast(`Document "${selectedDocForAction.title}" rejected. Employee notified.`);
        setIsRejectModalOpen(false);
        setSelectedDocForAction(null);
        fetchDocuments();
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to reject document.';
      showToast(msg);
    }
  };

  // Download File Directly
  const handleDownloadFile = async (doc: EmployeeDocument) => {
    try {
      await employeeDocumentService.downloadFile(employeeId, doc.id, doc.originalName || doc.fileName);
    } catch (err) {
      console.warn('Direct blob download error, opening link:', err);
      const url = employeeDocumentService.getDownloadUrl(employeeId, doc.id, false);
      window.open(url, '_blank');
    }
  };

  // Open In-App Viewer Modal
  const handleOpenPreview = (doc: EmployeeDocument) => {
    setPreviewDoc(doc);
    setZoomLevel(1);
    setRotationDegree(0);
  };

  return (
    <div className="space-y-6">
      {/* 1. TOP HEADER & MANDATORY COMPLETION BAR */}
      <div className="bg-white dark:bg-[#161922] p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-600">
                <FileCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {isHrView ? `Official Dossier Documents (${employeeName || 'Employee'})` : 'My Personal & Compliance Documents'}
                </h2>
                <p className="text-xs text-slate-500">
                  Government IDs, academic proofs, compliance certificates, and HR verification status.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => handleOpenUpload()}
              className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-2 shadow-xs transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Upload Document
            </button>
            <button
              onClick={fetchDocuments}
              title="Refresh documents list"
              className="p-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-blue-600' : ''}`} />
            </button>
          </div>
        </div>

        {/* Completion Progress Bar */}
        <div className="bg-slate-50 dark:bg-white/[0.02] p-4 rounded-xl border border-slate-100 dark:border-white/5">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-bold text-slate-700 dark:text-slate-300">
              Mandatory Documents Checklist Completion
            </span>
            <span className="font-black text-blue-600 dark:text-blue-400">
              {metrics.mandatoryUploaded} of {metrics.mandatoryTotal} Uploaded ({metrics.completionPercentage}%)
            </span>
          </div>
          <div className="w-full bg-slate-200 dark:bg-white/10 h-2.5 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                metrics.completionPercentage === 100
                  ? 'bg-emerald-500'
                  : metrics.completionPercentage >= 50
                  ? 'bg-blue-600'
                  : 'bg-amber-500'
              }`}
              style={{ width: `${metrics.completionPercentage}%` }}
            />
          </div>
        </div>

        {/* Mandatory Checklist Horizontal Ribbon */}
        {mandatoryChecklist.length > 0 && (
          <div className="pt-2">
            <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-500 mb-2.5">
              Required Joining & Statutory Proofs (Click to Upload Missing)
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2">
              {mandatoryChecklist.map((item) => {
                const isUploaded = item.isUploaded;
                const isVerified = item.status === 'VERIFIED';
                const isRejected = item.status === 'REJECTED';

                return (
                  <div
                    key={item.typeId}
                    onClick={() => {
                      if (!isUploaded) handleOpenUpload(item.typeId);
                    }}
                    className={`p-2.5 rounded-xl border flex flex-col justify-between transition-all ${
                      isVerified
                        ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-900 dark:text-emerald-200'
                        : isRejected
                        ? 'bg-rose-500/5 border-rose-500/20 text-rose-900 dark:text-rose-200'
                        : isUploaded
                        ? 'bg-blue-500/5 border-blue-500/20 text-blue-900 dark:text-blue-200'
                        : 'bg-slate-100/60 dark:bg-white/[0.02] border-slate-200 dark:border-white/10 hover:border-blue-400 cursor-pointer text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1 mb-1.5">
                      <span className="text-[11px] font-bold leading-tight truncate">{item.name}</span>
                      {isVerified ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      ) : isRejected ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                      ) : isUploaded ? (
                        <Clock className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                      ) : (
                        <Plus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                    </div>
                    <span
                      className={`text-[9px] font-black uppercase tracking-wider ${
                        isVerified
                          ? 'text-emerald-600'
                          : isRejected
                          ? 'text-rose-600'
                          : isUploaded
                          ? 'text-blue-600'
                          : 'text-slate-400'
                      }`}
                    >
                      {isVerified
                        ? 'Verified'
                        : isRejected
                        ? 'Rejected'
                        : isUploaded
                        ? 'Pending'
                        : '+ Upload'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 2. FILTERS & SEARCH BAR */}
      <div className="bg-white dark:bg-[#161922] p-4 rounded-2xl border border-slate-200/80 dark:border-white/10 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, type, doc #, or file name..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
            />
          </div>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-xs text-slate-700 dark:text-slate-300 focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="verified">Verified</option>
            <option value="pending">Pending Review</option>
            <option value="rejected">Rejected</option>
          </select>

          {/* Type Filter */}
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-xs text-slate-700 dark:text-slate-300 focus:outline-none"
          >
            <option value="all">All Document Types</option>
            {documentTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          {/* Expiry Filter */}
          <select
            value={expiryFilter}
            onChange={(e) => setExpiryFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-xs text-slate-700 dark:text-slate-300 focus:outline-none"
          >
            <option value="all">All Expiry Dates</option>
            <option value="expiring_soon">Expiring Soon (30 Days)</option>
            <option value="expired">Expired</option>
          </select>
        </div>

        {/* Counter Pill */}
        <div className="text-xs font-bold text-slate-500">
          Showing {filteredDocuments.length} document{filteredDocuments.length !== 1 ? 's' : ''}
        </div>
      </div>

      {/* 3. DOCUMENTS LIST / TABLE */}
      {isLoading ? (
        <div className="py-12 bg-white dark:bg-[#161922] rounded-2xl border border-slate-200 dark:border-white/10 flex justify-center">
          <SectionLoader minHeight={180} text="Loading employee documents..." subtext="Syncing compliance vault" />
        </div>
      ) : filteredDocuments.length === 0 ? (
        <div className="bg-white dark:bg-[#161922] p-12 rounded-2xl border border-slate-200/80 dark:border-white/10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-white/5 mx-auto flex items-center justify-center text-slate-400">
            <FileText className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">No documents found</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {searchQuery || statusFilter !== 'all' || typeFilter !== 'all' || expiryFilter !== 'all'
              ? 'No documents matched your selected search criteria.'
              : 'No documents have been uploaded for this employee yet. Upload the first document to start compliance tracking.'}
          </p>
          <button
            onClick={() => handleOpenUpload()}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Upload First Document
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredDocuments.map((doc) => {
            const isVerified = doc.status === 'VERIFIED';
            const isPending = doc.status === 'PENDING';
            const isRejected = doc.status === 'REJECTED';
            const canModify = isHrView || !isVerified;

            return (
              <div
                key={doc.id}
                className="bg-white dark:bg-[#161922] rounded-2xl border border-slate-200/80 dark:border-white/10 shadow-xs flex flex-col justify-between overflow-hidden hover:border-slate-300 dark:hover:border-white/20 transition-all"
              >
                {/* Card Top */}
                <div className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate" title={doc.title}>
                          {doc.title}
                        </h4>
                        <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-0.5">
                          <span className="font-semibold text-blue-600 dark:text-blue-400">{doc.documentTypeName}</span>
                          <span>•</span>
                          <span>{doc.sizeFormatted}</span>
                          {doc.version > 1 && (
                            <>
                              <span>•</span>
                              <span className="bg-slate-100 dark:bg-white/10 px-1.5 py-0.2 rounded font-mono text-[9px]">
                                v{doc.version}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Status Badge */}
                    <div className="shrink-0">
                      {isVerified ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                          <CheckCircle2 className="w-3 h-3" />
                          Verified
                        </span>
                      ) : isRejected ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-600 border border-rose-500/20">
                          <AlertTriangle className="w-3 h-3" />
                          Rejected
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 border border-amber-500/20">
                          <Clock className="w-3 h-3" />
                          Pending Review
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Document Number & Expiry Badges */}
                  <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                    {doc.documentNumber && (
                      <div className="bg-slate-50 dark:bg-white/[0.02] p-2 rounded-lg border border-slate-100 dark:border-white/5">
                        <span className="text-[10px] text-slate-400 block font-semibold">Document No.</span>
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-200 truncate block">
                          {doc.documentNumber}
                        </span>
                      </div>
                    )}

                    {doc.expiryDate && (
                      <div className="bg-slate-50 dark:bg-white/[0.02] p-2 rounded-lg border border-slate-100 dark:border-white/5">
                        <span className="text-[10px] text-slate-400 block font-semibold">Expiry Date</span>
                        <div className="flex items-center gap-1 mt-0.5">
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            {formatDate(doc.expiryDate, 'short')}
                          </span>
                          {doc.isExpired ? (
                            <span className="text-[9px] font-black uppercase tracking-wider text-rose-600 bg-rose-500/10 px-1 rounded">
                              Expired
                            </span>
                          ) : doc.isExpiringSoon ? (
                            <span className="text-[9px] font-black uppercase tracking-wider text-amber-600 bg-amber-500/10 px-1 rounded">
                              {doc.daysUntilExpiry}d left
                            </span>
                          ) : null}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Rejection Banner */}
                  {isRejected && (
                    <div className="bg-rose-500/10 border border-rose-500/20 p-2.5 rounded-xl space-y-1.5">
                      <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 text-xs font-bold">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        Rejection Reason:
                      </div>
                      <p className="text-[11px] text-rose-800 dark:text-rose-200">
                        {doc.rejectionReason || 'Document details were unreadable or did not match official requirements.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleOpenReplace(doc)}
                        className="text-[11px] font-bold text-rose-600 hover:text-rose-700 underline cursor-pointer"
                      >
                        Re-upload now →
                      </button>
                    </div>
                  )}

                  {/* Meta footer: Uploaded by & Date */}
                  <div className="text-[10px] text-slate-400 flex items-center justify-between pt-1">
                    <span>
                      Uploaded: {format12Hour(doc.createdAt)}
                    </span>
                    {doc.uploadedByRole === 'HR' && (
                      <span className="bg-purple-500/10 text-purple-600 border border-purple-500/20 px-1.5 py-0.2 rounded font-semibold text-[9px]">
                        By HR
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="p-3 bg-slate-50 dark:bg-white/[0.02] border-t border-slate-100 dark:border-white/5 flex items-center justify-between gap-1 text-xs">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenPreview(doc)}
                      title="Preview in viewer"
                      className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDownloadFile(doc)}
                      title="Download document file"
                      className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    {canModify && (
                      <>
                        <button
                          onClick={() => handleOpenReplace(doc)}
                          title="Replace file or update metadata"
                          className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteDoc(doc)}
                          title="Delete document"
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>

                  {/* HR Review Actions */}
                  {isHrView && (
                    <div className="flex items-center gap-1">
                      {doc.status !== 'VERIFIED' && (
                        <button
                          onClick={() => handleVerify(doc)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          Verify
                        </button>
                      )}
                      {doc.status !== 'REJECTED' && (
                        <button
                          onClick={() => handleOpenRejectModal(doc)}
                          className="px-2.5 py-1 rounded-lg border border-rose-300 dark:border-rose-500/30 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 font-bold text-[11px] transition-colors cursor-pointer"
                        >
                          Reject
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. UPLOAD DOCUMENT MODAL */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#161922] w-full max-w-lg rounded-2xl border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-slate-100 dark:border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-600">
                  <Upload className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Upload New Document</h3>
              </div>
              <button
                onClick={() => setIsUploadModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Document Type Picker */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Document Type *
                </label>
                <select
                  value={uploadTypeId}
                  onChange={(e) => {
                    setUploadTypeId(e.target.value);
                    const t = documentTypes.find((item) => item.id === e.target.value);
                    if (t) setUploadTitle(t.name);
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="">Select Document Type</option>
                  {documentTypes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} {t.isMandatory ? '(Mandatory)' : ''}
                    </option>
                  ))}
                </select>
                {selectedTypeObj && (
                  <p className="text-[10px] text-slate-500 mt-1">
                    Allowed formats: {selectedTypeObj.allowedFormats.toUpperCase()} • Max file size: 5MB
                  </p>
                )}
              </div>

              {/* Title Input */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Document Title *
                </label>
                <input
                  type="text"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="e.g. Aadhaar Card Front & Back"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  required
                />
              </div>

              {/* Conditional Document Number */}
              {selectedTypeObj?.hasDocumentNumber && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Document Number (Optional)
                  </label>
                  <input
                    type="text"
                    value={uploadDocNumber}
                    onChange={(e) => setUploadDocNumber(e.target.value)}
                    placeholder="e.g. 12-digit Aadhaar / 10-char PAN"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              )}

              {/* Conditional Expiry & Issue Dates */}
              {selectedTypeObj?.hasExpiryDate && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Issue Date
                    </label>
                    <input
                      type="date"
                      value={uploadIssueDate}
                      onChange={(e) => setUploadIssueDate(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Expiry Date
                    </label>
                    <input
                      type="date"
                      value={uploadExpiryDate}
                      onChange={(e) => setUploadExpiryDate(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              )}

              {/* Drag and Drop File Chooser */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  File Attachment *
                </label>
                <div className="border-2 border-dashed border-slate-200 dark:border-white/10 rounded-2xl p-5 text-center hover:border-blue-400 dark:hover:border-blue-500 transition-colors bg-slate-50/50 dark:bg-white/[0.01]">
                  <input
                    type="file"
                    id="docFileInput"
                    onChange={handleFileChange}
                    accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                    className="hidden"
                  />
                  <label htmlFor="docFileInput" className="cursor-pointer block">
                    <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 mx-auto flex items-center justify-center mb-2">
                      <Upload className="w-5 h-5" />
                    </div>
                    {selectedFile ? (
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {selectedFile.name}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {(selectedFile.size / 1024).toFixed(1)} KB • Click to change file
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          Click to browse or drag & drop file
                        </p>
                        <p className="text-[10px] text-slate-400">
                          PDF, PNG, JPG, or DOCX up to 5MB
                        </p>
                      </div>
                    )}
                  </label>
                </div>
              </div>

              {/* Upload Progress Bar */}
              {isSubmitting && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                    <span>Uploading file...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-white/10 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-blue-600 h-full transition-all duration-150"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Form Buttons */}
              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !selectedFile}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-xs"
                >
                  {isSubmitting ? (
                    <>
                      <InlineLoader size="sm" />
                      <span>Uploading...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      <span>Upload Document</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. REPLACE / EDIT METADATA MODAL */}
      {isReplaceModalOpen && selectedDocForAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#161922] w-full max-w-lg rounded-2xl border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-slate-100 dark:border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-600">
                  <RefreshCw className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Replace / Update Document (v{selectedDocForAction.version})
                  </h3>
                  <p className="text-[10px] text-slate-500">
                    Uploading a new file will reset verification status to Pending.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsReplaceModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleReplaceSubmit} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Document Title
                </label>
                <input
                  type="text"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Document Number
                </label>
                <input
                  type="text"
                  value={uploadDocNumber}
                  onChange={(e) => setUploadDocNumber(e.target.value)}
                  placeholder="e.g. Aadhaar / PAN / License Number"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Issue Date
                  </label>
                  <input
                    type="date"
                    value={uploadIssueDate}
                    onChange={(e) => setUploadIssueDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Expiry Date
                  </label>
                  <input
                    type="date"
                    value={uploadExpiryDate}
                    onChange={(e) => setUploadExpiryDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Optional Replacement File */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Replace File (Optional)
                </label>
                <div className="border-2 border-dashed border-slate-200 dark:border-white/10 rounded-2xl p-4 text-center bg-slate-50/50 dark:bg-white/[0.01]">
                  <input
                    type="file"
                    id="replaceFileInput"
                    onChange={handleFileChange}
                    accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                    className="hidden"
                  />
                  <label htmlFor="replaceFileInput" className="cursor-pointer block">
                    {selectedFile ? (
                      <div>
                        <p className="text-xs font-bold text-blue-600 truncate">{selectedFile.name}</p>
                        <p className="text-[10px] text-slate-400">Click to change selected file</p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          Current: {selectedDocForAction.originalName}
                        </p>
                        <p className="text-[10px] text-slate-400">Click here to attach replacement file</p>
                      </div>
                    )}
                  </label>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsReplaceModalOpen(false)}
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  {isSubmitting ? (
                    <>
                      <InlineLoader size="sm" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Save Changes</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. HR REJECT MODAL */}
      {isRejectModalOpen && selectedDocForAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#161922] w-full max-w-md rounded-2xl border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-slate-100 dark:border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-rose-500/10 flex items-center justify-center text-rose-600">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Reject Document</h3>
              </div>
              <button
                onClick={() => setIsRejectModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRejectSubmit} className="p-5 space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Provide a reason for rejecting <strong>{selectedDocForAction.title}</strong>. This feedback will be
                notified to the employee with instructions to re-upload.
              </p>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Preset Rejection Reasons
                </label>
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {REJECTION_PRESETS.map((preset) => (
                    <button
                      type="button"
                      key={preset}
                      onClick={() => setRejectionReason(preset)}
                      className={`w-full text-left p-2 rounded-lg text-[11px] border transition-colors cursor-pointer ${
                        rejectionReason === preset
                          ? 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300 font-bold'
                          : 'border-slate-100 dark:border-white/5 hover:bg-slate-50 dark:hover:bg-white/5 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Custom Rejection Feedback *
                </label>
                <textarea
                  rows={3}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Specify why this document cannot be accepted..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-rose-500"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsRejectModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!rejectionReason.trim()}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer shadow-xs disabled:opacity-50"
                >
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. DOCUMENT PREVIEW MODAL (LIGHTBOX & VIEWER) */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="bg-white dark:bg-[#161922] w-full max-w-4xl h-[85vh] rounded-2xl border border-slate-200 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="w-5 h-5 text-blue-600 shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {previewDoc.title}
                  </h3>
                  <p className="text-[10px] text-slate-500 truncate">
                    {previewDoc.originalName} • {previewDoc.sizeFormatted} • Status: {previewDoc.status}
                  </p>
                </div>
              </div>

              {/* Controls */}
              <div className="flex items-center gap-1.5 shrink-0">
                {previewDoc.mimeType.startsWith('image/') && (
                  <>
                    <button
                      onClick={() => setZoomLevel((z) => Math.max(0.5, z - 0.25))}
                      title="Zoom Out"
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setZoomLevel((z) => Math.min(3, z + 0.25))}
                      title="Zoom In"
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setRotationDegree((r) => (r + 90) % 360)}
                      title="Rotate 90 degrees"
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
                    >
                      <RotateCw className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button
                  onClick={() => handleDownloadFile(previewDoc)}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-bold text-xs flex items-center gap-1.5 hover:bg-blue-700 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </button>
                <button
                  onClick={() => setPreviewDoc(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer ml-2"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body: Document Viewer */}
            <div className="flex-1 bg-slate-900/90 overflow-auto p-4 flex items-center justify-center relative">
              {previewDoc.mimeType === 'application/pdf' ? (
                <iframe
                  src={employeeDocumentService.getDownloadUrl(employeeId, previewDoc.id, true)}
                  className="w-full h-full rounded-xl border border-white/10 bg-white"
                  title={previewDoc.title}
                />
              ) : previewDoc.mimeType.startsWith('image/') ? (
                <div className="w-full h-full flex items-center justify-center overflow-auto">
                  <img
                    src={employeeDocumentService.getDownloadUrl(employeeId, previewDoc.id, true)}
                    alt={previewDoc.title}
                    style={{
                      transform: `scale(${zoomLevel}) rotate(${rotationDegree}deg)`,
                      transition: 'transform 0.15s ease',
                      maxWidth: '100%',
                      maxHeight: '100%',
                      objectFit: 'contain',
                    }}
                    className="rounded-lg shadow-2xl"
                  />
                </div>
              ) : (
                <div className="text-center p-8 text-white space-y-4">
                  <FileText className="w-16 h-16 mx-auto text-slate-400" />
                  <div>
                    <h4 className="text-sm font-bold">{previewDoc.originalName}</h4>
                    <p className="text-xs text-slate-400 mt-1">
                      This file format ({previewDoc.mimeType}) cannot be rendered directly in the browser preview.
                    </p>
                  </div>
                  <button
                    onClick={() => handleDownloadFile(previewDoc)}
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs inline-flex items-center gap-2 cursor-pointer shadow-lg"
                  >
                    <Download className="w-4 h-4" />
                    Download File to View Locally
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

