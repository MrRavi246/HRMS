import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Calendar, ShieldCheck, Briefcase, Clock, AlertTriangle } from 'lucide-react';
import { useHRMS } from '../../context/HRMSContext';
import { useLeaveBalancesQuery } from '../../hooks/useHRMSQueries';
import { getISTDateString } from '../../utils/istDate';
import { MasterModal } from '../common/MasterModal';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const applyLeaveSchema = z.object({
  type: z.string().min(1, 'Please select a leave category'),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  days: z.number().min(0.5, 'Minimum duration is 0.5 days'),
  reason: z.string().min(5, 'Please provide a reason with at least 5 characters'),
}).refine(
  (data) => {
    const isOD = data.type.toLowerCase().includes('outdoor') || data.type.toUpperCase() === 'OD';
    if (!isOD && data.days > 3) {
      return false;
    }
    return true;
  },
  {
    message: 'Maximum 3 leaves can be taken per application (policy limit)',
    path: ['days'],
  }
);

type ApplyLeaveFormValues = z.infer<typeof applyLeaveSchema>;

export const ApplyLeaveModal: React.FC = () => {
  const { currentUser, modalState, setModalState, addLeaveRequest, leaveBalances, showToast } = useHRMS();
  const { data: dbBalances } = useLeaveBalancesQuery();
  const [durationMode, setDurationMode] = useState<'full' | 'first_half' | 'second_half'>('full');

  const balances = dbBalances || leaveBalances;
  const isEmployeeOnProbation = Boolean(
    balances?.[0]?.isProbation ||
    (currentUser as any)?.confirmationStatus === 'probation' ||
    (currentUser as any)?.probationStatus === 'probation'
  );
  const probationEndDate = balances?.[0]?.probationEndDate || (currentUser as any)?.probationEndDate;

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
      type: isEmployeeOnProbation ? 'Outdoor Duty' : 'Monthly Leave (1.5 Days/Mo)',
      startDate: getISTDateString(),
      endDate: getISTDateString(),
      days: 1,
      reason: '',
    },
  });

  useEffect(() => {
    if (isEmployeeOnProbation) {
      setValue('type', 'Outdoor Duty', { shouldValidate: true });
    }
  }, [isEmployeeOnProbation, setValue]);

  const leaveType = watch('type');
  const startDate = watch('startDate');
  const endDate = watch('endDate');
  const days = watch('days');

  const isOutdoorDuty = Boolean(
    leaveType &&
      (leaveType.toLowerCase().includes('outdoor') || leaveType.trim().toUpperCase() === 'OD')
  );

  // Sync dates & calculate duration based on durationMode
  React.useEffect(() => {
    if (durationMode === 'first_half' || durationMode === 'second_half') {
      setValue('days', 0.5, { shouldValidate: true });
      if (startDate) {
        setValue('endDate', startDate, { shouldValidate: true });
      }
    } else if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      if (!isNaN(start.getTime()) && !isNaN(end.getTime()) && end >= start) {
        const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
        setValue('days', isOutdoorDuty ? Math.max(1, diffDays) : Math.min(3, Math.max(1, diffDays)), {
          shouldValidate: true,
        });
      }
    }
  }, [startDate, endDate, durationMode, isOutdoorDuty, setValue]);

  const handleDurationChange = (mode: 'full' | 'first_half' | 'second_half') => {
    setDurationMode(mode);
    if (mode === 'first_half' || mode === 'second_half') {
      setValue('days', 0.5, { shouldValidate: true });
      if (startDate) {
        setValue('endDate', startDate, { shouldValidate: true });
      }
    } else {
      const start = new Date(startDate);
      const end = new Date(endDate);
      if (!isNaN(start.getTime()) && !isNaN(end.getTime()) && end >= start) {
        const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
        setValue('days', isOutdoorDuty ? Math.max(1, diffDays) : Math.min(3, Math.max(1, diffDays)), {
          shouldValidate: true,
        });
      } else {
        setValue('days', 1, { shouldValidate: true });
      }
    }
  };

  const handleClose = () => {
    reset();
    setModalState((prev) => ({ ...prev, applyLeave: false }));
  };

  const onSubmit = (data: ApplyLeaveFormValues) => {
    const isOD = data.type.toLowerCase().includes('outdoor') || data.type.toUpperCase() === 'OD';
    if (isEmployeeOnProbation && !isOD) {
      showToast('Paid leave is not available during probation period. You may only apply for Outdoor Duty (OD).');
      return;
    }
    addLeaveRequest(data);
    handleClose();
  };

  return (
    <MasterModal
      isOpen={modalState.applyLeave}
      onClose={handleClose}
      width="md"
      leadIcon={
        <div className="w-10 h-10 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-[#FAFAF8] dark:bg-zinc-800/80 flex items-center justify-center text-zinc-700 dark:text-zinc-200">
          {isOutdoorDuty ? <Briefcase className="w-5 h-5 stroke-[1.8] text-indigo-600 dark:text-indigo-400" /> : <Calendar className="w-5 h-5 stroke-[1.8]" />}
        </div>
      }
      title={isOutdoorDuty ? 'Apply for Outdoor Duty (OD)' : 'Apply for leave'}
      description="Your reporting manager is notified when you submit, followed by HR approval."
      footerLeft={
        <span className="text-xs text-[#71717A] dark:text-zinc-400">
          {isOutdoorDuty ? (
            <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
              ✓ Leave balance unaffected (0 days deducted)
            </span>
          ) : isEmployeeOnProbation ? (
            <span className="text-amber-600 dark:text-amber-400 font-semibold">
              ⚠️ Probation: 0 paid leave balance
            </span>
          ) : (
            <>
              Quota remaining: <strong className="font-semibold text-zinc-800 dark:text-zinc-200">{leaveBalances[0]?.remaining ?? 10.5} days</strong>
            </>
          )}
        </span>
      }
      footerRight={
        <>
          <button
            type="button"
            onClick={handleClose}
            className="h-10 px-4 text-xs font-semibold rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-800 text-[#12141A] dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit(onSubmit)}
            disabled={isSubmitting}
            className="h-10 px-5 text-xs font-semibold rounded-[8px] bg-[#12141A] hover:bg-zinc-800 text-white transition-colors disabled:opacity-50"
          >
            {isSubmitting ? 'Submitting...' : isOutdoorDuty ? 'Submit OD request' : 'Submit request'}
          </button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Probation Policy Notice */}
        {isEmployeeOnProbation && (
          <div className="p-3.5 rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50/90 dark:bg-amber-950/40 flex items-start gap-3 text-amber-950 dark:text-amber-100 animate-in fade-in duration-150">
            <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <strong className="font-bold block text-amber-900 dark:text-amber-200 mb-0.5">
                Active Probation Period Notice
              </strong>
              In accordance with company policy, employees on probation are not eligible for paid leave (0 leave entitlement) until confirmation{probationEndDate ? ` on ${probationEndDate}` : ''}. You may apply for <strong>Outdoor Duty (OD)</strong>, which counts as Present and does not deduct leave balance.
            </div>
          </div>
        )}

        {/* Leave Type */}
        <div>
          <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
            Leave / duty type <span className="text-red-500">*</span>
          </label>
          <Select
            value={leaveType}
            onValueChange={(val) => setValue('type', val, { shouldValidate: true })}
          >
            <SelectTrigger className="h-10 rounded-[8px] border-[#E3E3DF] dark:border-zinc-800 text-xs font-medium bg-white dark:bg-zinc-900 focus:ring-1 focus:ring-zinc-900">
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent className="rounded-[8px] border-[#E3E3DF] dark:border-zinc-800">
              <SelectItem value="Outdoor Duty">Outdoor Duty (OD - Counts as Present)</SelectItem>
              <SelectItem value="Monthly Leave (1.5 Days/Mo)" disabled={isEmployeeOnProbation}>
                Monthly Accrued Leave {isEmployeeOnProbation ? '(Disabled on Probation)' : '(1.5 Days/Mo)'}
              </SelectItem>
              <SelectItem value="Casual Leave" disabled={isEmployeeOnProbation}>
                Casual Leave {isEmployeeOnProbation ? '(Disabled on Probation)' : ''}
              </SelectItem>
              <SelectItem value="Sick Leave" disabled={isEmployeeOnProbation}>
                Sick / Medical Leave {isEmployeeOnProbation ? '(Disabled on Probation)' : ''}
              </SelectItem>
              <SelectItem value="Compensatory Off" disabled={isEmployeeOnProbation}>
                Compensatory Off {isEmployeeOnProbation ? '(Disabled on Probation)' : ''}
              </SelectItem>
            </SelectContent>
          </Select>
          {errors.type && <p className="text-[11px] text-red-600 mt-1 font-medium">{errors.type.message}</p>}
        </div>

        {/* Outdoor Duty Notice Banner */}
        {isOutdoorDuty && (
          <div className="p-3 rounded-[8px] border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 flex items-start gap-2.5 text-indigo-900 dark:text-indigo-200 animate-in fade-in duration-150">
            <Briefcase className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
            <div className="text-[11px] leading-relaxed">
              <strong className="font-bold text-indigo-950 dark:text-indigo-100 block mb-0.5">
                Official Outdoor Duty (OD)
              </strong>
              Outdoor duty counts as <span className="font-semibold underline">Present</span> and marks your attendance record as <strong className="font-semibold">Gone for Outdoor Duty</strong>. <strong className="font-semibold">It does not deduct from your leave balance</strong>. Requires Department Manager approval followed by HR authorization.
            </div>
          </div>
        )}

        {/* Date Row (From / To) */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
              From <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type="date"
                {...register('startDate')}
                className="w-full h-10 px-3 pr-4 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-[#12141A] dark:text-white outline-none focus:border-zinc-900 dark:focus:border-zinc-400 transition-colors"
              />
              
            </div>
            {errors.startDate && <p className="text-[11px] text-red-600 mt-1 font-medium">{errors.startDate.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
              To <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type="date"
                {...register('endDate')}
                disabled={durationMode !== 'full'}
                className="w-full h-10 px-3 pr-4 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-[#12141A] dark:text-white outline-none focus:border-zinc-900 dark:focus:border-zinc-400 transition-colors disabled:opacity-50"
              />
              
            </div>
            {errors.endDate && <p className="text-[11px] text-red-600 mt-1 font-medium">{errors.endDate.message}</p>}
          </div>
        </div>

        {/* Duration Segmented Control */}
        <div>
          <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
            Duration
          </label>
          <div className="p-1 rounded-[8px] bg-[#F0F0EC] dark:bg-zinc-800/80 grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={() => handleDurationChange('full')}
              className={`h-8 text-xs font-medium rounded-[6px] transition-all ${
                durationMode === 'full'
                  ? 'bg-white dark:bg-zinc-700 text-[#12141A] dark:text-white shadow-xs font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
              }`}
            >
              Full day
            </button>
            <button
              type="button"
              onClick={() => handleDurationChange('first_half')}
              className={`h-8 text-xs font-medium rounded-[6px] transition-all ${
                durationMode === 'first_half'
                  ? 'bg-white dark:bg-zinc-700 text-[#12141A] dark:text-white shadow-xs font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
              }`}
            >
              First half
            </button>
            <button
              type="button"
              onClick={() => handleDurationChange('second_half')}
              className={`h-8 text-xs font-medium rounded-[6px] transition-all ${
                durationMode === 'second_half'
                  ? 'bg-white dark:bg-zinc-700 text-[#12141A] dark:text-white shadow-xs font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
              }`}
            >
              Second half
            </button>
          </div>
          <div className="flex items-center justify-between mt-1 text-[11px] text-zinc-500">
            <span>
              {isOutdoorDuty ? 'Duration' : 'Calculated leaves'}:{' '}
              <strong className="font-semibold text-zinc-800 dark:text-zinc-200">
                {days} {days === 1 ? 'day' : 'days'}
              </strong>
              {isOutdoorDuty && (
                <span className="ml-1.5 text-indigo-600 dark:text-indigo-400 font-semibold">
                  (Counts as Present • 0 leave deducted)
                </span>
              )}
            </span>
            {!isOutdoorDuty && days > 3 && (
              <span className="text-red-600 font-semibold">Exceeds 3-day policy maximum</span>
            )}
          </div>
          {errors.days && <p className="text-[11px] text-red-600 mt-1 font-medium">{errors.days.message}</p>}
        </div>

        {/* Reason Textarea */}
        <div>
          <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
            {isOutdoorDuty ? 'Duty / client details & purpose' : 'Reason'}{' '}
            <span className="text-red-500">*</span>
          </label>
          <textarea
            rows={3}
            placeholder={
              isOutdoorDuty
                ? 'Client meeting, site visit, vendor negotiation, or official offsite task...'
                : 'Reason for leave application...'
            }
            {...register('reason')}
            className="w-full p-3 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-[#12141A] dark:text-white placeholder:text-zinc-400 outline-none focus:border-zinc-900 dark:focus:border-zinc-400 transition-colors resize-none"
          />
          {errors.reason && <p className="text-[11px] text-red-600 mt-1 font-medium">{errors.reason.message}</p>}
        </div>

        {/* Approval Pipeline context notice */}
        <div className="p-3 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-[#FAFAF8] dark:bg-zinc-800/40 flex items-start gap-2.5 text-zinc-600 dark:text-zinc-300">
          <ShieldCheck className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
          <p className="text-[11px] leading-relaxed">
            Requests route to your reporting manager (
            <strong className="font-semibold text-zinc-900 dark:text-white">
              {currentUser.reportingManager || 'Executive Management'}
            </strong>
            ) for initial verification, followed by HR approval.
          </p>
        </div>
      </form>
    </MasterModal>
  );
};
