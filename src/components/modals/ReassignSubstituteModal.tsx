import React, { useState, useMemo } from 'react';
import { MasterModal } from '../common/MasterModal';
import { ButtonLoader, InlineLoader } from '../common/Loader';
import { useSubstituteCandidatesQuery } from '../../hooks/useHRMSQueries';
import { RotateCcw, AlertTriangle, UserCheck, ShieldAlert } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface ReassignSubstituteModalProps {
  isOpen: boolean;
  onClose: () => void;
  leaveRequest: any | null;
  isOverride?: boolean;
  onConfirm: (
    leaveId: string,
    substituteEmployeeId: string,
    handoverNotes?: string,
    remarks?: string
  ) => Promise<void>;
  onBypass?: (leaveId: string, remarks: string) => Promise<void>;
}

export const ReassignSubstituteModal: React.FC<ReassignSubstituteModalProps> = ({
  isOpen,
  onClose,
  leaveRequest,
  isOverride = false,
  onConfirm,
  onBypass,
}) => {
  const [selectedSubId, setSelectedSubId] = useState<string>('');
  const [handoverNotes, setHandoverNotes] = useState<string>('');
  const [remarks, setRemarks] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: rawCandidates = [], isLoading: isLoadingCandidates } = useSubstituteCandidatesQuery(
    {
      startDate: leaveRequest?.startDate,
      endDate: leaveRequest?.endDate,
      session: leaveRequest?.session,
    },
    isOpen && Boolean(leaveRequest?.startDate && leaveRequest?.endDate)
  );

  const selectedCandidate = useMemo(() => {
    return rawCandidates.find((c) => c.id === selectedSubId);
  }, [rawCandidates, selectedSubId]);

  if (!leaveRequest) return null;

  const handleReassign = async () => {
    if (!selectedSubId) {
      setErrorMsg('Please select a substitute colleague.');
      return;
    }
    if (isOverride && !remarks.trim()) {
      setErrorMsg('HR/Admin override requires a justification remark.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      await onConfirm(leaveRequest.id, selectedSubId, handoverNotes.trim(), remarks.trim());
      handleClose();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || err?.message || 'Failed to reassign substitute');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBypass = async () => {
    if (!remarks.trim()) {
      setErrorMsg('HR/Admin bypass requires a justification remark.');
      return;
    }
    if (!onBypass) return;

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      await onBypass(leaveRequest.id, remarks.trim());
      handleClose();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || err?.message || 'Failed to bypass substitute');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setSelectedSubId('');
    setHandoverNotes('');
    setRemarks('');
    setErrorMsg(null);
    onClose();
  };

  return (
    <MasterModal
      isOpen={isOpen}
      onClose={handleClose}
      width="md"
      leadIcon={
        <div className="w-10 h-10 rounded-[8px] border border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-400 flex items-center justify-center">
          <RotateCcw className="w-5 h-5 stroke-[1.8]" />
        </div>
      }
      title={isOverride ? 'Administrative Substitute Override' : 'Change Substitute Colleague'}
      description={
        isOverride
          ? 'Reassign to another colleague or bypass the substitute stage to advance directly to manager review.'
          : 'Nominate another covering colleague so the request can proceed through verification.'
      }
      footerRight={
        <>
          <button
            type="button"
            onClick={handleClose}
            className="h-9 px-4 text-xs font-semibold rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-800 text-[#12141A] dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors"
          >
            Cancel
          </button>
          {isOverride && onBypass && (
            <button
              type="button"
              onClick={handleBypass}
              disabled={isSubmitting}
              className="h-9 px-3 text-xs font-semibold rounded-[8px] border border-purple-300 dark:border-purple-800 bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 transition-colors cursor-pointer"
              title="Bypass substitute stage and advance directly to manager review"
            >
              Bypass Substitute Stage
            </button>
          )}
          <button
            type="button"
            onClick={handleReassign}
            disabled={isSubmitting || !selectedSubId}
            className="h-9 px-4 text-xs font-semibold rounded-[8px] bg-slate-900 hover:bg-slate-800 text-white transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            {isSubmitting ? (
              <ButtonLoader text="Saving..." size="xs" />
            ) : (
              'Nominate & Submit'
            )}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Request Header */}
        <div className="p-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/60 text-xs space-y-1">
          <p className="font-semibold text-slate-900 dark:text-white">
            {leaveRequest.employeeName || 'Applicant Request'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-zinc-400">
            {leaveRequest.type} • {leaveRequest.days} day(s) ({leaveRequest.startDate} to {leaveRequest.endDate})
          </p>
          {leaveRequest.substituteRemarks && (
            <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-[11px] text-amber-900 dark:text-amber-200 mt-2">
              <strong>Previous Substitute Remark:</strong> "{leaveRequest.substituteRemarks}"
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-xs font-medium">
            {errorMsg}
          </div>
        )}

        {/* Candidate Selector */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-medium text-slate-800 dark:text-zinc-200">
              New substitute colleague <span className="text-red-500">*</span>
            </label>
            {isLoadingCandidates && <InlineLoader size="xs" text="Loading candidates..." />}
          </div>
          <Select value={selectedSubId} onValueChange={setSelectedSubId}>
            <SelectTrigger className="h-10 rounded-[8px] border-[#E3E3DF] dark:border-zinc-800 text-xs font-medium bg-white dark:bg-zinc-900 focus:ring-1 focus:ring-zinc-900">
              <SelectValue placeholder="Select available colleague" />
            </SelectTrigger>
            <SelectContent className="rounded-[8px] border-[#E3E3DF] dark:border-zinc-800 max-h-60">
              {rawCandidates.map((cand) => (
                <SelectItem
                  key={cand.id}
                  value={cand.id}
                  disabled={!cand.available}
                  className={!cand.available ? 'opacity-50 cursor-not-allowed' : ''}
                >
                  <div className="flex items-center justify-between w-full gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-zinc-900 dark:text-zinc-100">{cand.name}</span>
                      <span className="text-[11px] text-zinc-400">({cand.employeeCode || cand.department})</span>
                      {cand.isSameDepartment && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 font-semibold border border-indigo-200 dark:border-indigo-800">
                          Same Dept
                        </span>
                      )}
                    </div>
                    {!cand.available && cand.reason && (
                      <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium ml-2">
                        {cand.reason}
                      </span>
                    )}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Handover notes */}
        <div>
          <label className="block text-xs font-medium text-slate-800 dark:text-zinc-200 mb-1">
            Handover instructions (Optional)
          </label>
          <textarea
            rows={2}
            value={handoverNotes}
            onChange={(e) => setHandoverNotes(e.target.value)}
            placeholder="Coverage instructions, urgent deliverables..."
            className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-slate-800 dark:focus:border-zinc-500 transition-colors resize-none"
          />
        </div>

        {/* Override / Justification Remarks */}
        {isOverride && (
          <div>
            <label className="block text-xs font-medium text-slate-800 dark:text-zinc-200 mb-1">
              HR / Admin override reason <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Previous substitute on emergency leave, verbal handover completed..."
              className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-slate-800 dark:focus:border-zinc-500 transition-colors resize-none"
            />
          </div>
        )}
      </div>
    </MasterModal>
  );
};
