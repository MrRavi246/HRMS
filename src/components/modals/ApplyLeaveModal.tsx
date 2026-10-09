import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Sparkles, ArrowRight, ShieldCheck, Clock } from 'lucide-react';
import { useHRMS } from '../../context/HRMSContext';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';

const applyLeaveSchema = z.object({
  type: z.string().min(1, 'Please select a leave category'),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  days: z
    .number()
    .min(0.5, 'Minimum duration is 0.5 days')
    .max(3, 'Maximum 3 leaves can be taken per application, even if you have a larger quota'),
  reason: z.string().min(5, 'Please provide a reason with at least 5 characters'),
});

type ApplyLeaveFormValues = z.infer<typeof applyLeaveSchema>;

export const ApplyLeaveModal: React.FC = () => {
  const { currentUser, modalState, setModalState, addLeaveRequest, leaveBalances } = useHRMS();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ApplyLeaveFormValues>({
    resolver: zodResolver(applyLeaveSchema),
    defaultValues: {
      type: 'Monthly Leave (1.5 Days/Mo)',
      startDate: new Date().toISOString().split('T')[0],
      endDate: new Date().toISOString().split('T')[0],
      days: 1,
      reason: '',
    },
  });

  const startDate = watch('startDate');
  const endDate = watch('endDate');
  const days = watch('days');

  // Automatically calculate duration when dates change
  React.useEffect(() => {
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      if (!isNaN(start.getTime()) && !isNaN(end.getTime()) && end >= start) {
        const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
        setValue('days', diffDays, { shouldValidate: true });
      }
    }
  }, [startDate, endDate, setValue]);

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
      subtitle="Maximum 3 leaves allowed per application (regardless of total available quota)"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-xs">
        <div>
          <label className="block font-semibold text-primaryText mb-1">Leave Category</label>
          <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#A3E635]" />
              <div>
                <p className="font-bold text-primaryText text-xs leading-none">Monthly Accrued Leave</p>
                <p className="text-[10px] text-slate-500 mt-0.5">Accrues 1.5 Days/mo • Max 3 days per application</p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs font-mono font-black text-[#111318] bg-white px-2.5 py-1 rounded-xl border border-slate-200 shadow-xs block">
                {leaveBalances[0]?.remaining ?? 10.5} Days Total Quota
              </span>
            </div>
          </div>
          <input type="hidden" {...register('type')} value="Monthly Leave (1.5 Days/Mo)" />
          {errors.type && <p className="text-[11px] text-rose-500 mt-1 font-semibold">{errors.type.message}</p>}
        </div>

        {/* Workflow Routing Banner */}
        <div className="p-3 rounded-2xl bg-purple-500/10 border border-purple-500/25 flex items-start gap-2.5 text-purple-950">
          <ShieldCheck className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
          <div className="text-[11px] leading-relaxed">
            <strong className="font-bold text-purple-900">2-Step Approval Pipeline:</strong> Leaves go to your Reporting Manager (
            <strong className="underline text-purple-950 font-black">{currentUser.reportingManager || 'Executive Management'}</strong>
            ) first for review, then forward to HR for final sign-off.
          </div>
        </div>

        {/* 3-Day Maximum Policy Callout */}
        <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5 text-amber-900">
          <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-[11px] leading-relaxed">
            <strong className="font-black text-amber-800">3-Day Maximum Policy Limit:</strong> Even if you have a quota of 10 or more days, employees can take a <strong>maximum of 3 days</strong> in a single leave application.
          </div>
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
          <div className="flex items-center justify-between mb-1">
            <label className="block font-semibold text-primaryText">Number of Leave Days</label>
            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${days > 3 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-800'}`}>
              {days > 3 ? 'Exceeds 3-Day Max Cap' : 'Within 3-Day Limit'}
            </span>
          </div>
          <input
            type="number"
            step="0.5"
            min={0.5}
            max={3}
            {...register('days', { valueAsNumber: true })}
            className={`w-full bg-slate-50 border p-2.5 rounded-xl text-primaryText outline-none focus:bg-white font-medium ${
              errors.days || days > 3 ? 'border-rose-400 bg-rose-50/50' : 'border-border focus:border-brand-500'
            }`}
          />
          {errors.days && <p className="text-[11px] text-rose-500 mt-1 font-semibold">{errors.days.message}</p>}
          {days > 3 && !errors.days && (
            <p className="text-[11px] text-rose-600 mt-1 font-semibold">
              Policy restriction: You cannot apply for more than 3 days at a time even if you have 10+ days quota.
            </p>
          )}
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
