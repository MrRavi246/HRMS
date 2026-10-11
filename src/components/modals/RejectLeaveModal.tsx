import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  Calendar,
  User,
  Clock,
  XCircle,
  Building,
} from 'lucide-react';
import { useHRMS } from '../../context/HRMSContext';
import { MasterModal } from '../common/MasterModal';

const PRESET_REASONS = [
  'Operational workload & urgent project delivery deadline',
  'Department staffing shortage & roster minimums',
  'Overlapping leaves with other critical team members',
  'Insufficient allocated leave quota or advance policy',
  'Notice period or probationary period policy restrictions',
  'Medical certificate or supporting proof required',
];

export const RejectLeaveModal: React.FC = () => {
  const { modalState, closeRejectLeaveModal, rejectLeaveRequest } = useHRMS();
  const request = modalState.rejectLeave;

  const [remarks, setRemarks] = useState('');
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (request) {
      setRemarks('');
      setSelectedPreset(null);
      setError(null);
      setIsSubmitting(false);
    }
  }, [request]);

  if (!request) return null;

  const handleSelectPreset = (preset: string) => {
    setSelectedPreset(preset);
    setRemarks(preset);
    setError(null);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = remarks.trim();
    if (!trimmed) {
      setError('Please provide rejection remarks or select one of the suggested reasons.');
      return;
    }

    setIsSubmitting(true);
    try {
      rejectLeaveRequest(request.id, trimmed);
      closeRejectLeaveModal();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <MasterModal
      isOpen={!!request}
      onClose={closeRejectLeaveModal}
      width="md"
      leadIcon={
        <div className="w-10 h-10 rounded-[8px] border border-red-200/80 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 flex items-center justify-center">
          <XCircle className="w-5 h-5 stroke-[1.8]" />
        </div>
      }
      title="Decline leave application"
      description={`Provide remarks or justification for ${request.employeeName}`}
      footerLeft={
        <span className="text-xs text-[#71727A] dark:text-zinc-400">
          Releases {request.days} day{request.days !== 1 ? 's' : ''} to balance
        </span>
      }
      footerRight={
        <>
          <button
            type="button"
            onClick={closeRejectLeaveModal}
            disabled={isSubmitting}
            className="h-10 px-4 text-xs font-semibold rounded-[8px] border border-[#E4E4DE] dark:border-[#27282F] bg-white dark:bg-[#1C1D22] text-[#141519] dark:text-zinc-200 hover:bg-[#F2F2EC] dark:hover:bg-[#25262C] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => handleSubmit()}
            disabled={isSubmitting}
            className="h-10 px-5 text-xs font-semibold rounded-[8px] bg-[#A31D1D] hover:bg-[#851616] active:bg-[#6D1212] text-white transition-colors disabled:opacity-50 flex items-center gap-1.5"
          >
            <XCircle className="w-3.5 h-3.5" />
            <span>{isSubmitting ? 'Declining...' : 'Decline application'}</span>
          </button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Request Overview Card */}
        <div className="p-3.5 bg-[#F9F9F6] dark:bg-zinc-900/40 rounded-[8px] border border-[#E4E4DE] dark:border-[#27282F] space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {request.avatar ? (
                <img
                  src={request.avatar}
                  alt={request.employeeName}
                  className="w-8 h-8 rounded-full object-cover ring-1 ring-[#E4E4DE]"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#EFEFEA] dark:bg-zinc-800 flex items-center justify-center font-semibold text-xs text-zinc-700 dark:text-zinc-300">
                  <User className="w-4 h-4" />
                </div>
              )}
              <div>
                <p className="font-semibold text-xs text-[#141519] dark:text-white leading-none">
                  {request.employeeName}
                </p>
                <div className="flex items-center gap-1.5 mt-1 text-[11px] text-[#71727A] dark:text-zinc-400">
                  <span className="font-mono">{request.employeeId}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Building className="w-3 h-3 text-zinc-400" />
                    {request.department}
                  </span>
                </div>
              </div>
            </div>

            <span className="px-2 py-0.5 rounded-[6px] text-[11px] font-medium bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/60">
              {request.type}
            </span>
          </div>

          <div className="pt-2 border-t border-[#E4E4DE] dark:border-[#27282F] grid grid-cols-2 gap-2 text-xs">
            <div className="flex items-center gap-1.5 text-[#71727A] dark:text-zinc-400">
              <Calendar className="w-3.5 h-3.5 text-zinc-400" />
              <span>
                {request.startDate} to {request.endDate} (
                <strong className="font-semibold text-[#141519] dark:text-white">{request.days} d</strong>)
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[#71727A] dark:text-zinc-400 truncate">
              <Clock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span className="truncate italic" title={request.reason}>
                "{request.reason}"
              </span>
            </div>
          </div>
        </div>

        {/* Quick Suggestion Chips */}
        <div>
          <label className="block text-xs font-medium text-[#141519] dark:text-zinc-200 mb-1.5">
            Quick rejection reasons
          </label>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_REASONS.map((preset) => {
              const isSelected = selectedPreset === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`text-[11px] px-2.5 py-1 rounded-[6px] border transition-all text-left cursor-pointer ${
                    isSelected
                      ? 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 text-red-800 dark:text-red-300 font-semibold'
                      : 'bg-[#F9F9F6] dark:bg-zinc-800/60 hover:bg-[#F2F2EC] dark:hover:bg-zinc-800 border-[#E4E4DE] dark:border-[#27282F] text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        </div>

        {/* Remarks / Justification Textarea */}
        <div>
          <label
            htmlFor="rejectionRemarks"
            className="block text-xs font-medium text-[#141519] dark:text-zinc-200 mb-1.5"
          >
            Rejection remarks <span className="text-red-500">*</span>
          </label>
          <textarea
            id="rejectionRemarks"
            rows={3}
            value={remarks}
            onChange={(e) => {
              setRemarks(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Provide specific justification visible to the employee..."
            className={`w-full bg-white dark:bg-[#15171C] border ${
              error ? 'border-red-400' : 'border-[#E4E4DE] dark:border-[#27282F]'
            } p-3 rounded-[8px] text-[#141519] dark:text-white outline-none focus:border-zinc-900 dark:focus:border-zinc-400 text-xs font-medium resize-none transition-colors`}
          />
          {error && (
            <p className="text-[11px] text-red-600 mt-1 font-medium flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" />
              {error}
            </p>
          )}
        </div>
      </form>
    </MasterModal>
  );
};
