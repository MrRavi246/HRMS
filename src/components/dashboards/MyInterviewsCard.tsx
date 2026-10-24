import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  Video,
  MapPin,
  Phone,
  AlertCircle,
  ChevronRight,
  ExternalLink,
  Sparkles,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { useMyInterviewsQuery } from '../../hooks/useHRMSQueries';
import { Interview } from '../../types/hrms';
import { InterviewDetailModal } from '../modals/InterviewDetailModal';

export const MyInterviewsCard: React.FC = () => {
  const { data, isLoading } = useMyInterviewsQuery();
  const [selectedInterviewId, setSelectedInterviewId] = useState<string | null>(null);

  // Time ticker for countdown calculation
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000); // tick every 30s
    return () => clearInterval(timer);
  }, []);

  if (isLoading) {
    return null; // Don't flash loading state if user might not have interviews
  }

  // Hard rule: Show it ONLY if the person has any interview assignments
  if (!data || data.totalCount === 0) {
    return null;
  }

  const upcoming = data.upcoming || [];
  const nextInterview = upcoming.length > 0 ? upcoming[0] : null;

  // Filter next 7 days upcoming (excluding the hero one if multiple)
  const next7DaysInterviews = upcoming.filter((item: Interview, idx: number) => {
    if (idx === 0) return false;
    const diffDays =
      (new Date(item.scheduledAt).getTime() - now) / (1000 * 60 * 60 * 24);
    return diffDays <= 7;
  });

  // Calculate Countdown
  const formatCountdown = (scheduledAtISO: string) => {
    const diffMs = new Date(scheduledAtISO).getTime() - now;
    if (diffMs <= 0) {
      const pastMins = Math.floor(Math.abs(diffMs) / 60000);
      if (pastMins < 60) return `Happening now (${pastMins}m in progress)`;
      return 'Completed or in progress';
    }

    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

    if (diffHours >= 24) {
      const days = Math.floor(diffHours / 24);
      return `in ${days} day${days > 1 ? 's' : ''}`;
    }
    if (diffHours > 0) {
      return `in ${diffHours}h ${diffMinutes}m`;
    }
    return `in ${diffMinutes}m`;
  };

  return (
    <>
      <div className="rounded-3xl bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 shadow-xs overflow-hidden">
        {/* Card Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  My Assigned Interviews
                </h3>
                {data.pendingFeedbackCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900 animate-pulse">
                    {data.pendingFeedbackCount} Feedback Pending
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                You are assigned as panel interviewer for {data.totalCount} candidate round{data.totalCount > 1 ? 's' : ''}.
              </p>
            </div>
          </div>
        </div>

        {/* Hero Next Interview Spotlight */}
        {nextInterview ? (
          <div className="p-4 sm:p-5 bg-gradient-to-br from-purple-500/5 via-indigo-500/5 to-transparent border-b border-slate-100 dark:border-zinc-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300">
                    Next Up · {formatCountdown(nextInterview.scheduledAt)}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(nextInterview.scheduledAt).toLocaleDateString('en-IN', {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      timeZone: 'Asia/Kolkata',
                    })}{' '}
                    at{' '}
                    {new Date(nextInterview.scheduledAt).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: true,
                      timeZone: 'Asia/Kolkata',
                    })}{' '}
                    IST
                  </span>
                </div>

                <div>
                  <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
                    {nextInterview.candidate?.name || 'Candidate'} ·{' '}
                    <span className="text-purple-600 dark:text-purple-400 font-bold">
                      {nextInterview.job?.title}
                    </span>
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {nextInterview.roundName || `Round ${nextInterview.round}`} · {nextInterview.durationMinutes} mins ·{' '}
                    <span className="capitalize">{nextInterview.mode.replace('_', ' ')}</span>
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                {nextInterview.mode === 'video' && nextInterview.meetingLink && (
                  <a
                    href={nextInterview.meetingLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Join Meeting</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedInterviewId(nextInterview.id)}
                  className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-zinc-700 text-xs font-bold transition-all shadow-2xs flex items-center gap-1 cursor-pointer"
                >
                  <span>View Details & JD</span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-6 text-center text-xs text-slate-400">
            No upcoming interviews scheduled. Check past records below.
          </div>
        )}

        {/* Next 7 Days List & Pending Feedbacks */}
        {(next7DaysInterviews.length > 0 || data.past.length > 0) && (
          <div className="p-3 sm:p-4 divide-y divide-slate-100 dark:divide-zinc-800 text-xs">
            {next7DaysInterviews.map((item: Interview) => (
              <div
                key={item.id}
                onClick={() => setSelectedInterviewId(item.id)}
                className="py-2.5 px-2 rounded-xl flex items-center justify-between hover:bg-slate-50 dark:hover:bg-zinc-800/60 cursor-pointer transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 font-bold text-xs flex items-center justify-center shrink-0 group-hover:bg-purple-100 dark:group-hover:bg-purple-900/40 group-hover:text-purple-600 transition-colors">
                    {item.candidate?.name?.slice(0, 2).toUpperCase() || 'CA'}
                  </div>
                  <div className="min-w-0 truncate">
                    <p className="font-bold text-slate-900 dark:text-white truncate">
                      {item.candidate?.name} · {item.job?.title}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {new Date(item.scheduledAt).toLocaleDateString('en-IN', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        timeZone: 'Asia/Kolkata',
                      })}{' '}
                      at{' '}
                      {new Date(item.scheduledAt).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true,
                        timeZone: 'Asia/Kolkata',
                      })}{' '}
                      · {item.roundName || `Round ${item.round}`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] text-slate-400">
                    {formatCountdown(item.scheduledAt)}
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-purple-600 transition-colors" />
                </div>
              </div>
            ))}

            {/* Past interviews with Pending Feedback highlight */}
            {data.past.slice(0, 3).map((item: Interview) => (
              <div
                key={item.id}
                onClick={() => setSelectedInterviewId(item.id)}
                className="py-2.5 px-2 rounded-xl flex items-center justify-between hover:bg-slate-50 dark:hover:bg-zinc-800/60 cursor-pointer transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-500 font-bold text-xs flex items-center justify-center shrink-0">
                    {item.candidate?.name?.slice(0, 2).toUpperCase() || 'CA'}
                  </div>
                  <div className="min-w-0 truncate">
                    <p className="font-bold text-slate-700 dark:text-slate-300 truncate">
                      {item.candidate?.name} · {item.job?.title}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {item.roundName || `Round ${item.round}`} · Completed on{' '}
                      {new Date(item.scheduledAt).toLocaleDateString('en-IN', {
                        month: 'short',
                        day: 'numeric',
                        timeZone: 'Asia/Kolkata',
                      })}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!item.myFeedbackSubmitted && item.status !== 'cancelled' ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900">
                      Feedback Pending
                    </span>
                  ) : item.myFeedbackSubmitted ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      Submitted
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400 capitalize">{item.status}</span>
                  )}
                  <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-purple-600 transition-colors" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedInterviewId && (
        <InterviewDetailModal
          isOpen={Boolean(selectedInterviewId)}
          onClose={() => setSelectedInterviewId(null)}
          interviewId={selectedInterviewId}
        />
      )}
    </>
  );
};
