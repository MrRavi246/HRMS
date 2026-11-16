import React, { useState } from 'react';
import { MasterModal } from '../common/MasterModal';
import { ButtonLoader } from '../common/Loader';
import { CheckCircle2, XCircle, AlertTriangle, UserCheck, Shield } from 'lucide-react';

interface SubstituteDecisionModalProps {
  isOpen: boolean;
  onClose: () => void;
  leaveRequest: any | null;
  mode: 'approve' | 'decline';
  onConfirm: (leaveId: string, remarks: string) => Promise<void>;
}

export const SubstituteDecisionModal: React.FC<SubstituteDecisionModalProps> = ({
  isOpen,
  onClose,
  leaveRequest,
  mode,
  onConfirm,
}) => {
  const [remarks, setRemarks] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!leaveRequest) return null;

  const isApprove = mode === 'approve';

  const handleSubmit = async () => {
    if (!isApprove && !remarks.trim()) {
      setErrorMsg('Please specify a reason for declining the coverage request.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      await onConfirm(leaveRequest.id, remarks.trim());
      setRemarks('');
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || err?.message || 'Action failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <MasterModal
      isOpen={isOpen}
      onClose={onClose}
      width="md"
      leadIcon={
        <div
          className={`w-10 h-10 rounded-[8px] border flex items-center justify-center ${
            isApprove
              ? 'border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-400'
              : 'border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-400'
          }`}
        >
          {isApprove ? (
            <CheckCircle2 className="w-5 h-5 stroke-[1.8]" />
          ) : (
            <XCircle className="w-5 h-5 stroke-[1.8]" />
          )}
        </div>
      }
      title={isApprove ? 'Accept Colleague Coverage' : 'Decline Colleague Coverage'}
      description={
        isApprove
          ? 'Confirm your availability to cover responsibilities for this colleague.'
          : 'Notify the colleague so they can nominate another substitute.'
      }
      footerRight={
        <>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 text-xs font-semibold rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-800 text-[#12141A] dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className={`h-9 px-4 text-xs font-semibold rounded-[8px] text-white transition-colors inline-flex items-center gap-1.5 ${
              isApprove
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-rose-600 hover:bg-rose-700'
            }`}
          >
            {isSubmitting ? (
              <ButtonLoader text="Processing..." size="xs" />
            ) : isApprove ? (
              'Accept Coverage'
            ) : (
              'Decline Coverage'
            )}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Coverage Context Card - Strictly NO reason shown */}
        <div className="p-3.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/60 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 dark:text-zinc-400 font-medium">Colleague:</span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {leaveRequest.employeeName || leaveRequest.employee?.name}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500 dark:text-zinc-400 font-medium">Department:</span>
            <span className="font-medium text-slate-800 dark:text-zinc-200">
              {leaveRequest.department || leaveRequest.employee?.department || '—'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500 dark:text-zinc-400 font-medium">Leave Period:</span>
            <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
              {leaveRequest.startDate} to {leaveRequest.endDate} ({leaveRequest.days} day{leaveRequest.days === 1 ? '' : 's'})
            </span>
          </div>
          {leaveRequest.handoverNotes && (
            <div className="pt-2 border-t border-slate-200 dark:border-zinc-800">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-zinc-400 block mb-1">
                Handover Notes:
              </span>
              <p className="p-2 rounded bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-200 text-xs italic">
                "{leaveRequest.handoverNotes}"
              </p>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-xs font-medium">
            {errorMsg}
          </div>
        )}

        {/* Remarks Input */}
        <div>
          <label className="block text-xs font-medium text-slate-800 dark:text-zinc-200 mb-1.5">
            {isApprove ? 'Remarks / Notes (Optional)' : 'Reason for declining'}{' '}
            {!isApprove && <span className="text-rose-500">*</span>}
          </label>
          <textarea
            rows={3}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder={
              isApprove
                ? 'Any handover confirmation or contact notes...'
                : 'e.g. Critical client commitments, planned travel, high workload...'
            }
            className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-slate-800 dark:focus:border-zinc-500 transition-colors resize-none"
          />
        </div>
      </div>
    </MasterModal>
  );
};
