import React from 'react';
import { MasterModal } from '../common/MasterModal';
import { useLeaveTimelineQuery } from '../../hooks/useHRMSQueries';
import { SectionLoader } from '../common/Loader';
import {
  CheckCircle2,
  XCircle,
  Clock,
  User,
  ShieldCheck,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  ArrowRight,
  Calendar,
  Layers,
} from 'lucide-react';
import { formatDate } from '../../utils/formatters';

interface LeaveTimelineModalProps {
  isOpen: boolean;
  onClose: () => void;
  leaveId: string | null;
  requestSummary?: {
    employeeName?: string;
    type?: string;
    startDate?: string;
    endDate?: string;
    days?: number;
    status?: string;
  };
}

export const LeaveTimelineModal: React.FC<LeaveTimelineModalProps> = ({
  isOpen,
  onClose,
  leaveId,
  requestSummary,
}) => {
  const { data: timelineData, isLoading, error } = useLeaveTimelineQuery(leaveId || undefined, isOpen && Boolean(leaveId));

  const steps = timelineData?.steps || [];
  const pendingWith = timelineData?.pendingWith;
  const currentStage = timelineData?.currentStage;

  const getActionBadge = (action: string) => {
    switch (action) {
      case 'submitted':
        return { label: 'Applied', color: 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border-blue-200 dark:border-blue-800' };
      case 'approved':
        return { label: 'Approved', color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' };
      case 'declined':
      case 'rejected':
        return { label: 'Declined', color: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border-rose-200 dark:border-rose-800' };
      case 'bypassed':
        return { label: 'HR Bypassed', color: 'bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300 border-purple-200 dark:border-purple-800' };
      case 'reassigned':
        return { label: 'Reassigned', color: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border-amber-200 dark:border-amber-800' };
      case 'cancelled':
        return { label: 'Withdrawn', color: 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300 border-slate-200 dark:border-zinc-700' };
      default:
        return { label: action, color: 'bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300 border-slate-200 dark:border-zinc-700' };
    }
  };

  const getStageIcon = (action: string) => {
    if (action === 'approved') return <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
    if (action === 'declined' || action === 'rejected') return <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />;
    if (action === 'bypassed' || action === 'reassigned') return <RotateCcw className="w-4 h-4 text-purple-600 dark:text-purple-400" />;
    return <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />;
  };

  return (
    <MasterModal
      isOpen={isOpen}
      onClose={onClose}
      width="lg"
      leadIcon={
        <div className="w-10 h-10 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-[#FAFAF8] dark:bg-zinc-800/80 flex items-center justify-center text-zinc-700 dark:text-zinc-200">
          <Layers className="w-5 h-5 stroke-[1.8] text-indigo-600 dark:text-indigo-400" />
        </div>
      }
      title="Leave Approval Audit Timeline"
      description="Verifiable multi-stage approval audit trail with immutable snapshot identity records."
      footerRight={
        <button
          type="button"
          onClick={onClose}
          className="h-9 px-4 text-xs font-semibold rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-800 text-[#12141A] dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors"
        >
          Close
        </button>
      }
    >
      <div className="space-y-4">
        {/* Request Header Summary */}
        {requestSummary && (
          <div className="p-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/60 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <p className="font-semibold text-slate-900 dark:text-white">
                {requestSummary.employeeName || 'Employee Request'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                {requestSummary.type} • {requestSummary.days} day(s) ({requestSummary.startDate} to {requestSummary.endDate})
              </p>
            </div>
            {requestSummary.status && (
              <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-200 capitalize">
                {requestSummary.status.replace(/_/g, ' ')}
              </span>
            )}
          </div>
        )}

        {/* Current Pending Status Banner */}
        {pendingWith && (
          <div className="p-3.5 rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/80 dark:bg-amber-950/30 flex items-start gap-3 text-amber-900 dark:text-amber-200">
            <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <strong className="font-semibold block text-amber-950 dark:text-amber-100">
                Awaiting Action: {pendingWith.label || pendingWith.stage}
              </strong>
              {pendingWith.candidates && pendingWith.candidates.length > 0 ? (
                <span className="text-[11px]">
                  Pending decision from:{' '}
                  <strong>{pendingWith.candidates.map((c: any) => c.name).join(', ')}</strong>
                </span>
              ) : (
                <span className="text-[11px]">
                  Pending with authorized {pendingWith.role?.replace(/_/g, ' ')}
                </span>
              )}
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="py-8">
            <SectionLoader text="Loading audit timeline..." />
          </div>
        ) : error ? (
          <div className="p-4 rounded-lg bg-rose-50 text-rose-700 text-xs font-medium">
            Failed to load timeline records.
          </div>
        ) : steps.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-400">
            No timeline steps recorded yet.
          </div>
        ) : (
          <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200 dark:before:bg-zinc-800">
            {steps.map((step: any, index: number) => {
              const badge = getActionBadge(step.action);
              const formattedDate = step.createdAt
                ? new Date(step.createdAt).toLocaleString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                  })
                : '—';

              return (
                <div key={step.id || index} className="relative flex items-start gap-3 text-xs">
                  {/* Step node dot */}
                  <div className="absolute -left-6 top-0.5 w-5 h-5 rounded-full bg-white dark:bg-zinc-900 border-2 border-slate-300 dark:border-zinc-700 flex items-center justify-center shrink-0">
                    {getStageIcon(step.action)}
                  </div>

                  {/* Step Content Card */}
                  <div className="flex-1 p-3 rounded-lg border border-slate-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 dark:text-zinc-100">
                          {step.actorName || 'System'}
                        </span>
                        {step.actorRole && (
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-medium bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-700 capitalize">
                            {step.actorRole.replace(/_/g, ' ')}
                          </span>
                        )}
                        {step.legacy && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-zinc-100 text-zinc-500">
                            Legacy
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400 dark:text-zinc-500 tabular-nums">
                        {formattedDate}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border ${badge.color}`}
                      >
                        {badge.label}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                        Stage: <strong className="capitalize">{step.stage}</strong>
                      </span>
                      {step.fromStatus && step.toStatus && (
                        <span className="text-[10px] text-slate-400 flex items-center gap-1 font-mono">
                          <span>{step.fromStatus}</span>
                          <ArrowRight className="w-2.5 h-2.5" />
                          <span className="font-semibold text-slate-700 dark:text-zinc-300">
                            {step.toStatus}
                          </span>
                        </span>
                      )}
                    </div>

                    {step.remarks && (
                      <div className="p-2 rounded bg-slate-50 dark:bg-zinc-800/60 border border-slate-100 dark:border-zinc-800 text-[11px] text-slate-700 dark:text-zinc-300 italic">
                        "{step.remarks}"
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </MasterModal>
  );
};
