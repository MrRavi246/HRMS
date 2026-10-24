import React, { useState } from 'react';
import {
  Phone,
  PhoneCall,
  Calendar,
  CheckCircle,
  XCircle,
  Clock,
  UserCheck,
  Ban,
  AlertTriangle,
  ArrowRight,
  Filter,
  MessageSquare,
  Sparkles,
  ExternalLink,
  ChevronRight,
  Info,
  X,
  FileText,
  Award,
  Download,
} from 'lucide-react';
import { JobOpening, JobApplication, ApplicationStage, CallStatus } from '../../types/hrms';
import {
  useJobApplicationsQuery,
  useUpdateApplicationCallMutation,
  useUpdateApplicationStageMutation,
  useRecordOfferDecisionMutation,
} from '../../hooks/useHRMSQueries';
import { useHRMS } from '../../context/HRMSContext';
import { ScheduleInterviewModal } from '../modals/ScheduleInterviewModal';
import { LetterWizardModal } from '../modals/LetterWizardModal';
import { CompleteHiringModal } from '../modals/CompleteHiringModal';

interface PipelineBoardProps {
  job: JobOpening;
  onOpenMatches: () => void;
  onEditJob: () => void;
}

const STAGES: Array<{ id: ApplicationStage | 'interview' | 'offer'; label: string; stages: ApplicationStage[] }> = [
  { id: 'new', label: 'New Applicants', stages: ['new'] },
  { id: 'shortlisted', label: 'Shortlisted', stages: ['shortlisted'] },
  { id: 'interview', label: 'Interview', stages: ['interview_scheduled', 'interviewed'] },
  { id: 'selected', label: 'Selected', stages: ['selected'] },
  { id: 'offer', label: 'Offer', stages: ['offer_sent', 'offer_accepted', 'offer_declined'] },
  { id: 'hired', label: 'Hired', stages: ['hired'] },
  { id: 'rejected', label: 'Rejected', stages: ['rejected', 'withdrawn'] },
];

export const PipelineBoard: React.FC<PipelineBoardProps> = ({
  job,
  onOpenMatches,
  onEditJob,
}) => {
  const { showToast, setModalState } = useHRMS();

  // Sub-filter for shortlisted column: 'all' | 'pending' | 'called'
  const [shortlistFilter, setShortlistFilter] = useState<'all' | 'pending' | 'called'>('all');

  // Call status dialog state
  const [callDialogApp, setCallDialogApp] = useState<JobApplication | null>(null);
  const [callOutcome, setCallOutcome] = useState<CallStatus>('called');
  const [callNotes, setCallNotes] = useState('');
  const [callDateTime, setCallDateTime] = useState(() => {
    const now = new Date();
    // format as YYYY-MM-DDTHH:mm for datetime-local input
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });

  // Reject dialog state
  const [rejectDialogApp, setRejectDialogApp] = useState<JobApplication | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Schedule Interview modal state
  const [scheduleModalApp, setScheduleModalApp] = useState<JobApplication | null>(null);

  // Letter wizard modal state
  const [letterModal, setLetterModal] = useState<{
    isOpen: boolean;
    type: 'offer' | 'appointment' | 'confirmation' | 'termination';
    applicationId?: string;
    employeeId?: string;
    candidateName?: string;
  }>({ isOpen: false, type: 'offer' });

  // Complete Hiring modal state
  const [hiringModalApp, setHiringModalApp] = useState<JobApplication | null>(null);

  const { data: applications = [], isLoading, refetch } = useJobApplicationsQuery(job.id);
  const callMutation = useUpdateApplicationCallMutation();
  const stageMutation = useUpdateApplicationStageMutation();
  const recordOfferDecisionMutation = useRecordOfferDecisionMutation();

  const handleRecordOfferDecision = async (
    app: JobApplication,
    decision: 'offer_accepted' | 'offer_declined',
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    let reason = '';
    if (decision === 'offer_declined') {
      const inputReason = window.prompt('Please enter the reason for offer decline:');
      if (inputReason === null) return;
      reason = inputReason.trim() || 'Candidate declined employment offer';
    }

    try {
      await recordOfferDecisionMutation.mutateAsync({
        applicationId: app.id,
        data: { decision, reason },
      });
      showToast(
        decision === 'offer_accepted'
          ? '✓ Offer accepted! Candidate is ready for complete hiring.'
          : 'Candidate marked as offer declined.'
      );
      refetch();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update offer decision');
    }
  };

  const handleOpenCallDialog = (app: JobApplication, e: React.MouseEvent) => {
    e.stopPropagation();
    setCallDialogApp(app);
    setCallOutcome((app.callStatus as CallStatus) || 'called');
    setCallNotes(app.callNotes || '');
    const now = new Date();
    setCallDateTime(new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
  };

  const handleSubmitCallOutcome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!callDialogApp) return;

    try {
      await callMutation.mutateAsync({
        applicationId: callDialogApp.id,
        jobId: job.id,
        data: {
          callStatus: callOutcome,
          calledAt: new Date(callDateTime).toISOString(),
          notes: callNotes,
        },
      });
      showToast(`Call status updated to ${callOutcome.replace(/_/g, ' ')}!`);
      setCallDialogApp(null);
      refetch();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update call status');
    }
  };

  const handleOpenRejectDialog = (app: JobApplication, e: React.MouseEvent) => {
    e.stopPropagation();
    setRejectDialogApp(app);
    setRejectionReason('');
  };

  const handleSubmitRejection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectDialogApp) return;
    if (!rejectionReason.trim()) {
      showToast('Rejection reason is required.');
      return;
    }

    try {
      await stageMutation.mutateAsync({
        applicationId: rejectDialogApp.id,
        jobId: job.id,
        data: {
          stage: 'rejected',
          rejectionReason,
        },
      });
      showToast('Candidate moved to rejected stage.');
      setRejectDialogApp(null);
      refetch();
    } catch (err: any) {
      showToast(err?.message || 'Failed to reject candidate');
    }
  };

  const handleAdvanceStage = async (app: JobApplication, nextStage: ApplicationStage, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await stageMutation.mutateAsync({
        applicationId: app.id,
        jobId: job.id,
        data: { stage: nextStage },
      });
      showToast(`Moved to ${nextStage.replace(/_/g, ' ')}.`);
      refetch();
    } catch (err: any) {
      showToast(err?.message || 'Stage transition error');
    }
  };

  const handleOpenProfile = (app: JobApplication) => {
    if (app.candidate) {
      setModalState((prev) => ({
        ...prev,
        candidateProfile: {
          ...app.candidate,
          jobTitle: job.title,
          jobOpeningId: job.id,
          matchScore: app.matchScore ?? app.candidate?.matchScore ?? 85,
        } as any,
      }));
    }
  };

  function formatCallDate(iso?: string | null): string {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      return d.toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return iso;
    }
  }

  return (
    <div className="space-y-4">
      {/* Job Pipeline Header Banner */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {job.title}
            </h2>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider ${
                job.status === 'active'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900'
                  : 'bg-slate-100 text-slate-600 border border-slate-200'
              }`}
            >
              {job.status}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {job.department} · {job.location} · {job.vacancies} open position(s) · {job.salaryRange}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onEditJob}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-colors cursor-pointer"
          >
            Edit Job
          </button>
          <button
            type="button"
            onClick={onOpenMatches}
            className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold shadow-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Find & Match Candidates</span>
          </button>
        </div>
      </div>

      {/* Kanban Stages Board */}
      <div className="flex gap-4 overflow-x-auto pb-4 items-start min-h-[550px]">
        {STAGES.map((col) => {
          let colApps = applications.filter((a) => col.stages.includes(a.stage as ApplicationStage));

          if (col.id === 'shortlisted' && shortlistFilter !== 'all') {
            colApps = colApps.filter((a) =>
              shortlistFilter === 'called' ? a.callStatus === 'called' : a.callStatus !== 'called'
            );
          }

          return (
            <div
              key={col.id}
              className="w-72 shrink-0 rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex flex-col max-h-[750px]"
            >
              {/* Column Header */}
              <div className="p-3.5 border-b border-slate-200/80 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40 rounded-t-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-slate-800 dark:text-slate-200">
                      {col.label}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono">
                      {colApps.length}
                    </span>
                  </div>
                </div>

                {/* Sub-filter tabs for Shortlisted Column */}
                {col.id === 'shortlisted' && (
                  <div className="flex rounded-lg bg-slate-200/70 dark:bg-slate-800 p-0.5 text-[10px] font-medium">
                    <button
                      type="button"
                      onClick={() => setShortlistFilter('all')}
                      className={`flex-1 py-1 rounded-md transition-colors cursor-pointer ${
                        shortlistFilter === 'all'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white font-bold shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      onClick={() => setShortlistFilter('pending')}
                      className={`flex-1 py-1 rounded-md transition-colors cursor-pointer ${
                        shortlistFilter === 'pending'
                          ? 'bg-amber-500 text-white font-bold shadow-2xs'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      Call Pending
                    </button>
                    <button
                      type="button"
                      onClick={() => setShortlistFilter('called')}
                      className={`flex-1 py-1 rounded-md transition-colors cursor-pointer ${
                        shortlistFilter === 'called'
                          ? 'bg-emerald-600 text-white font-bold shadow-2xs'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      Called
                    </button>
                  </div>
                )}
              </div>

              {/* Column Content */}
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                {isLoading ? (
                  <div className="py-8 text-center text-xs text-slate-400">Loading cards...</div>
                ) : colApps.length === 0 ? (
                  <div className="py-8 text-center text-[11px] text-slate-400 dark:text-slate-500 italic">
                    No candidates in this stage
                  </div>
                ) : (
                  colApps.map((app) => {
                    const c = app.candidate;
                    const isCalled = app.callStatus === 'called';
                    const canSchedule = app.canScheduleInterview;

                    return (
                      <div
                        key={app.id}
                        onClick={() => handleOpenProfile(app)}
                        className="p-3 rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/80 shadow-2xs hover:shadow-md transition-all cursor-pointer space-y-2.5 group"
                      >
                        {/* Candidate Top */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
                              {c?.name}
                            </h4>
                            <p className="text-[10px] text-slate-500 truncate">
                              {c?.currentDesignation || c?.role || 'Applicant'} · {c?.totalExperienceYears ?? '?'} yrs
                            </p>
                          </div>
                          {app.matchScore !== null && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 shrink-0">
                              {app.matchScore}%
                            </span>
                          )}
                        </div>

                        {/* Call Status Badge for Shortlisted cards */}
                        {app.stage === 'shortlisted' && (
                          <div className="pt-1 border-t border-slate-100 dark:border-slate-700/60">
                            {isCalled ? (
                              <div className="p-2 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-[11px] text-emerald-800 dark:text-emerald-300 space-y-0.5">
                                <div className="flex items-center justify-between font-semibold">
                                  <span className="inline-flex items-center gap-1">
                                    <CheckCircle className="w-3 h-3 text-emerald-600" />
                                    Called
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => handleOpenCallDialog(app, e)}
                                    className="text-[9px] text-emerald-700 dark:text-emerald-300 underline cursor-pointer"
                                  >
                                    Edit
                                  </button>
                                </div>
                                <p className="text-[10px] text-emerald-700 dark:text-emerald-400">
                                  {formatCallDate(app.calledAt)} by {app.calledByName || 'HR'}
                                </p>
                                {app.callNotes && (
                                  <p className="text-[10px] italic text-emerald-900 dark:text-emerald-200 line-clamp-1">
                                    "{app.callNotes}"
                                  </p>
                                )}
                              </div>
                            ) : (
                              <div className="flex items-center justify-between p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900">
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                                  <Clock className="w-3 h-3 text-amber-600" />
                                  Call Remaining
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => handleOpenCallDialog(app, e)}
                                  className="px-2 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold transition-colors cursor-pointer shadow-2xs"
                                >
                                  Mark Called
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Rejection Reason Badge if rejected */}
                        {app.stage === 'rejected' && app.rejectionReason && (
                          <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-[10px] text-rose-700 dark:text-rose-300">
                            <span className="font-semibold block mb-0.5">Reason:</span>
                            <span className="italic">{app.rejectionReason}</span>
                          </div>
                        )}

                        {/* Interactive Transition Actions */}
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between gap-1.5 text-[10px]">
                          {/* Reject Button (allowed from any stage before hired) */}
                          {app.stage !== 'hired' && app.stage !== 'rejected' && app.stage !== 'withdrawn' && (
                            <button
                              type="button"
                              onClick={(e) => handleOpenRejectDialog(app, e)}
                              className="px-2 py-1 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-semibold transition-colors cursor-pointer"
                            >
                              Reject
                            </button>
                          )}

                          {/* Specific Stage Forward Buttons */}
                          {app.stage === 'new' && (
                            <button
                              type="button"
                              onClick={(e) => handleAdvanceStage(app, 'shortlisted', e)}
                              className="ml-auto px-2.5 py-1 rounded-md bg-purple-600 hover:bg-purple-700 text-white font-semibold transition-colors cursor-pointer inline-flex items-center gap-1"
                            >
                              <span>Shortlist</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}

                          {app.stage === 'shortlisted' && (
                            <div className="ml-auto relative group/tooltip">
                              <button
                                type="button"
                                disabled={!canSchedule}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setScheduleModalApp(app);
                                }}
                                className={`px-2.5 py-1 rounded-md font-semibold transition-colors inline-flex items-center gap-1 ${
                                  canSchedule
                                    ? 'bg-[#112349] dark:bg-white text-white dark:text-slate-900 cursor-pointer shadow-2xs hover:bg-[#1a346b]'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                <Calendar className="w-3 h-3" />
                                <span>Schedule Interview</span>
                              </button>
                              {!canSchedule && (
                                <div className="absolute right-0 bottom-full mb-1.5 hidden group-hover/tooltip:block w-48 p-2 rounded-lg bg-slate-900 text-white text-[10px] shadow-lg z-30 pointer-events-none">
                                  Candidate must be called and marked "Called" before interview can be scheduled.
                                </div>
                              )}
                            </div>
                          )}

                          {app.stage === 'interview_scheduled' && (
                            <button
                              type="button"
                              onClick={(e) => handleAdvanceStage(app, 'interviewed', e)}
                              className="ml-auto px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold transition-colors cursor-pointer inline-flex items-center gap-1"
                            >
                              <span>Mark Interviewed</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}

                          {app.stage === 'interviewed' && (
                            <button
                              type="button"
                              onClick={(e) => handleAdvanceStage(app, 'selected', e)}
                              className="ml-auto px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-colors cursor-pointer inline-flex items-center gap-1"
                            >
                              <UserCheck className="w-3 h-3" />
                              <span>Select Candidate</span>
                            </button>
                          )}

                          {app.stage === 'selected' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setLetterModal({
                                  isOpen: true,
                                  type: 'offer',
                                  applicationId: app.id,
                                  candidateName: app.candidate?.name,
                                });
                              }}
                              className="ml-auto px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 shadow-xs"
                            >
                              <FileText className="w-3 h-3" />
                              <span>Generate Offer Letter</span>
                            </button>
                          )}

                          {app.stage === 'offer_sent' && (
                            <div className="ml-auto flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                onClick={(e) => handleRecordOfferDecision(app, 'offer_accepted', e)}
                                className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 shadow-xs text-xs"
                              >
                                <CheckCircle className="w-3 h-3" />
                                <span>Accepted</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleRecordOfferDecision(app, 'offer_declined', e)}
                                className="px-2 py-1 rounded-md border border-slate-300 dark:border-zinc-600 text-slate-600 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 transition-colors cursor-pointer text-xs"
                              >
                                <span>Declined</span>
                              </button>
                              <button
                                type="button"
                                title="View / Re-issue Offer Letter"
                                onClick={() => {
                                  setLetterModal({
                                    isOpen: true,
                                    type: 'offer',
                                    applicationId: app.id,
                                    candidateName: app.candidate?.name,
                                  });
                                }}
                                className="p-1 rounded-md text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                              >
                                <FileText className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}

                          {app.stage === 'offer_accepted' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setHiringModalApp(app);
                              }}
                              className="ml-auto px-3 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 shadow-sm shadow-emerald-600/30 animate-pulse"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Complete Hiring</span>
                            </button>
                          )}

                          {app.stage === 'hired' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setLetterModal({
                                  isOpen: true,
                                  type: 'appointment',
                                  applicationId: app.id,
                                  employeeId: app.candidate?.employeeId || undefined,
                                  candidateName: app.candidate?.name,
                                });
                              }}
                              className="ml-auto px-2.5 py-1 rounded-md border border-emerald-300 dark:border-emerald-700/60 bg-emerald-50/60 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 text-xs"
                            >
                              <Award className="w-3 h-3" />
                              <span>Appointment Letter</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Mark Called Modal Dialog */}
      {callDialogApp && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center font-bold">
                  <PhoneCall className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Update Call Status
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {callDialogApp.candidate?.name} · {callDialogApp.candidate?.phone}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCallDialogApp(null)}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitCallOutcome} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Call Outcome
                </label>
                <select
                  value={callOutcome}
                  onChange={(e) => setCallOutcome(e.target.value as CallStatus)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 font-medium outline-none"
                >
                  <option value="called">Called & Connected (Enables Interview Scheduling)</option>
                  <option value="not_reachable">Not Reachable / Busy</option>
                  <option value="callback_requested">Callback Requested</option>
                  <option value="pending">Pending (Call Remaining)</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Call Date & Time
                </label>
                <input
                  type="datetime-local"
                  value={callDateTime}
                  onChange={(e) => setCallDateTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 font-mono outline-none"
                  required
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Call Discussion Notes
                </label>
                <textarea
                  rows={3}
                  placeholder="e.g. Candidate confirmed notice period of 15 days, current CTC 4 LPA, ready for in-person interview..."
                  value={callNotes}
                  onChange={(e) => setCallNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 outline-none leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setCallDialogApp(null)}
                  className="px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={callMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer shadow-xs text-xs"
                >
                  Save Call Outcome
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Candidate Modal Dialog */}
      {rejectDialogApp && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center font-bold">
                  <Ban className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Reject Candidate
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {rejectDialogApp.candidate?.name} · Stage: {rejectDialogApp.stage}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRejectDialogApp(null)}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitRejection} className="space-y-3.5 text-xs">
              <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-[11px]">
                A specific rejection reason is mandatory and will be recorded in the candidate activity audit log.
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Rejection Reason <span className="text-rose-500">*</span>
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {[
                    'Expected CTC exceeds budget',
                    'Notice period too long (>60 days)',
                    'Technical evaluation failed',
                    'Skill mismatch for role',
                    'Not reachable after multiple attempts',
                    'Candidate declined offer',
                    'Location mismatch / unwilling to relocate',
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setRejectionReason(preset)}
                      className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] cursor-pointer"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  placeholder="Specify detailed reason for rejection..."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 outline-none leading-relaxed"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setRejectDialogApp(null)}
                  className="px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={stageMutation.isPending || !rejectionReason.trim()}
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer shadow-xs text-xs disabled:opacity-50"
                >
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Schedule Interview Modal */}
      {scheduleModalApp && (
        <ScheduleInterviewModal
          isOpen={Boolean(scheduleModalApp)}
          onClose={() => setScheduleModalApp(null)}
          application={scheduleModalApp}
          onSuccess={refetch}
        />
      )}

      {/* Letter Wizard Modal (Offer / Appointment / Confirmation / Termination) */}
      {letterModal.isOpen && (
        <LetterWizardModal
          isOpen={letterModal.isOpen}
          onClose={() => setLetterModal({ isOpen: false, type: 'offer' })}
          type={letterModal.type}
          applicationId={letterModal.applicationId}
          employeeId={letterModal.employeeId}
          candidateName={letterModal.candidateName}
          onSuccess={() => {
            refetch();
          }}
        />
      )}

      {/* Complete Hiring Modal */}
      {hiringModalApp && (
        <CompleteHiringModal
          isOpen={Boolean(hiringModalApp)}
          onClose={() => setHiringModalApp(null)}
          applicationId={hiringModalApp.id}
          candidate={{
            id: hiringModalApp.candidate?.id || hiringModalApp.candidateId,
            name: hiringModalApp.candidate?.name || 'Candidate',
            email: hiringModalApp.candidate?.email || '',
            phone: hiringModalApp.candidate?.phone || '',
            role: job.title,
            expectedCtc: hiringModalApp.candidate?.expectedCtc,
            currentLocation: hiringModalApp.candidate?.currentLocation,
            avatar: hiringModalApp.candidate?.avatar,
          }}
          jobTitle={job.title}
          jobDepartment={job.department}
          onHiredSuccess={() => {
            refetch();
          }}
          onOpenAppointmentWizard={(empId) => {
            setLetterModal({
              isOpen: true,
              type: 'appointment',
              applicationId: hiringModalApp.id,
              employeeId: empId,
              candidateName: hiringModalApp.candidate?.name,
            });
          }}
        />
      )}
    </div>
  );
};
