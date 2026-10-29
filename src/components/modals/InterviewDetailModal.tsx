import React, { useState } from 'react';
import {
  X,
  Calendar,
  Clock,
  Video,
  MapPin,
  Phone,
  FileText,
  Star,
  CheckCircle,
  XCircle,
  AlertCircle,
  ExternalLink,
  Users,
  Briefcase,
  GraduationCap,
  Sparkles,
  MessageSquare,
  ThumbsUp,
  ThumbsDown,
  Pause,
  Download,
} from 'lucide-react';
import { Interview, InterviewRecommendation, InterviewPanelist, InterviewFeedback } from '../../types/hrms';
import { SectionLoader, ButtonLoader } from '../common/Loader';
import {
  useInterviewDetailQuery,
  useSubmitInterviewFeedbackMutation,
  useCancelInterviewMutation,
  useSubmitApplicationDecisionMutation,
} from '../../hooks/useHRMSQueries';
import { recruitmentService } from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';

interface InterviewDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  interviewId?: string | null;
  onOpenReschedule?: (interview: Interview) => void;
  onSuccess?: () => void;
}

export const InterviewDetailModal: React.FC<InterviewDetailModalProps> = ({
  isOpen,
  onClose,
  interviewId,
  onOpenReschedule,
  onSuccess,
}) => {
  const { currentUser, showToast } = useHRMS();
  const isHrOrAdmin = ['super_admin', 'hr_manager'].includes(currentUser?.role || '');

  const { data: interview, isLoading, refetch } = useInterviewDetailQuery(interviewId);

  // Resume Viewer State
  const [resumeBlobUrl, setResumeBlobUrl] = useState<string | null>(null);
  const [isLoadingResume, setIsLoadingResume] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);

  // Feedback Form State
  const [rating, setRating] = useState<number>(4);
  const [recommendation, setRecommendation] = useState<InterviewRecommendation>('select');
  const [strengths, setStrengths] = useState('');
  const [concerns, setConcerns] = useState('');
  const [comments, setComments] = useState('');
  const [isEditingFeedback, setIsEditingFeedback] = useState(false);

  // Decision Modal State
  const [showDecisionDialog, setShowDecisionDialog] = useState(false);
  const [decisionOutcome, setDecisionOutcome] = useState<'selected' | 'rejected'>('selected');
  const [decisionRemarks, setDecisionRemarks] = useState('');

  // Cancel Dialog State
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const submitFeedbackMutation = useSubmitInterviewFeedbackMutation();
  const submitDecisionMutation = useSubmitApplicationDecisionMutation();
  const cancelMutation = useCancelInterviewMutation();

  // Populate feedback form if user already submitted
  React.useEffect(() => {
    if (interview?.feedbacks && interview.feedbacks.length > 0) {
      // Find my feedback
      const myFb = interview.myFeedbackSubmitted
        ? interview.feedbacks[0]
        : null;
      if (myFb) {
        setRating(myFb.rating);
        setRecommendation(myFb.recommendation);
        setStrengths(myFb.strengths || '');
        setConcerns(myFb.concerns || '');
        setComments(myFb.comments || '');
      }
    }
  }, [interview]);

  const handleViewResume = async () => {
    if (!interview?.candidate?.id) return;
    setIsLoadingResume(true);
    setResumeError(null);
    try {
      const res = await recruitmentService.getResumeBlobUrl(interview.candidate.id);
      setResumeBlobUrl(res.url);
    } catch (err: any) {
      setResumeError(err?.message || 'Failed to stream resume');
    } finally {
      setIsLoadingResume(false);
    }
  };

  const handleCloseResume = () => {
    if (resumeBlobUrl) {
      URL.revokeObjectURL(resumeBlobUrl);
      setResumeBlobUrl(null);
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!interviewId) return;

    try {
      await submitFeedbackMutation.mutateAsync({
        interviewId,
        data: {
          rating,
          recommendation,
          strengths,
          concerns,
          comments,
        },
      });
      showToast('✓ Interview feedback submitted successfully');
      setIsEditingFeedback(false);
      refetch();
      if (onSuccess) onSuccess();
    } catch (err: any) {
      showToast(err?.message || 'Failed to submit feedback');
    }
  };

  const handleSubmitDecision = async () => {
    if (!interview?.applicationId) return;
    if (decisionOutcome === 'rejected' && !decisionRemarks.trim()) {
      showToast('Remarks are required when rejecting a candidate');
      return;
    }

    try {
      await submitDecisionMutation.mutateAsync({
        applicationId: interview.applicationId,
        data: {
          decision: decisionOutcome,
          remarks: decisionRemarks,
        },
      });
      showToast(`✓ Final decision "${decisionOutcome}" recorded!`);
      setShowDecisionDialog(false);
      refetch();
      if (onSuccess) onSuccess();
    } catch (err: any) {
      showToast(err?.message || 'Failed to submit decision');
    }
  };

  const handleConfirmCancel = async () => {
    if (!interviewId) return;
    try {
      await cancelMutation.mutateAsync({
        interviewId,
        reason: cancelReason,
      });
      showToast('Interview cancelled');
      setShowCancelDialog(false);
      refetch();
      if (onSuccess) onSuccess();
    } catch (err: any) {
      showToast(err?.message || 'Failed to cancel interview');
    }
  };

  if (!isOpen) return null;

  const dateStr = interview?.scheduledAt
    ? new Date(interview.scheduledAt).toLocaleDateString('en-IN', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        timeZone: 'Asia/Kolkata',
      })
    : '';

  const timeStr = interview?.scheduledAt
    ? new Date(interview.scheduledAt).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: 'Asia/Kolkata',
      })
    : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200 dark:border-zinc-800 shadow-2xl overflow-hidden my-6 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-800/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-300 flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {interview?.roundName || `Interview Round ${interview?.round || 1}`}
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    interview?.status === 'completed'
                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      : interview?.status === 'cancelled'
                      ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                      : 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300'
                  }`}
                >
                  {interview?.status}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {interview?.job?.title} · {interview?.job?.department}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isHrOrAdmin && interview?.status === 'scheduled' && onOpenReschedule && (
              <button
                type="button"
                onClick={() => onOpenReschedule(interview)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/50 hover:bg-purple-100 transition-colors cursor-pointer"
              >
                Reschedule
              </button>
            )}
            {isHrOrAdmin && interview?.status === 'scheduled' && (
              <button
                type="button"
                onClick={() => setShowCancelDialog(true)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        {isLoading ? (
          <SectionLoader minHeight={240} text="Loading interview details..." subtext="Retrieving candidate feedback and round progression" />
        ) : !interview ? (
          <div className="p-12 text-center text-xs text-rose-500">Failed to load interview details</div>
        ) : (
          <div className="p-5 sm:p-6 space-y-6 max-h-[78vh] overflow-y-auto">
            {/* Quick Metadata Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-100 dark:border-zinc-800">
              <div className="space-y-0.5">
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Date</span>
                <p className="text-xs font-bold text-slate-800 dark:text-white">{dateStr}</p>
              </div>
              <div className="space-y-0.5">
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Time (IST)</span>
                <p className="text-xs font-bold text-slate-800 dark:text-white">
                  {timeStr} ({interview.durationMinutes}m)
                </p>
              </div>
              <div className="space-y-0.5">
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Mode</span>
                <p className="text-xs font-bold text-slate-800 dark:text-white capitalize flex items-center gap-1">
                  {interview.mode === 'video' ? (
                    <Video className="w-3.5 h-3.5 text-purple-600" />
                  ) : interview.mode === 'phone' ? (
                    <Phone className="w-3.5 h-3.5 text-blue-600" />
                  ) : (
                    <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                  )}
                  {interview.mode.replace('_', ' ')}
                </p>
              </div>
              <div className="space-y-0.5">
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Meeting / Venue</span>
                {interview.mode === 'video' && interview.meetingLink ? (
                  <a
                    href={interview.meetingLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold text-purple-600 dark:text-purple-400 hover:underline truncate block"
                  >
                    Join Video Call →
                  </a>
                ) : (
                  <p className="text-xs font-bold text-slate-800 dark:text-white truncate">
                    {interview.location || 'Online'}
                  </p>
                )}
              </div>
            </div>

            {/* Candidate Summary (Strictly Privacy Protected) */}
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-zinc-800 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 text-white font-bold text-sm flex items-center justify-center shrink-0">
                    {interview.candidate?.name?.slice(0, 2).toUpperCase() || 'CA'}
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      {interview.candidate?.name}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {interview.candidate?.currentDesignation || 'Candidate'} ·{' '}
                      {interview.candidate?.totalExperienceYears ?? '?'} years experience
                    </p>
                  </div>
                </div>

                {/* View Resume Button */}
                {interview.candidate?.hasResume && (
                  <button
                    type="button"
                    onClick={handleViewResume}
                    disabled={isLoadingResume}
                    className="px-3 py-1.5 rounded-xl border border-purple-200 dark:border-purple-800 bg-purple-50/70 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 hover:bg-purple-100 text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  >
                    {isLoadingResume ? (
                      <ButtonLoader size="xs" text="Loading..." />
                    ) : (
                      <>
                        <FileText className="w-3.5 h-3.5" />
                        <span>View Resume</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Skills Tags */}
              {interview.candidate?.skills && Array.isArray(interview.candidate.skills) && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {interview.candidate.skills.map((skill: string, idx: number) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded-md text-[11px] bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 font-medium"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Resume Inline Preview Modal/Drawer if opened */}
            {resumeBlobUrl && (
              <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-purple-400" />
                    <span className="text-xs font-bold">Candidate Resume Preview</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={resumeBlobUrl}
                      download={`${interview.candidate?.name}_Resume.pdf`}
                      className="p-1 text-slate-400 hover:text-white transition-colors"
                      title="Download"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={handleCloseResume}
                      className="p-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="w-full h-96 rounded-xl overflow-hidden bg-white">
                  <iframe src={resumeBlobUrl} className="w-full h-full border-0" title="Resume Document" />
                </div>
              </div>
            )}

            {/* Job Description (Full JD) */}
            <div className="space-y-2">
              <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                Job Description & Requirements
              </h5>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-100 dark:border-zinc-800 text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap max-h-48 overflow-y-auto">
                {interview.job?.description || 'No description provided.'}
              </div>
            </div>

            {/* Panel Members */}
            <div className="space-y-2">
              <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                Interview Panel Members
              </h5>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {interview.panelists.map((p: InterviewPanelist, idx: number) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-100 dark:border-zinc-800 bg-white dark:bg-zinc-850"
                  >
                    <div className="w-7 h-7 rounded-full bg-slate-100 dark:bg-zinc-700 text-slate-700 dark:text-white font-bold text-xs flex items-center justify-center shrink-0">
                      {p.name?.slice(0, 2).toUpperCase() || 'P'}
                    </div>
                    <div className="truncate">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{p.name}</p>
                      <p className="text-[10px] text-slate-400 truncate">
                        {p.designation} · {p.department}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Feedback Section */}
            <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 space-y-4">
              <div className="flex items-center justify-between">
                <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Interview Evaluation & Feedback
                </h5>
                {interview.feedbackProgress && (
                  <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400">
                    Feedback progress: {interview.feedbackProgress}
                  </span>
                )}
              </div>

              {/* HR / Admin View of all submitted feedbacks */}
              {isHrOrAdmin && interview.feedbacks && interview.feedbacks.length > 0 && (
                <div className="space-y-3">
                  {interview.feedbacks.map((fb: InterviewFeedback) => (
                    <div
                      key={fb.id}
                      className="p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-700 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-slate-900 dark:text-white">
                            {fb.interviewerName || 'Interviewer'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                              fb.recommendation === 'select'
                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                                : fb.recommendation === 'reject'
                                ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300'
                                : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                            }`}
                          >
                            {fb.recommendation}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 text-amber-500">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              className={`w-3.5 h-3.5 ${
                                i < fb.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-zinc-600'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      {fb.strengths && (
                        <p className="text-[11px] text-slate-700 dark:text-slate-300">
                          <strong className="text-emerald-600 dark:text-emerald-400">Strengths:</strong> {fb.strengths}
                        </p>
                      )}
                      {fb.concerns && (
                        <p className="text-[11px] text-slate-700 dark:text-slate-300">
                          <strong className="text-rose-600 dark:text-rose-400">Concerns:</strong> {fb.concerns}
                        </p>
                      )}
                      {fb.comments && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 italic">
                          "{fb.comments}"
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Panelist Self Feedback Form */}
              {(!interview.myFeedbackSubmitted || isEditingFeedback) && interview.status !== 'cancelled' ? (
                <form
                  onSubmit={handleSubmitFeedback}
                  className="p-4 rounded-2xl border border-purple-200 dark:border-purple-800/80 bg-purple-50/30 dark:bg-purple-950/20 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      Submit Your Candidate Assessment
                    </p>
                    <span className="text-[10px] text-slate-400">Advisory to HR</span>
                  </div>

                  {/* Star Rating */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Overall Rating (1 - 5)
                    </label>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          className="p-1 hover:scale-110 transition-transform cursor-pointer"
                        >
                          <Star
                            className={`w-6 h-6 ${
                              star <= rating
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-300 dark:text-zinc-600'
                            }`}
                          />
                        </button>
                      ))}
                      <span className="text-xs font-bold text-slate-600 dark:text-slate-400 ml-2">
                        {rating} of 5
                      </span>
                    </div>
                  </div>

                  {/* Recommendation Buttons */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Recommendation
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setRecommendation('select')}
                        className={`flex items-center justify-center gap-1.5 p-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          recommendation === 'select'
                            ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                            : 'border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span>Select</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setRecommendation('reject')}
                        className={`flex items-center justify-center gap-1.5 p-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          recommendation === 'reject'
                            ? 'bg-rose-600 border-rose-600 text-white shadow-sm'
                            : 'border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50'
                        }`}
                      >
                        <ThumbsDown className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setRecommendation('hold')}
                        className={`flex items-center justify-center gap-1.5 p-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          recommendation === 'hold'
                            ? 'bg-amber-600 border-amber-600 text-white shadow-sm'
                            : 'border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50'
                        }`}
                      >
                        <Pause className="w-3.5 h-3.5" />
                        <span>Hold</span>
                      </button>
                    </div>
                  </div>

                  {/* Strengths & Concerns */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Key Strengths
                      </label>
                      <textarea
                        rows={2}
                        value={strengths}
                        onChange={(e) => setStrengths(e.target.value)}
                        placeholder="e.g. Strong system design fundamentals..."
                        className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Concerns / Gaps
                      </label>
                      <textarea
                        rows={2}
                        value={concerns}
                        onChange={(e) => setConcerns(e.target.value)}
                        placeholder="e.g. Limited experience in Kubernetes deployment..."
                        className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      General Observations & Comments
                    </label>
                    <textarea
                      rows={2}
                      value={comments}
                      onChange={(e) => setComments(e.target.value)}
                      placeholder="Additional remarks for HR review..."
                      className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    {isEditingFeedback && (
                      <button
                        type="button"
                        onClick={() => setIsEditingFeedback(false)}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={submitFeedbackMutation.isPending}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 active:scale-95 shadow-md cursor-pointer transition-all inline-flex items-center justify-center min-w-[120px]"
                    >
                      {submitFeedbackMutation.isPending ? <ButtonLoader size="xs" text="Saving..." /> : 'Submit Feedback'}
                    </button>
                  </div>
                </form>
              ) : interview.myFeedbackSubmitted && !isEditingFeedback ? (
                <div className="p-3.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-300 font-bold">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    <span>Your interview feedback has been submitted.</span>
                  </div>
                  {['interview_scheduled', 'interviewed'].includes(interview.applicationStage || '') && (
                    <button
                      type="button"
                      onClick={() => setIsEditingFeedback(true)}
                      className="text-xs text-emerald-700 dark:text-emerald-300 font-semibold underline cursor-pointer"
                    >
                      Edit Feedback
                    </button>
                  )}
                </div>
              ) : null}

              {/* HR Make Final Decision Action */}
              {isHrOrAdmin && interview.canDecide && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setShowDecisionDialog(true)}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>Make Final Candidate Decision (Selected / Rejected)</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Decision Dialog Modal */}
        {showDecisionDialog && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/50 backdrop-blur-2xs">
            <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-slate-200 dark:border-zinc-800 shadow-2xl space-y-4 animate-in zoom-in-95">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Final Decision: {interview?.candidate?.name}
              </h4>
              <p className="text-xs text-slate-500">
                Feedback from interviewers is advisory. HR makes the official status determination.
              </p>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDecisionOutcome('selected')}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    decisionOutcome === 'selected'
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'border-slate-200 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>Select Candidate</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDecisionOutcome('rejected')}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    decisionOutcome === 'rejected'
                      ? 'bg-rose-600 border-rose-600 text-white'
                      : 'border-slate-200 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <XCircle className="w-4 h-4" />
                  <span>Reject Candidate</span>
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Decision Remarks {decisionOutcome === 'rejected' && <span className="text-rose-500">*</span>}
                </label>
                <textarea
                  rows={2}
                  value={decisionRemarks}
                  onChange={(e) => setDecisionRemarks(e.target.value)}
                  placeholder={
                    decisionOutcome === 'rejected'
                      ? 'State reason for rejection (required)...'
                      : 'Add selection notes or next steps...'
                  }
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDecisionDialog(false)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSubmitDecision}
                  disabled={submitDecisionMutation.isPending}
                  className="px-4 py-1.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 inline-flex items-center justify-center min-w-[130px]"
                >
                  {submitDecisionMutation.isPending ? <ButtonLoader size="xs" text="Confirming..." /> : 'Confirm Decision'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Cancel Confirmation Dialog */}
        {showCancelDialog && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/50 backdrop-blur-2xs">
            <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-slate-200 dark:border-zinc-800 shadow-2xl space-y-4 animate-in zoom-in-95">
              <h4 className="text-sm font-bold text-rose-600 dark:text-rose-400">Cancel Interview</h4>
              <p className="text-xs text-slate-500">
                All assigned panelists will be notified of the cancellation immediately.
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Reason for Cancellation
                </label>
                <textarea
                  rows={2}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g. Candidate rescheduled, position filled, etc."
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCancelDialog(false)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400"
                >
                  Keep Scheduled
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCancel}
                  disabled={cancelMutation.isPending}
                  className="px-4 py-1.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 inline-flex items-center justify-center min-w-[140px]"
                >
                  {cancelMutation.isPending ? <ButtonLoader size="xs" text="Cancelling..." /> : 'Confirm Cancellation'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
