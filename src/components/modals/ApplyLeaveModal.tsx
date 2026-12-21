import React, { useState, useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Calendar, ShieldCheck, Briefcase, Clock, AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import { ButtonLoader, InlineLoader } from '../common/Loader';
import { useHRMS } from '../../context/HRMSContext';
import { useLeaveBalancesQuery, useSubstituteCandidatesQuery } from '../../hooks/useHRMSQueries';
import { getISTDateString } from '../../utils/istDate';
import { MasterModal } from '../common/MasterModal';
import { leaveService } from '../../services/api';
import { Users, UserCheck } from 'lucide-react';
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
  days: z.number().min(0.5, 'Minimum duration is 0.5 days').optional(),
  reason: z.string().min(3, 'Please provide a reason with at least 3 characters'),
});

type ApplyLeaveFormValues = z.infer<typeof applyLeaveSchema>;

export const ApplyLeaveModal: React.FC = () => {
  const { currentUser, modalState, setModalState, addLeaveRequest, leaveBalances, showToast, employees } = useHRMS();
  const { data: dbBalances } = useLeaveBalancesQuery();
  const [durationMode, setDurationMode] = useState<'full' | 'first_half' | 'second_half'>('full');
  const [startSession, setStartSession] = useState<'full' | 'first_half' | 'second_half'>('full');
  const [endSession, setEndSession] = useState<'full' | 'first_half' | 'second_half'>('full');
  const [substituteEmployeeId, setSubstituteEmployeeId] = useState<string>('');
  const [handoverNotes, setHandoverNotes] = useState<string>('');

  const minAllowedDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  }, []);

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
      type: isEmployeeOnProbation ? 'Outdoor Duty' : 'Paid Leave (PL)',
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
  const reason = watch('reason');

  const isOutdoorDuty = Boolean(
    leaveType &&
      (leaveType.toLowerCase().includes('outdoor') || leaveType.trim().toUpperCase() === 'OD')
  );

  const isLwp = Boolean(
    leaveType &&
      (leaveType.toLowerCase().includes('without pay') ||
        leaveType.trim().toUpperCase() === 'LWP' ||
        leaveType.toLowerCase().includes('lop'))
  );

  const { data: rawCandidates = [], isLoading: isLoadingCandidates } = useSubstituteCandidatesQuery(
    {
      startDate,
      endDate,
      session: durationMode,
    },
    Boolean(startDate && endDate && !isOutdoorDuty)
  );

  const candidatesList = useMemo(() => {
    if (rawCandidates && rawCandidates.length > 0) return rawCandidates;
    const myId = currentUser?.id;
    const myDept = currentUser?.department?.trim().toLowerCase();
    return (employees || [])
      .filter((e) => e.id !== myId && e.status === 'active')
      .map((e) => ({
        id: e.id,
        name: e.name || e.employee_code,
        employeeCode: e.employee_code,
        department: e.department || '',
        designation: e.designation || '',
        avatar: e.avatar || null,
        isSameDepartment: Boolean(myDept && e.department?.trim().toLowerCase() === myDept),
        available: true,
        reason: undefined,
      }))
      .sort((a, b) => {
        if (a.isSameDepartment && !b.isSameDepartment) return -1;
        if (!a.isSameDepartment && b.isSameDepartment) return 1;
        return (a.name || '').localeCompare(b.name || '');
      });
  }, [rawCandidates, employees, currentUser]);

  const selectedCandidate = useMemo(() => {
    return candidatesList.find((c) => c.id === substituteEmployeeId);
  }, [candidatesList, substituteEmployeeId]);

  // Live Server Validation State
  const [isValidating, setIsValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<any | null>(null);

  const isMultiDay = Boolean(startDate && endDate && endDate > startDate);
  const effectiveSession: 'full' | 'first_half' | 'second_half' | 'start_half' | 'end_half' | 'both_half' = isMultiDay
    ? startSession !== 'full' && endSession !== 'full'
      ? 'both_half'
      : startSession !== 'full'
      ? 'start_half'
      : endSession !== 'full'
      ? 'end_half'
      : 'full'
    : durationMode;

  // Debounced live validation against server policy
  useEffect(() => {
    if (!startDate || !endDate || !leaveType) return;
    if (endDate < startDate) {
      setValidationResult({
        valid: false,
        errorMessage: 'End date cannot be earlier than start date',
      });
      return;
    }

    const timer = setTimeout(async () => {
      setIsValidating(true);
      try {
        const res = await leaveService.validate({
          type: leaveType,
          startDate,
          endDate,
          session: effectiveSession,
          ...(isMultiDay ? { startSession, endSession } : {}),
          reason,
          substituteEmployeeId: substituteEmployeeId || undefined,
        });
        if (res.success && res.data) {
          setValidationResult(res.data);
          if (res.data.computedDays) {
            setValue('days', res.data.computedDays, { shouldValidate: true });
          }
        }
      } catch (err: any) {
        setValidationResult({
          valid: false,
          errorMessage: err?.response?.data?.message || err?.message || 'Validation failed',
        });
      } finally {
        setIsValidating(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [leaveType, startDate, endDate, durationMode, startSession, endSession, isMultiDay, effectiveSession, reason, substituteEmployeeId, setValue]);

  const handleDurationChange = (mode: 'full' | 'first_half' | 'second_half') => {
    setDurationMode(mode);
    setStartSession('full');
    setEndSession('full');
    if (mode === 'first_half' || mode === 'second_half') {
      if (startDate) {
        setValue('endDate', startDate, { shouldValidate: true });
      }
    }
  };

  const handleClose = () => {
    reset();
    setDurationMode('full');
    setStartSession('full');
    setEndSession('full');
    setSubstituteEmployeeId('');
    setHandoverNotes('');
    setValidationResult(null);
    setModalState((prev) => ({ ...prev, applyLeave: false }));
  };

  const onSubmit = async (data: ApplyLeaveFormValues) => {
    const isOD = data.type.toLowerCase().includes('outdoor') || data.type.toUpperCase() === 'OD';
    if (isEmployeeOnProbation && !isOD) {
      showToast('Paid leave is not available during probation period. You may only apply for Outdoor Duty (OD).');
      return;
    }

    if (validationResult && !validationResult.valid) {
      showToast(validationResult.errorMessage || 'Please resolve validation errors before submitting.');
      return;
    }

    if ((validationResult?.substituteRequired ?? !isOD) && !substituteEmployeeId && !isOD) {
      showToast('A substitute colleague must be selected to cover duties during this leave.');
      return;
    }

    try {
      await addLeaveRequest({
        ...data,
        session: effectiveSession,
        ...(isMultiDay ? { startSession, endSession } : {}),
        days: validationResult?.computedDays || 1,
        substituteEmployeeId: substituteEmployeeId || undefined,
        handoverNotes: handoverNotes || undefined,
      });
      handleClose();
    } catch (err: any) {
      showToast(err?.message || 'Failed to submit leave request');
    }
  };

  const isFormValid = validationResult ? validationResult.valid : true;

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
      description={
        isOutdoorDuty
          ? 'Your reporting manager is notified when you submit, followed by HR approval.'
          : 'First your selected substitute confirms coverage, then your reporting manager approves, followed by HR approval.'
      }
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
          ) : validationResult?.isAdvanceLeave ? (
            <>
              Projected quota for future month: <strong className="font-semibold text-blue-700 dark:text-blue-300">{validationResult.effectiveRemaining ?? balances[0]?.remaining ?? 0} days</strong>
            </>
          ) : (
            <>
              Quota remaining: <strong className="font-semibold text-zinc-800 dark:text-zinc-200">{balances[0]?.remaining ?? 0} days</strong>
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
            disabled={isSubmitting || isValidating || !isFormValid}
            className="h-10 px-5 text-xs font-semibold rounded-[8px] bg-[#12141A] hover:bg-zinc-800 text-white transition-colors disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            {isSubmitting ? (
              <ButtonLoader text="Submitting..." size="xs" />
            ) : isOutdoorDuty ? (
              'Submit OD request'
            ) : (
              'Submit request'
            )}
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
              <SelectItem value="Paid Leave (PL)" disabled={isEmployeeOnProbation}>
                Paid Leave (PL) {isEmployeeOnProbation ? '(Disabled on Probation)' : '(Max 3 Days • 1.5d/Mo Accrual)'}
              </SelectItem>
              <SelectItem value="Leave Without Pay (LWP)">
                Leave Without Pay (LWP - Permitted &gt; 3 Days)
              </SelectItem>
              <SelectItem value="Outdoor Duty">Outdoor Duty (OD - Counts as Present)</SelectItem>
            </SelectContent>
          </Select>
          {errors.type && <p className="text-[11px] text-red-600 mt-1 font-medium">{errors.type.message}</p>}
        </div>

        {/* LWP Notice Banner */}
        {isLwp && (
          <div className="p-3 rounded-[8px] border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/40 flex items-start gap-2.5 text-amber-900 dark:text-amber-200 animate-in fade-in duration-150">
            <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-[11px] leading-relaxed">
              <strong className="font-bold text-amber-950 dark:text-amber-100 block mb-0.5">
                Leave Without Pay (LWP / LOP)
              </strong>
              You may apply for more than 3 consecutive days of LWP. <strong className="font-semibold">LWP does not deduct from your paid leave balance</strong>, but will be processed as unpaid days (loss of pay) during monthly payroll. Subject to approval.
            </div>
          </div>
        )}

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
                min={minAllowedDate}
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
                min={minAllowedDate}
                {...register('endDate')}
                disabled={durationMode !== 'full'}
                className="w-full h-10 px-3 pr-4 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-[#12141A] dark:text-white outline-none focus:border-zinc-900 dark:focus:border-zinc-400 transition-colors disabled:opacity-50"
              />
            </div>
            {errors.endDate && <p className="text-[11px] text-red-600 mt-1 font-medium">{errors.endDate.message}</p>}
          </div>
        </div>

        {/* 7-day past window guidance notice */}
        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
          <span>7-Day Past Leave Window: Missed leaves can be applied up to 7 days in the past (since {minAllowedDate}).</span>
        </p>

        {/* Duration Segmented Control */}
        <div>
          <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
            Duration
          </label>
          {!isMultiDay ? (
            <div className="p-1 rounded-[8px] bg-[#F0F0EC] dark:bg-zinc-800/80 grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => handleDurationChange('full')}
                className={`h-8 text-xs font-medium rounded-[6px] transition-all cursor-pointer ${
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
                className={`h-8 text-xs font-medium rounded-[6px] transition-all cursor-pointer ${
                  durationMode === 'first_half'
                    ? 'bg-white dark:bg-zinc-700 text-[#12141A] dark:text-white shadow-xs font-semibold'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
                }`}
              >
                First half (0.5)
              </button>
              <button
                type="button"
                onClick={() => handleDurationChange('second_half')}
                className={`h-8 text-xs font-medium rounded-[6px] transition-all cursor-pointer ${
                  durationMode === 'second_half'
                    ? 'bg-white dark:bg-zinc-700 text-[#12141A] dark:text-white shadow-xs font-semibold'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
                }`}
              >
                Second half (0.5)
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-2 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-[#FAFAF8] dark:bg-zinc-900/50">
                <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                  Start day ({startDate})
                </div>
                <div className="p-0.5 rounded-[6px] bg-[#F0F0EC] dark:bg-zinc-800/80 grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => setStartSession('full')}
                    className={`h-7 text-[11px] font-medium rounded-[5px] transition-all cursor-pointer ${
                      startSession === 'full'
                        ? 'bg-white dark:bg-zinc-700 text-[#12141A] dark:text-white shadow-xs font-semibold'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
                    }`}
                  >
                    Full day (1)
                  </button>
                  <button
                    type="button"
                    onClick={() => setStartSession('second_half')}
                    className={`h-7 text-[11px] font-medium rounded-[5px] transition-all cursor-pointer ${
                      startSession !== 'full'
                        ? 'bg-white dark:bg-zinc-700 text-[#12141A] dark:text-white shadow-xs font-semibold'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
                    }`}
                  >
                    Half day (0.5)
                  </button>
                </div>
              </div>
              <div className="p-2 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-[#FAFAF8] dark:bg-zinc-900/50">
                <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
                  End day ({endDate})
                </div>
                <div className="p-0.5 rounded-[6px] bg-[#F0F0EC] dark:bg-zinc-800/80 grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => setEndSession('full')}
                    className={`h-7 text-[11px] font-medium rounded-[5px] transition-all cursor-pointer ${
                      endSession === 'full'
                        ? 'bg-white dark:bg-zinc-700 text-[#12141A] dark:text-white shadow-xs font-semibold'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
                    }`}
                  >
                    Full day (1)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEndSession('first_half')}
                    className={`h-7 text-[11px] font-medium rounded-[5px] transition-all cursor-pointer ${
                      endSession !== 'full'
                        ? 'bg-white dark:bg-zinc-700 text-[#12141A] dark:text-white shadow-xs font-semibold'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
                    }`}
                  >
                    Half day (0.5)
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Live Server Calculation / Off-Days Summary */}
          <div className="flex items-center justify-between mt-2 text-[11px] text-zinc-500">
            <span className="flex items-center gap-1.5">
              {isValidating && <InlineLoader size="xs" />}
              <span>
                {isOutdoorDuty ? 'Duration' : 'Deducted leave days'}:{' '}
                <strong className="font-semibold text-zinc-800 dark:text-zinc-200">
                  {validationResult?.computedDays ?? 1} {validationResult?.computedDays === 1 ? 'day' : 'days'}
                </strong>
              </span>
              {validationResult?.offDates?.length > 0 && (
                <span className="text-[10px] text-slate-400">
                  ({validationResult.offDates.length} Sunday/holiday excluded)
                </span>
              )}
            </span>
            {!isOutdoorDuty && (
              <span className="text-[11px] text-slate-400">
                Monthly limit: 3 days max
              </span>
            )}
          </div>
        </div>

        {/* Live Validation Alert Banner (Errors / Sandwich / Limits) */}
        {validationResult && !validationResult.valid && (
          <div className="p-3 rounded-lg border border-red-200 bg-red-50 dark:border-red-900/60 dark:bg-red-950/30 flex items-start gap-2.5 text-red-700 dark:text-red-300 animate-in fade-in duration-150">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
            <div className="text-xs leading-relaxed font-medium">
              {validationResult.errorMessage}
            </div>
          </div>
        )}

        {/* Advance Leave Notice Banner */}
        {validationResult && validationResult.valid && validationResult.isAdvanceLeave && (
          <div className="p-3 rounded-lg border border-blue-200 bg-blue-50/80 dark:border-blue-900/60 dark:bg-blue-950/30 flex items-start gap-2.5 text-blue-800 dark:text-blue-200 animate-in fade-in duration-150">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
            <div className="text-xs leading-relaxed">
              <strong className="font-semibold block mb-0.5 text-blue-950 dark:text-blue-100">
                Advance Leave Application (Future Month)
              </strong>
              Applying in advance for upcoming month(s). Projected quota available for that period: <strong>{validationResult.effectiveRemaining} days</strong> (includes current balance + future monthly accrual of +{validationResult.projectedAccrual}d).
            </div>
          </div>
        )}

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

        {/* Substitute Colleague Selection (Coverage) */}
        {!isOutdoorDuty && (
          <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-zinc-800">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200">
                Substitute colleague (Coverage){' '}
                {(validationResult?.substituteRequired ?? !isOutdoorDuty) ? (
                  <span className="text-red-500">*</span>
                ) : (
                  <span className="text-zinc-400 font-normal">(Optional)</span>
                )}
              </label>
              {isLoadingCandidates && <InlineLoader size="xs" text="Checking availability..." />}
            </div>

            <Select
              value={substituteEmployeeId || ((validationResult?.substituteRequired ?? !isOutdoorDuty) ? '' : 'none')}
              onValueChange={(val) => setSubstituteEmployeeId(val === 'none' ? '' : val)}
            >
              <SelectTrigger className="h-10 rounded-[8px] border-[#E3E3DF] dark:border-zinc-800 text-xs font-medium bg-white dark:bg-zinc-900 focus:ring-1 focus:ring-zinc-900">
                <SelectValue placeholder="Select a covering substitute colleague" />
              </SelectTrigger>
              <SelectContent className="rounded-[8px] border-[#E3E3DF] dark:border-zinc-800 max-h-64">
                {!(validationResult?.substituteRequired ?? !isOutdoorDuty) && (
                  <SelectItem value="none">
                    <span className="text-zinc-400">No substitute nominated (Direct to manager)</span>
                  </SelectItem>
                )}
                {candidatesList.map((cand) => (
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

            {/* Handover Notes (shown if substitute selected) */}
            {substituteEmployeeId && (
              <div className="pt-1.5 animate-in fade-in duration-150">
                <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Handover instructions / notes for {selectedCandidate?.name || 'substitute'}
                </label>
                <textarea
                  rows={2}
                  value={handoverNotes}
                  onChange={(e) => setHandoverNotes(e.target.value)}
                  placeholder="Key responsibilities, ongoing client deliverables, emergency escalation contacts..."
                  className="w-full p-2.5 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-[#12141A] dark:text-white placeholder:text-zinc-400 outline-none focus:border-zinc-900 dark:focus:border-zinc-400 transition-colors resize-none"
                />
              </div>
            )}
          </div>
        )}

        {/* Approval Pipeline context notice */}
        <div className="p-3 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-[#FAFAF8] dark:bg-zinc-800/40 flex items-start gap-2.5 text-zinc-600 dark:text-zinc-300">
          <ShieldCheck className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
          <div className="text-[11px] leading-relaxed">
            {selectedCandidate ? (
              <span>
                <strong>Approval Route:</strong> Stage 1 goes to covering colleague{' '}
                <strong className="text-zinc-900 dark:text-white">{selectedCandidate.name}</strong> for coverage
                acceptance → Stage 2 to reporting manager (
                <strong className="text-zinc-900 dark:text-white">
                  {currentUser.reportingManager || 'Executive Management'}
                </strong>
                ) → Stage 3 to HR for authorization.
              </span>
            ) : (
              <span>
                <strong>Approval Route:</strong> Requests route to your reporting manager (
                <strong className="text-zinc-900 dark:text-white">
                  {currentUser.reportingManager || 'Executive Management'}
                </strong>
                ) for initial verification, followed by HR approval.
              </span>
            )}
          </div>
        </div>
      </form>
    </MasterModal>
  );
};
