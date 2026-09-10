import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useHRMS } from '../../context/HRMSContext';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';

const applyLeaveSchema = z.object({
  type: z.string().min(1, 'Please select a leave category'),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  days: z.number().min(0.5, 'Minimum duration is 0.5 days').max(30, 'Maximum duration is 30 days'),
  reason: z.string().min(5, 'Please provide a reason with at least 5 characters'),
});

type ApplyLeaveFormValues = z.infer<typeof applyLeaveSchema>;

export const ApplyLeaveModal: React.FC = () => {
  const { modalState, setModalState, addLeaveRequest, leaveBalances } = useHRMS();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ApplyLeaveFormValues>({
    resolver: zodResolver(applyLeaveSchema),
    defaultValues: {
      type: 'Casual Leave',
      startDate: new Date().toISOString().split('T')[0],
      endDate: new Date(Date.now() + 86400000).toISOString().split('T')[0],
      days: 2,
      reason: '',
    },
  });

  const onSubmit = (data: ApplyLeaveFormValues) => {
    addLeaveRequest(data);
    reset();
    setModalState((prev) => ({ ...prev, applyLeave: false }));
  };

  return (
    <Modal
      isOpen={modalState.applyLeave}
      onClose={() => setModalState((prev) => ({ ...prev, applyLeave: false }))}
      title="Apply for Leave / Time-Off"
      subtitle="Submit request for reporting manager approval"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-xs">
        <div>
          <label className="block font-semibold text-primaryText mb-1">Leave Type</label>
          <select
            {...register('type')}
            className="w-full bg-slate-50 border border-border p-2.5 rounded-xl text-primaryText outline-none focus:bg-white focus:border-brand-500 font-medium"
          >
            {leaveBalances.slice(0, 4).map((b) => (
              <option key={b.type} value={b.name}>
                {b.name} ({b.remaining} remaining)
              </option>
            ))}
          </select>
          {errors.type && <p className="text-[11px] text-rose-500 mt-1 font-semibold">{errors.type.message}</p>}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-primaryText mb-1">From Date</label>
            <input
              type="date"
              {...register('startDate')}
              className="w-full bg-slate-50 border border-border p-2.5 rounded-xl text-primaryText outline-none focus:bg-white focus:border-brand-500 font-medium"
            />
            {errors.startDate && <p className="text-[11px] text-rose-500 mt-1 font-semibold">{errors.startDate.message}</p>}
          </div>
          <div>
            <label className="block font-semibold text-primaryText mb-1">To Date</label>
            <input
              type="date"
              {...register('endDate')}
              className="w-full bg-slate-50 border border-border p-2.5 rounded-xl text-primaryText outline-none focus:bg-white focus:border-brand-500 font-medium"
            />
            {errors.endDate && <p className="text-[11px] text-rose-500 mt-1 font-semibold">{errors.endDate.message}</p>}
          </div>
        </div>

        <div>
          <label className="block font-semibold text-primaryText mb-1">Number of Working Days</label>
          <input
            type="number"
            step="0.5"
            min={0.5}
            max={30}
            {...register('days', { valueAsNumber: true })}
            className="w-full bg-slate-50 border border-border p-2.5 rounded-xl text-primaryText outline-none focus:bg-white focus:border-brand-500 font-medium"
          />
          {errors.days && <p className="text-[11px] text-rose-500 mt-1 font-semibold">{errors.days.message}</p>}
        </div>

        <div>
          <label className="block font-semibold text-primaryText mb-1">Reason for Absence</label>
          <textarea
            rows={3}
            placeholder="Provide brief details for your supervisor..."
            {...register('reason')}
            className="w-full bg-slate-50 border border-border p-2.5 rounded-xl text-primaryText outline-none focus:bg-white focus:border-brand-500 font-medium"
          />
          {errors.reason && <p className="text-[11px] text-rose-500 mt-1 font-semibold">{errors.reason.message}</p>}
        </div>

        <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setModalState((prev) => ({ ...prev, applyLeave: false }))}
          >
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
            {isSubmitting ? 'Submitting...' : 'Submit Application'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
