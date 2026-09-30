import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  Calendar,
  User,
  Clock,
  MessageSquare,
  Sparkles,
  XCircle,
  Building,
} from 'lucide-react';
import { useHRMS } from '../../context/HRMSContext';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = remarks.trim();
    if (!trimmed) {
      setError('Please provide rejection remarks or select one of the suggested reasons below.');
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
    <Modal
      isOpen={!!request}
      onClose={closeRejectLeaveModal}
      title="Decline Leave Application"
      subtitle={`Provide remarks or rejection justification for ${request.employeeName}`}
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Request Overview Banner */}
        <div className="p-3.5 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {request.avatar ? (
                <img
                  src={request.avatar}
                  alt={request.employeeName}
                  className="w-7 h-7 rounded-full object-cover ring-1 ring-slate-200"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-700">
                  <User className="w-4 h-4" />
                </div>
              )}
              <div>
                <p className="font-bold text-primaryText text-xs leading-none">
                  {request.employeeName}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-secondaryText">
                  <span className="font-mono">{request.employeeId}</span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-0.5">
                    <Building className="w-2.5 h-2.5 text-slate-400" />
                    {request.department}
                  </span>
                </div>
              </div>
            </div>

            <div className="text-right">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                {request.type}
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800 grid grid-cols-2 gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 text-secondaryText">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>
                {request.startDate} to {request.endDate} (
                <strong className="text-primaryText">{request.days} d</strong>)
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-secondaryText truncate">
              <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate italic" title={request.reason}>
                Reason: "{request.reason}"
              </span>
            </div>
          </div>
        </div>

        {/* Quick Suggestion Chips */}
        <div>
          <label className="block font-semibold text-primaryText mb-1.5 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>Quick Rejection Reasons</span>
            <span className="text-[10px] font-normal text-secondaryText">
              (click to insert)
            </span>
          </label>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_REASONS.map((preset) => {
              const isSelected = selectedPreset === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`text-[11px] px-2.5 py-1 rounded-xl border transition-all text-left cursor-pointer ${
                    isSelected
                      ? 'bg-rose-50 border-rose-300 text-rose-800 font-semibold shadow-xs'
                      : 'bg-slate-50 hover:bg-slate-100 border-slate-200/80 text-secondaryText hover:text-primaryText'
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
            className="block font-semibold text-primaryText mb-1 flex items-center justify-between"
          >
            <span className="flex items-center gap-1">
              <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
              <span>Rejection Remarks / Explanation</span>
              <span className="text-rose-500 font-bold">*</span>
            </span>
            <span className="text-[10px] text-secondaryText font-normal">
              Visible to employee in their portal
            </span>
          </label>
          <textarea
            id="rejectionRemarks"
            rows={3}
            value={remarks}
            onChange={(e) => {
              setRemarks(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Type specific remarks or explanation for declining this leave application..."
            className={`w-full bg-slate-50 dark:bg-slate-900 border ${
              error ? 'border-rose-400' : 'border-border'
            } p-2.5 rounded-xl text-primaryText outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-rose-500 font-medium text-xs resize-none transition-colors`}
          />
          {error && (
            <p className="text-[11px] text-rose-600 mt-1 font-semibold flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" />
              {error}
            </p>
          )}
        </div>

        {/* Policy Notice Box */}
        <div className="p-2.5 rounded-xl bg-amber-50/60 border border-amber-200/80 text-amber-900 text-[11px] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Rejecting this leave will automatically release the {request.days} reserved
            day(s) back to the employee's available leave quota and notify them with these remarks.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={closeRejectLeaveModal}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="danger"
            size="sm"
            disabled={isSubmitting}
            className="bg-rose-600 hover:bg-rose-700 text-white font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <XCircle className="w-3.5 h-3.5 stroke-[2.5]" />
            {isSubmitting ? 'Declining...' : 'Confirm Rejection with Remarks'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
