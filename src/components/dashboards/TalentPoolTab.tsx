import React, { useState, useRef, useMemo } from 'react';
import {
  UploadCloud,
  FileText,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Eye,
  Edit3,
  Archive,
  Search,
  Filter,
  RefreshCw,
  X,
  ExternalLink,
  Download,
  AlertCircle,
  Check,
  Plus,
} from 'lucide-react';
import { Candidate, JobOpening } from '../../types/hrms';
import {
  useCandidatesQuery,
  useUpdateCandidateMutation,
  useArchiveCandidateMutation,
} from '../../hooks/useHRMSQueries';
import { recruitmentService } from '../../services/api';
import { MasterModal } from '../common/MasterModal';
import { SectionLoader, ButtonLoader } from '../common/Loader';

interface TalentPoolTabProps {
  jobOpenings: JobOpening[];
  showToast: (msg: string) => void;
}

export const TalentPoolTab: React.FC<TalentPoolTabProps> = ({ jobOpenings, showToast }) => {
  // Filters state
  const [search, setSearch] = useState('');
  const [selectedJobId, setSelectedJobId] = useState<string>('all');
  const [skillFilter, setSkillFilter] = useState('');
  const [expRange, setExpRange] = useState<string>('all');
  const [parseStatusFilter, setParseStatusFilter] = useState<string>('all');
  const [needsReviewOnly, setNeedsReviewOnly] = useState(false);
  const [page, setPage] = useState(1);

  // Upload state
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [uploadJobId, setUploadJobId] = useState<string>('');
  const [onDuplicate, setOnDuplicate] = useState<'skip' | 'update'>('skip');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatusText, setUploadStatusText] = useState('');
  const [uploadResultSummary, setUploadResultSummary] = useState<{
    total: number;
    created: number;
    duplicate: number;
    failed: number;
    results: any[];
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Modals state
  const [previewResumeCandidate, setPreviewResumeCandidate] = useState<Candidate | null>(null);
  const [resumeBlobUrl, setResumeBlobUrl] = useState<string | null>(null);
  const [isLoadingResume, setIsLoadingResume] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [editingCandidate, setEditingCandidate] = useState<Candidate | null>(null);

  // Derive min/max experience from selector
  const { minExp, maxExp } = useMemo(() => {
    if (expRange === '0-2') return { minExp: 0, maxExp: 2 };
    if (expRange === '3-5') return { minExp: 3, maxExp: 5 };
    if (expRange === '5-8') return { minExp: 5, maxExp: 8 };
    if (expRange === '8+') return { minExp: 8, maxExp: undefined };
    return { minExp: undefined, maxExp: undefined };
  }, [expRange]);

  // Query candidates
  const queryFilters = useMemo(
    () => ({
      search: search.trim() || undefined,
      jobOpeningId: selectedJobId !== 'all' ? selectedJobId : undefined,
      skill: skillFilter.trim() || undefined,
      minExp,
      maxExp,
      parseStatus: parseStatusFilter !== 'all' ? parseStatusFilter : undefined,
      needsReview: needsReviewOnly ? true : undefined,
      page,
      limit: 20,
    }),
    [search, selectedJobId, skillFilter, minExp, maxExp, parseStatusFilter, needsReviewOnly, page]
  );

  const {
    data: candidatesData,
    isLoading,
    isError,
    refetch,
  } = useCandidatesQuery(queryFilters);

  const updateMutation = useUpdateCandidateMutation();
  const archiveMutation = useArchiveCandidateMutation();

  const candidatesList: Candidate[] = useMemo(() => {
    if (!candidatesData) return [];
    if (Array.isArray(candidatesData)) return candidatesData;
    return candidatesData.candidates || [];
  }, [candidatesData]);

  const totalCandidates = candidatesData?.total ?? candidatesList.length;
  const totalPages = candidatesData?.totalPages ?? 1;

  // File selection
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selected = Array.from(e.target.files);
      const valid = selected.filter((file) => {
        const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
        return ext === '.pdf' || ext === '.docx';
      });
      if (valid.length < selected.length) {
        showToast('Only PDF and DOCX files are allowed.');
      }
      setUploadFiles((prev) => [...prev, ...valid].slice(0, 30));
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files) {
      const selected = Array.from(e.dataTransfer.files);
      const valid = selected.filter((file) => {
        const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
        return ext === '.pdf' || ext === '.docx';
      });
      if (valid.length < selected.length) {
        showToast('Only PDF and DOCX files are allowed.');
      }
      setUploadFiles((prev) => [...prev, ...valid].slice(0, 30));
    }
  };

  const removeFile = (idx: number) => {
    setUploadFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  // Batched upload (5 at a time)
  const handleStartUpload = async () => {
    if (uploadFiles.length === 0) {
      showToast('Please select at least one resume file.');
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    setUploadResultSummary(null);

    const BATCH_SIZE = 5;
    const totalFiles = uploadFiles.length;
    let createdTotal = 0;
    let duplicateTotal = 0;
    let failedTotal = 0;
    const allResults: any[] = [];

    const batches: File[][] = [];
    for (let i = 0; i < totalFiles; i += BATCH_SIZE) {
      batches.push(uploadFiles.slice(i, i + BATCH_SIZE));
    }

    try {
      for (let bIndex = 0; bIndex < batches.length; bIndex++) {
        const currentBatch = batches[bIndex];
        const batchNum = bIndex + 1;
        setUploadStatusText(
          `Processing batch ${batchNum} of ${batches.length} (${currentBatch.length} files)...`
        );

        const formData = new FormData();
        currentBatch.forEach((f) => formData.append('files', f));
        if (uploadJobId) {
          formData.append('jobOpeningId', uploadJobId);
        }
        formData.append('onDuplicate', onDuplicate);

        const res = await recruitmentService.bulkUploadResumes(formData, (percent) => {
          const overallBatchPercent = Math.round(
            ((bIndex + percent / 100) / batches.length) * 100
          );
          setUploadProgress(overallBatchPercent);
        });

        if (res.data?.summary) {
          createdTotal += res.data.summary.created || 0;
          duplicateTotal += res.data.summary.duplicate || 0;
          failedTotal += res.data.summary.failed || 0;
        }
        if (res.data?.results) {
          allResults.push(...res.data.results);
        }

        setUploadProgress(Math.round(((bIndex + 1) / batches.length) * 100));
      }

      setUploadResultSummary({
        total: totalFiles,
        created: createdTotal,
        duplicate: duplicateTotal,
        failed: failedTotal,
        results: allResults,
      });

      setUploadFiles([]);
      refetch();
      showToast(`Upload complete: ${createdTotal} candidates added/updated.`);
    } catch (err: any) {
      showToast(err.message || 'Error uploading resumes.');
    } finally {
      setIsUploading(false);
      setUploadStatusText('');
    }
  };

  // Open resume preview
  const handleOpenResume = async (c: Candidate) => {
    setPreviewResumeCandidate(c);
    setIsLoadingResume(true);
    setResumeError(null);
    setResumeBlobUrl(null);

    try {
      const { url } = await recruitmentService.getResumeBlobUrl(c.id);
      setResumeBlobUrl(url);
    } catch (err: any) {
      setResumeError(err.message || 'Unable to load resume preview.');
    } finally {
      setIsLoadingResume(false);
    }
  };

  const handleCloseResumePreview = () => {
    if (resumeBlobUrl) {
      URL.revokeObjectURL(resumeBlobUrl);
    }
    setPreviewResumeCandidate(null);
    setResumeBlobUrl(null);
    setResumeError(null);
  };

  // Archive candidate
  const handleArchiveCandidate = async (c: Candidate) => {
    if (window.confirm(`Are you sure you want to archive candidate "${c.name}"?`)) {
      try {
        await archiveMutation.mutateAsync({ id: c.id, isArchived: true });
        showToast(`Candidate "${c.name}" has been archived.`);
        refetch();
      } catch {
        showToast('Failed to archive candidate.');
      }
    }
  };

  // Quick review filter shortcut
  const handleFilterNeedsReview = () => {
    setNeedsReviewOnly(true);
    setPage(1);
  };

  // Format initials
  const getInitials = (name: string) => {
    const parts = (name || '').trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return (name || 'CA').slice(0, 2).toUpperCase();
  };

  return (
    <div className="space-y-6">
      {/* 1. Bulk Resume Upload Section */}
      <div className="bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <UploadCloud className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <span>Bulk Resume Upload & Auto-Parsing</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Upload multiple resumes (PDF or DOCX). Contact details, competencies, and experience are auto-extracted sequentially.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Optional Job Attachment */}
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                Link to Job:
              </label>
              <select
                value={uploadJobId}
                onChange={(e) => setUploadJobId(e.target.value)}
                className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 cursor-pointer outline-hidden"
              >
                <option value="">No specific job (Talent Pool only)</option>
                {jobOpenings
                  .filter((j) => j.status !== 'closed')
                  .map((job) => (
                    <option key={job.id} value={job.id}>
                      {job.title} ({job.department})
                    </option>
                  ))}
              </select>
            </div>

            {/* Duplicate policy */}
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                Duplicates:
              </label>
              <select
                value={onDuplicate}
                onChange={(e) => setOnDuplicate(e.target.value as any)}
                className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 cursor-pointer outline-hidden"
              >
                <option value="skip">Skip duplicates</option>
                <option value="update">Update existing profile</option>
              </select>
            </div>
          </div>
        </div>

        {/* Drag and Drop Zone */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className="mt-4 border-2 border-dashed border-slate-200 dark:border-slate-700/80 hover:border-blue-500 dark:hover:border-blue-400 rounded-xl p-6 text-center cursor-pointer transition-colors bg-slate-50/50 dark:bg-slate-900/30"
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={handleFileSelect}
          />
          <UploadCloud className="w-10 h-10 mx-auto text-slate-400 dark:text-slate-500 mb-2" />
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Click to browse or drag and drop resumes here
          </p>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
            Supports PDF and DOCX files up to 5MB each (maximum 30 files per batch)
          </p>
        </div>

        {/* Selected files queue */}
        {uploadFiles.length > 0 && (
          <div className="mt-4 p-4 rounded-xl bg-slate-100/60 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200 dark:border-slate-700">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Selected Files ({uploadFiles.length})
              </span>
              <button
                type="button"
                onClick={() => setUploadFiles([])}
                className="text-xs text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                Clear all
              </button>
            </div>
            <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
              {uploadFiles.map((file, idx) => (
                <div
                  key={`${file.name}-${idx}`}
                  className="flex items-center justify-between text-xs py-1 px-2.5 rounded bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60"
                >
                  <div className="flex items-center gap-2 truncate">
                    <FileText className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                    <span className="truncate text-slate-700 dark:text-slate-200 font-medium">
                      {file.name}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      ({Math.round(file.size / 1024)} KB)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeFile(idx);
                    }}
                    className="text-slate-400 hover:text-rose-500 p-0.5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Upload Button & Progress */}
            <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-700">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {isUploading ? uploadStatusText : 'Ready to parse resumes sequentially.'}
              </div>
              <button
                type="button"
                disabled={isUploading}
                onClick={handleStartUpload}
                className="w-full sm:w-auto h-9 px-5 rounded-lg bg-[#112349] hover:bg-[#1a346b] dark:bg-white dark:text-slate-900 text-white text-xs font-semibold cursor-pointer transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isUploading ? (
                  <ButtonLoader size="xs" text={`Processing ${uploadProgress}%`} />
                ) : (
                  <>
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>Upload & Parse {uploadFiles.length} Resumes</span>
                  </>
                )}
              </button>
            </div>

            {/* Progress bar */}
            {isUploading && (
              <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden mt-3">
                <div
                  className="h-full bg-blue-600 transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            )}
          </div>
        )}

        {/* Upload Summary Result Banner */}
        {uploadResultSummary && (
          <div className="mt-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-800 dark:text-white">
                  Batch Upload Complete ({uploadResultSummary.total} files processed)
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                    {uploadResultSummary.created} created
                  </span>
                  {' · '}
                  <span className="text-amber-600 dark:text-amber-400 font-medium">
                    {uploadResultSummary.duplicate} duplicates
                  </span>
                  {' · '}
                  <span className="text-rose-600 dark:text-rose-400 font-medium">
                    {uploadResultSummary.failed} failed
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleFilterNeedsReview}
                className="h-8 px-3 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-xs font-medium cursor-pointer hover:bg-amber-100 transition-colors flex items-center gap-1.5"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Review Flagged Profiles</span>
              </button>
              <button
                type="button"
                onClick={() => setUploadResultSummary(null)}
                className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 2. Filter Bar */}
      <div className="bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Search Box */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search candidate, role, email, phone..."
              className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 outline-hidden focus:border-blue-500"
            />
          </div>

          {/* Job Filter */}
          <div>
            <select
              value={selectedJobId}
              onChange={(e) => {
                setSelectedJobId(e.target.value);
                setPage(1);
              }}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 outline-hidden"
            >
              <option value="all">All Job Requisitions</option>
              {jobOpenings.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title}
                </option>
              ))}
            </select>
          </div>

          {/* Experience Filter */}
          <div>
            <select
              value={expRange}
              onChange={(e) => {
                setExpRange(e.target.value);
                setPage(1);
              }}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 outline-hidden"
            >
              <option value="all">All Experience Levels</option>
              <option value="0-2">Fresher (0 - 2 Years)</option>
              <option value="3-5">Mid-Level (3 - 5 Years)</option>
              <option value="5-8">Senior (5 - 8 Years)</option>
              <option value="8+">Lead / Executive (8+ Years)</option>
            </select>
          </div>

          {/* Parse Status Filter */}
          <div>
            <select
              value={parseStatusFilter}
              onChange={(e) => {
                setParseStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 outline-hidden"
            >
              <option value="all">All Parse Statuses</option>
              <option value="parsed">Parsed Successfully</option>
              <option value="partial">Partial / Needs Review</option>
              <option value="failed">Failed / Scanned File</option>
              <option value="manual">Manual Entry</option>
            </select>
          </div>

          {/* Skill Search */}
          <div className="relative">
            <Filter className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              value={skillFilter}
              onChange={(e) => {
                setSkillFilter(e.target.value);
                setPage(1);
              }}
              placeholder="Filter by skill (e.g. AutoCAD, CNC)..."
              className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 outline-hidden focus:border-blue-500"
            />
          </div>
        </div>

        {/* Needs Review Pill & Clear */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setNeedsReviewOnly(!needsReviewOnly);
                setPage(1);
              }}
              className={`h-8 px-3 rounded-lg text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 ${
                needsReviewOnly
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-300" />
              <span>Needs Review Only</span>
            </button>

            {(search ||
              selectedJobId !== 'all' ||
              skillFilter ||
              expRange !== 'all' ||
              parseStatusFilter !== 'all' ||
              needsReviewOnly) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSelectedJobId('all');
                  setSkillFilter('');
                  setExpRange('all');
                  setParseStatusFilter('all');
                  setNeedsReviewOnly(false);
                  setPage(1);
                }}
                className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer ml-1"
              >
                Clear all filters
              </button>
            )}
          </div>

          <span className="text-xs text-slate-500 dark:text-slate-400">
            Showing {candidatesList.length} of {totalCandidates} candidates
          </span>
        </div>
      </div>

      {/* 3. Candidates Talent Pool Table */}
      <div className="bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-900/40 text-slate-500 dark:text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                <th className="py-3.5 px-4">Candidate</th>
                <th className="py-3.5 px-4">Role & Location</th>
                <th className="py-3.5 px-4">Experience</th>
                <th className="py-3.5 px-4">Extracted Competencies</th>
                <th className="py-3.5 px-4">Parse Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    <SectionLoader
                      minHeight={140}
                      text="Loading talent pool candidates..."
                      subtext="Indexing candidate resumes, experience, and skill tags"
                    />
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-rose-500">
                    <AlertCircle className="w-5 h-5 mx-auto mb-1" />
                    <span>Failed to load talent pool.</span>
                    <button
                      type="button"
                      onClick={() => refetch()}
                      className="block mx-auto mt-2 text-xs text-blue-600 underline cursor-pointer"
                    >
                      Retry
                    </button>
                  </td>
                </tr>
              ) : candidatesList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-slate-500 dark:text-slate-400">
                    <FileText className="w-8 h-8 mx-auto text-slate-400 mb-2 opacity-60" />
                    <p className="font-semibold text-sm text-slate-700 dark:text-slate-300">
                      No candidates match the filter criteria.
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Upload resumes using the bulk drag-and-drop zone above to populate your talent pool.
                    </p>
                  </td>
                </tr>
              ) : (
                candidatesList.map((c) => {
                  const initials = getInitials(c.name);
                  const isFlagged = c.needsReview;

                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* Candidate info */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#e8f1fc] dark:bg-blue-950/60 text-[#1d64c2] dark:text-blue-300 font-bold text-xs flex items-center justify-center shrink-0">
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-900 dark:text-white truncate">
                                {c.name}
                              </span>
                              {isFlagged && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                  <AlertTriangle className="w-3 h-3" />
                                  Needs Review
                                </span>
                              )}
                            </div>
                            <p className="text-slate-500 dark:text-slate-400 text-[11px] truncate mt-0.5 font-mono">
                              {c.email || 'No email'} · {c.phone || 'No phone'}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Role & Location */}
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-slate-800 dark:text-slate-200 truncate">
                          {c.currentDesignation || c.role || 'Candidate'}
                        </p>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                          {c.currentLocation || 'Location not specified'}
                        </p>
                      </td>

                      {/* Experience */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {c.totalExperienceYears !== undefined
                            ? `${c.totalExperienceYears} yrs`
                            : c.experience || '0 yrs'}
                        </span>
                        {c.noticePeriodDays !== undefined && (
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            {c.noticePeriodDays === 0
                              ? 'Immediate Joiner'
                              : `${c.noticePeriodDays}d notice`}
                          </p>
                        )}
                      </td>

                      {/* Skills */}
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="flex flex-wrap gap-1">
                          {(c.skills || []).slice(0, 3).map((s) => (
                            <span
                              key={s}
                              className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] px-2 py-0.5 rounded font-normal"
                            >
                              {s}
                            </span>
                          ))}
                          {(c.skills || []).length > 3 && (
                            <span className="text-[10px] text-slate-400 self-center">
                              +{c.skills.length - 3} more
                            </span>
                          )}
                          {(!c.skills || c.skills.length === 0) && (
                            <span className="text-[11px] text-slate-400 italic">No skills tagged</span>
                          )}
                        </div>
                      </td>

                      {/* Parse status */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          {c.parseStatus === 'parsed' ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                              Parsed ({Math.round((c.parseConfidence || 1) * 100)}%)
                            </span>
                          ) : c.parseStatus === 'partial' ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                              Partial ({Math.round((c.parseConfidence || 0.5) * 100)}%)
                            </span>
                          ) : c.parseStatus === 'failed' ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                              Failed
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              Manual
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {c.hasResume && (
                            <button
                              type="button"
                              onClick={() => handleOpenResume(c)}
                              title="View Resume"
                              className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-blue-600 hover:bg-slate-50 cursor-pointer transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setEditingCandidate(c)}
                            title="Edit / Review Candidate Details"
                            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-blue-600 hover:bg-slate-50 cursor-pointer transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleArchiveCandidate(c)}
                            title="Archive Candidate"
                            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer transition-colors"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination bar */}
        {totalPages > 1 && (
          <div className="py-3 px-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 px-3 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-8 px-3 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4. Resume Viewer Modal */}
      {previewResumeCandidate && (
        <MasterModal
          isOpen={!!previewResumeCandidate}
          onClose={handleCloseResumePreview}
          width="xl"
          title={`Resume · ${previewResumeCandidate.name}`}
          description={`Auto-extracted on ${new Date(previewResumeCandidate.createdAt || Date.now()).toLocaleDateString()}`}
          leadIcon={<FileText className="w-5 h-5 text-blue-600" />}
          footerRight={
            <>
              {resumeBlobUrl && (
                <a
                  href={resumeBlobUrl}
                  download={`${previewResumeCandidate.name.replace(/\s+/g, '_')}_Resume.pdf`}
                  className="h-9 px-4 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </a>
              )}
              <button
                type="button"
                onClick={handleCloseResumePreview}
                className="h-9 px-4 text-xs font-semibold rounded-lg bg-[#112349] hover:bg-[#1a346b] text-white"
              >
                Close
              </button>
            </>
          }
        >
          <div className="h-[600px] w-full flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-900 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800">
            {isLoadingResume ? (
              <SectionLoader
                minHeight={200}
                text="Streaming resume securely from private storage..."
                subtext="Preparing authenticated document viewer"
              />
            ) : resumeError ? (
              <div className="text-center text-xs text-rose-500 p-6">
                <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-80" />
                <p className="font-semibold">{resumeError}</p>
                <p className="text-slate-400 mt-1">
                  Ensure the resume file exists on disk and you have HR authorization.
                </p>
              </div>
            ) : resumeBlobUrl ? (
              <iframe
                src={resumeBlobUrl}
                title="Resume Preview"
                className="w-full h-full border-0"
              />
            ) : null}
          </div>
        </MasterModal>
      )}

      {/* 5. Edit / Review Candidate Details Modal */}
      {editingCandidate && (
        <EditCandidateModal
          candidate={editingCandidate}
          onClose={() => setEditingCandidate(null)}
          onSave={async (updatedFields) => {
            try {
              await updateMutation.mutateAsync({
                id: editingCandidate.id,
                payload: updatedFields,
              });
              showToast(`Profile for ${updatedFields.name || editingCandidate.name} updated.`);
              setEditingCandidate(null);
              refetch();
            } catch (err: any) {
              showToast(err.message || 'Failed to update candidate details.');
            }
          }}
        />
      )}
    </div>
  );
};

interface EditCandidateModalProps {
  candidate: Candidate;
  onClose: () => void;
  onSave: (data: any) => Promise<void>;
}

const EditCandidateModal: React.FC<EditCandidateModalProps> = ({ candidate, onClose, onSave }) => {
  const [formData, setFormData] = useState({
    name: candidate.name || '',
    email: candidate.email || '',
    phone: candidate.phone || '',
    role: candidate.role || candidate.currentDesignation || '',
    currentDesignation: candidate.currentDesignation || '',
    currentLocation: candidate.currentLocation || '',
    totalExperienceYears: candidate.totalExperienceYears ?? 0,
    currentCtc: candidate.currentCtc ? candidate.currentCtc / 100000 : '',
    expectedCtc: candidate.expectedCtc ? candidate.expectedCtc / 100000 : '',
    noticePeriodDays: candidate.noticePeriodDays ?? '',
    needsReview: candidate.needsReview ?? false,
    parseNotes: candidate.parseNotes || '',
    skills: candidate.skills || [],
  });

  const [newSkill, setNewSkill] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleAddSkill = () => {
    if (newSkill.trim() && !formData.skills.includes(newSkill.trim())) {
      setFormData((prev) => ({
        ...prev,
        skills: [...prev.skills, newSkill.trim()],
      }));
      setNewSkill('');
    }
  };

  const handleRemoveSkill = (skill: string) => {
    setFormData((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s !== skill),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onSave({
        ...formData,
        totalExperienceYears: Number(formData.totalExperienceYears) || 0,
        currentCtc: formData.currentCtc ? Number(formData.currentCtc) * 100000 : null,
        expectedCtc: formData.expectedCtc ? Number(formData.expectedCtc) * 100000 : null,
        noticePeriodDays: formData.noticePeriodDays ? Number(formData.noticePeriodDays) : null,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <MasterModal
      isOpen={true}
      onClose={onClose}
      width="xl"
      title={`Review & Edit Candidate: ${candidate.name}`}
      description="Inspect parsed attributes, adjust competencies, or resolve review flags."
      leadIcon={<Edit3 className="w-5 h-5 text-blue-600" />}
      footerRight={
        <>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSubmit}
            className="h-9 px-5 text-xs font-semibold rounded-lg bg-[#112349] hover:bg-[#1a346b] text-white transition-colors"
          >
            {isSaving ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Needs review warning strip */}
        {candidate.needsReview && (
          <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-xs">Flagged for Human Review</p>
              <p className="text-[11px] mt-0.5 text-amber-700 dark:text-amber-300">
                {candidate.parseNotes || 'Please verify candidate name, contact numbers and experience.'}
              </p>
            </div>
          </div>
        )}

        {/* Basic Contact Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
              Candidate Full Name *
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
              Email Address *
            </label>
            <input
              type="email"
              required
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
              Phone Number
            </label>
            <input
              type="text"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
            />
          </div>
        </div>

        {/* Role & Experience */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
              Current Designation
            </label>
            <input
              type="text"
              value={formData.currentDesignation}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  currentDesignation: e.target.value,
                  role: e.target.value,
                })
              }
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
              Location / City
            </label>
            <input
              type="text"
              value={formData.currentLocation}
              onChange={(e) => setFormData({ ...formData, currentLocation: e.target.value })}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
              Total Experience (Years)
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={formData.totalExperienceYears}
              onChange={(e) =>
                setFormData({ ...formData, totalExperienceYears: Number(e.target.value) })
              }
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {/* CTC & Notice */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
              Current CTC (LPA)
            </label>
            <input
              type="number"
              step="0.1"
              value={formData.currentCtc}
              onChange={(e) => setFormData({ ...formData, currentCtc: e.target.value })}
              placeholder="e.g. 6.5"
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
              Expected CTC (LPA)
            </label>
            <input
              type="number"
              step="0.1"
              value={formData.expectedCtc}
              onChange={(e) => setFormData({ ...formData, expectedCtc: e.target.value })}
              placeholder="e.g. 8.5"
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
              Notice Period (Days)
            </label>
            <input
              type="number"
              value={formData.noticePeriodDays}
              onChange={(e) => setFormData({ ...formData, noticePeriodDays: e.target.value })}
              placeholder="e.g. 30"
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {/* Skills Tag Input */}
        <div>
          <label className="block text-slate-600 dark:text-slate-300 font-medium mb-1">
            Skills & Competencies
          </label>
          <div className="flex items-center gap-2 mb-2">
            <input
              type="text"
              value={newSkill}
              onChange={(e) => setNewSkill(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSkill();
                }
              }}
              placeholder="Type a skill and press Enter or Add..."
              className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
            />
            <button
              type="button"
              onClick={handleAddSkill}
              className="h-8 px-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium hover:bg-slate-200 cursor-pointer"
            >
              Add Skill
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 p-2 rounded-lg bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 max-h-24 overflow-y-auto">
            {formData.skills.map((s) => (
              <span
                key={s}
                className="inline-flex items-center gap-1 bg-white dark:bg-slate-800 px-2 py-0.5 rounded text-[11px] font-medium text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700"
              >
                {s}
                <button
                  type="button"
                  onClick={() => handleRemoveSkill(s)}
                  className="text-slate-400 hover:text-rose-500 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>

        {/* Needs Review Toggle */}
        <div className="pt-2 flex items-center justify-between border-t border-slate-100 dark:border-slate-800">
          <div>
            <label className="font-medium text-slate-800 dark:text-slate-200">
              Needs Review Flag
            </label>
            <p className="text-[11px] text-slate-400">
              Uncheck when candidate attributes have been verified by HR.
            </p>
          </div>
          <input
            type="checkbox"
            checked={formData.needsReview}
            onChange={(e) => setFormData({ ...formData, needsReview: e.target.checked })}
            className="w-4 h-4 rounded text-blue-600"
          />
        </div>
      </form>
    </MasterModal>
  );
};
