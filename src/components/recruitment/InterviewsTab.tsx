import React, { useState, useMemo } from 'react';
import {
  Calendar,
  Clock,
  Video,
  MapPin,
  Phone,
  Search,
  Filter,
  CheckCircle,
  XCircle,
  ChevronRight,
  UserCheck,
  Star,
  Users,
  AlertCircle,
  Plus,
} from 'lucide-react';
import { Interview, JobOpening } from '../../types/hrms';
import {
  useInterviewsQuery,
  useSubmitApplicationDecisionMutation,
} from '../../hooks/useHRMSQueries';
import { InterviewDetailModal } from '../modals/InterviewDetailModal';
import { ScheduleInterviewModal } from '../modals/ScheduleInterviewModal';
import { useHRMS } from '../../context/HRMSContext';

interface InterviewsTabProps {
  jobOpenings: JobOpening[];
  showToast: (msg: string) => void;
}

export const InterviewsTab: React.FC<InterviewsTabProps> = ({ jobOpenings, showToast }) => {
  // Filter States
  const [selectedJobId, setSelectedJobId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState<'all' | 'upcoming' | 'today' | 'past'>('upcoming');

  // Modals
  const [activeInterviewId, setActiveInterviewId] = useState<string | null>(null);
  const [interviewToReschedule, setInterviewToReschedule] = useState<Interview | null>(null);

  // Decision Modal State
  const [decisionAppId, setDecisionAppId] = useState<string | null>(null);
  const [decisionCandidateName, setDecisionCandidateName] = useState<string>('');
  const [decisionOutcome, setDecisionOutcome] = useState<'selected' | 'rejected'>('selected');
  const [decisionRemarks, setDecisionRemarks] = useState('');

  const submitDecisionMutation = useSubmitApplicationDecisionMutation();

  // Fetch interviews
  const { data: interviews = [], isLoading, refetch } = useInterviewsQuery({
    jobId: selectedJobId !== 'all' ? selectedJobId : undefined,
    status: statusFilter !== 'all' ? statusFilter : undefined,
  });

  // Filtered interviews
  const filteredInterviews = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);

    return interviews.filter((item) => {
      // Search
      if (search.trim()) {
        const q = search.toLowerCase();
        const candName = item.candidate?.name?.toLowerCase() || '';
        const jobTitle = item.job?.title?.toLowerCase() || '';
        const roundName = item.roundName?.toLowerCase() || '';
        if (!candName.includes(q) && !jobTitle.includes(q) && !roundName.includes(q)) {
          return false;
        }
      }

      // Date Filter
      const interviewDate = new Date(item.scheduledAt).toISOString().slice(0, 10);
      if (dateFilter === 'today') {
        return interviewDate === todayStr;
      }
      if (dateFilter === 'upcoming') {
        return new Date(item.endsAt).getTime() >= now.getTime() - 30 * 60000;
      }
      if (dateFilter === 'past') {
        return new Date(item.endsAt).getTime() < now.getTime() - 30 * 60000;
      }

      return true;
    });
  }, [interviews, search, dateFilter]);

  // Group by day
  const groupedByDay = useMemo(() => {
    const groups: { [dateStr: string]: { label: string; date: Date; items: Interview[] } } = {};

    const todayStr = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().slice(0, 10);

    for (const item of filteredInterviews) {
      const d = new Date(item.scheduledAt);
      const dateKey = d.toISOString().slice(0, 10);

      if (!groups[dateKey]) {
        let label = d.toLocaleDateString('en-IN', {
          weekday: 'long',
          month: 'short',
          day: 'numeric',
          timeZone: 'Asia/Kolkata',
        });
        if (dateKey === todayStr) label = `Today · ${label}`;
        else if (dateKey === tomorrowStr) label = `Tomorrow · ${label}`;

        groups[dateKey] = { label, date: d, items: [] };
      }
      groups[dateKey].items.push(item);
    }

    return Object.values(groups).sort((a, b) => a.date.getTime() - b.date.getTime());
  }, [filteredInterviews]);

  const handleOpenDecision = (item: Interview, e: React.MouseEvent) => {
    e.stopPropagation();
    setDecisionAppId(item.applicationId);
    setDecisionCandidateName(item.candidate?.name || 'Candidate');
    setDecisionOutcome('selected');
    setDecisionRemarks('');
  };

  const handleConfirmDecision = async () => {
    if (!decisionAppId) return;
    if (decisionOutcome === 'rejected' && !decisionRemarks.trim()) {
      showToast('Remarks are required when rejecting a candidate');
      return;
    }

    try {
      await submitDecisionMutation.mutateAsync({
        applicationId: decisionAppId,
        data: {
          decision: decisionOutcome,
          remarks: decisionRemarks,
        },
      });
      showToast(`✓ Candidate ${decisionOutcome === 'selected' ? 'Selected' : 'Rejected'}!`);
      setDecisionAppId(null);
      refetch();
    } catch (err: any) {
      showToast(err?.message || 'Failed to submit decision');
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Quick Date Tabs */}
          <div className="flex rounded-xl bg-slate-100 dark:bg-zinc-800 p-1 text-xs font-semibold">
            {(['upcoming', 'today', 'past', 'all'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setDateFilter(tab)}
                className={`px-3 py-1.5 rounded-lg capitalize transition-all cursor-pointer ${
                  dateFilter === tab
                    ? 'bg-white dark:bg-zinc-700 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative min-w-[240px]">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search candidate, job or round..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>
        </div>

        {/* Dropdown Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-zinc-800/80">
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
              Job Opening
            </label>
            <select
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
            >
              <option value="all">All Job Openings ({jobOpenings.length})</option>
              {jobOpenings.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
              Interview Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
            >
              <option value="all">All Statuses</option>
              <option value="scheduled">Scheduled</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>
      </div>

      {/* Calendar List Grouped by Day */}
      {isLoading ? (
        <div className="p-16 text-center text-xs text-slate-400">Loading scheduled interviews...</div>
      ) : groupedByDay.length === 0 ? (
        <div className="p-16 text-center rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 space-y-3">
          <Calendar className="w-10 h-10 mx-auto text-slate-300 dark:text-zinc-600" />
          <h4 className="text-sm font-bold text-slate-800 dark:text-white">No interviews found</h4>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            No interview rounds match your current filter settings. Schedule an interview from the Shortlisted pipeline column.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByDay.map((group) => (
            <div key={group.label} className="space-y-3">
              {/* Day Header */}
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-purple-600" />
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  {group.label}
                </h4>
                <span className="text-[10px] font-bold text-slate-400">
                  ({group.items.length} interview{group.items.length > 1 ? 's' : ''})
                </span>
              </div>

              {/* Day's Interviews Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {group.items.map((item) => {
                  const scheduledTime = new Date(item.scheduledAt).toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                    timeZone: 'Asia/Kolkata',
                  });

                  return (
                    <div
                      key={item.id}
                      onClick={() => setActiveInterviewId(item.id)}
                      className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 shadow-2xs hover:shadow-md transition-all cursor-pointer space-y-3 group"
                    >
                      {/* Top Row: Time, Mode & Status */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {scheduledTime} ({item.durationMinutes}m)
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500 capitalize flex items-center gap-1">
                            {item.mode === 'video' ? (
                              <Video className="w-3 h-3 text-purple-600" />
                            ) : item.mode === 'phone' ? (
                              <Phone className="w-3 h-3 text-blue-600" />
                            ) : (
                              <MapPin className="w-3 h-3 text-emerald-600" />
                            )}
                            {item.mode.replace('_', ' ')}
                          </span>
                        </div>

                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            item.status === 'completed'
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                              : item.status === 'cancelled'
                              ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                              : 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300'
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>

                      {/* Middle: Candidate & Role */}
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-purple-600 transition-colors">
                          {item.candidate?.name}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {item.job?.title} · {item.roundName || `Round ${item.round}`}
                        </p>
                      </div>

                      {/* Panelists & Feedback Progress */}
                      <div className="pt-2 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 truncate">
                          <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">
                            Panel: {item.panelists.map((p) => p.name).join(', ') || 'None assigned'}
                          </span>
                        </div>

                        {item.feedbackProgress && (
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                              item.submittedFeedbackCount === item.totalPanelists &&
                              (item.totalPanelists || 0) > 0
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200'
                                : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            Feedback: {item.feedbackProgress}
                          </span>
                        )}
                      </div>

                      {/* Interactive Decision / Reschedule Footer */}
                      <div className="pt-2 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between gap-2">
                        <span className="text-[10px] text-purple-600 dark:text-purple-400 font-semibold group-hover:underline flex items-center gap-1">
                          <span>View Details & Notes</span>
                          <ChevronRight className="w-3 h-3" />
                        </span>

                        <div className="flex items-center gap-1.5">
                          {item.status === 'scheduled' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setInterviewToReschedule(item);
                              }}
                              className="px-2.5 py-1 rounded-lg text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                            >
                              Reschedule
                            </button>
                          )}

                          {/* Make decision button if feedback is in / interviewed */}
                          {item.canDecide && (
                            <button
                              type="button"
                              onClick={(e) => handleOpenDecision(item, e)}
                              className="px-2.5 py-1 rounded-lg text-[10px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-95 transition-all shadow-xs flex items-center gap-1"
                            >
                              <CheckCircle className="w-3 h-3" />
                              <span>Make Decision</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modals */}
      {activeInterviewId && (
        <InterviewDetailModal
          isOpen={Boolean(activeInterviewId)}
          onClose={() => setActiveInterviewId(null)}
          interviewId={activeInterviewId}
          onOpenReschedule={(item) => {
            setActiveInterviewId(null);
            setInterviewToReschedule(item);
          }}
          onSuccess={refetch}
        />
      )}

      {interviewToReschedule && (
        <ScheduleInterviewModal
          isOpen={Boolean(interviewToReschedule)}
          onClose={() => setInterviewToReschedule(null)}
          interviewToEdit={interviewToReschedule}
          onSuccess={refetch}
        />
      )}

      {/* Decision Quick Dialog Modal */}
      {decisionAppId && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/50 backdrop-blur-2xs">
          <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-slate-200 dark:border-zinc-800 shadow-2xl space-y-4 animate-in zoom-in-95">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Candidate Decision: {decisionCandidateName}
            </h4>
            <p className="text-xs text-slate-500">
              Interviewer feedback is advisory. As HR, submit the official selection determination.
            </p>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDecisionOutcome('selected')}
                className={`p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  decisionOutcome === 'selected'
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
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
                    ? 'bg-rose-600 border-rose-600 text-white shadow-xs'
                    : 'border-slate-200 text-slate-600 dark:text-slate-400'
                }`}
              >
                <XCircle className="w-4 h-4" />
                <span>Reject Candidate</span>
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Remarks {decisionOutcome === 'rejected' && <span className="text-rose-500">* (required)</span>}
              </label>
              <textarea
                rows={2}
                value={decisionRemarks}
                onChange={(e) => setDecisionRemarks(e.target.value)}
                placeholder={
                  decisionOutcome === 'rejected'
                    ? 'Provide specific reason for rejection...'
                    : 'Selection remarks, offered designation, etc...'
                }
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDecisionAppId(null)}
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDecision}
                disabled={submitDecisionMutation.isPending}
                className="px-4 py-1.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 active:scale-95 shadow-md"
              >
                {submitDecisionMutation.isPending ? 'Saving...' : 'Confirm Decision'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
