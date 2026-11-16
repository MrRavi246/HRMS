import React, { useState, useEffect, useMemo } from 'react';
import { Clock, Calendar, ArrowRight, AlertCircle, CheckCircle2, ShieldCheck, Info, X } from 'lucide-react';
import { useHRMS } from '../../context/HRMSContext';
import { usePermissionBalanceQuery, useApplyPermissionMutation } from '../../hooks/useHRMSQueries';
import { getISTDateString } from '../../utils/istDate';
import { MasterModal } from '../common/MasterModal';

const REASON_TEMPLATES = [
  'Doctor / Medical appointment',
  'Severe traffic / Transit breakdown',
  'Urgent personal / Family matter',
  'Government / Bank statutory work',
  'Child school / Daycare pickup',
];

export const ApplyPermissionModal: React.FC = () => {
  const { modalState, setModalState, showToast } = useHRMS();
  const isOpen = modalState.applyPermission;

  const todayStr = getISTDateString();
  const [type, setType] = useState<'late_coming' | 'early_going'>('late_coming');
  const [date, setDate] = useState<string>(todayStr);
  const [durationMinutes, setDurationMinutes] = useState<number>(60);
  const [expectedTime, setExpectedTime] = useState<string>('10:30 AM');
  const [reason, setReason] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);

  // Parse month and year from selected date for live balance query
  const { targetMonth, targetYear } = useMemo(() => {
    const d = new Date(date || todayStr);
    return {
      targetMonth: isNaN(d.getTime()) ? new Date().getMonth() + 1 : d.getMonth() + 1,
      targetYear: isNaN(d.getTime()) ? new Date().getFullYear() : d.getFullYear(),
    };
  }, [date, todayStr]);

  const { data: balance, isLoading: isBalanceLoading, refetch: refetchBalance } = usePermissionBalanceQuery(
    targetMonth,
    targetYear
  );

  const applyMutation = useApplyPermissionMutation();

  // Reset or initialize expected time when type or duration changes
  useEffect(() => {
    if (type === 'late_coming') {
      if (durationMinutes === 30) setExpectedTime('10:00 AM');
      else if (durationMinutes === 45) setExpectedTime('10:15 AM');
      else setExpectedTime('10:30 AM');
    } else {
      if (durationMinutes === 30) setExpectedTime('06:00 PM');
      else if (durationMinutes === 45) setExpectedTime('05:45 PM');
      else setExpectedTime('05:30 PM');
    }
  }, [type, durationMinutes]);

  const handleClose = () => {
    setFormError(null);
    setReason('');
    setModalState((prev) => ({ ...prev, applyPermission: false }));
  };

  const remainingQuota = useMemo(() => {
    if (!balance) return { remaining: 0, totalAllowed: type === 'late_coming' ? 3 : 2, used: 0, remainingHours: 0 };
    return type === 'late_coming' ? balance.lateComing : balance.earlyGoing;
  }, [balance, type]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!date) {
      setFormError('Please select a valid date');
      return;
    }

    if (!reason || reason.trim().length < 5) {
      setFormError('Please provide a specific reason of at least 5 characters');
      return;
    }

    if (remainingQuota.remaining <= 0) {
      const typeLabel = type === 'early_going' ? 'Early Going' : 'Late Coming';
      setFormError(`Monthly quota exhausted: You have 0 ${typeLabel} permissions remaining for ${targetMonth}/${targetYear}.`);
      return;
    }

    try {
      await applyMutation.mutateAsync({
        type,
        date,
        durationMinutes,
        expectedTime,
        reason: reason.trim(),
      });

      showToast(
        `Applied for 1-hr ${type === 'early_going' ? 'Early Going' : 'Late Coming'} permission on ${date} successfully!`
      );
      refetchBalance();
      handleClose();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to submit permission request';
      setFormError(msg);
    }
  };

  if (!isOpen) return null;

  return (
    <MasterModal
      isOpen={isOpen}
      onClose={handleClose}
      width="lg"
      leadIcon={
        <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400">
          <Clock className="w-5 h-5" />
        </div>
      }
      title="Apply for Shift Permission"
      description="1-Hour Grace System: 2 Early Going & 3 Late Coming permissions per month"
      footerLeft={
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
          <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>Pending approval by reporting manager / HR</span>
        </div>
      }
      footerRight={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={applyMutation.isPending || remainingQuota.remaining <= 0}
            className="px-5 py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs flex items-center gap-1.5"
          >
            {applyMutation.isPending ? 'Submitting...' : 'Submit Permission'}
          </button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Error message */}
        {formError && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 text-rose-700 dark:text-rose-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-500" />
            <span>{formError}</span>
          </div>
        )}

        {/* 1. Monthly Quota Status Strip */}
        <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-zinc-900/60 border border-slate-200/80 dark:border-zinc-800">
          {/* Late Coming Quota */}
          <div
            onClick={() => setType('late_coming')}
            className={`p-3 rounded-xl border transition-all cursor-pointer ${
              type === 'late_coming'
                ? 'bg-white dark:bg-zinc-800 border-blue-500 ring-2 ring-blue-500/20 shadow-xs'
                : 'bg-transparent border-slate-200/60 dark:border-zinc-800 hover:bg-white/50 dark:hover:bg-zinc-800/50'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900 dark:text-zinc-100 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                Late Coming
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  (balance?.lateComing.remaining ?? 3) > 0
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200/50'
                    : 'bg-rose-50 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-200/50'
                }`}
              >
                {balance?.lateComing.remaining ?? 3} / 3 left
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1.5">
              Up to 1 hr after shift start · <strong>{balance?.lateComing.remainingHours ?? 3} hrs available</strong>
            </p>
          </div>

          {/* Early Going Quota */}
          <div
            onClick={() => setType('early_going')}
            className={`p-3 rounded-xl border transition-all cursor-pointer ${
              type === 'early_going'
                ? 'bg-white dark:bg-zinc-800 border-blue-500 ring-2 ring-blue-500/20 shadow-xs'
                : 'bg-transparent border-slate-200/60 dark:border-zinc-800 hover:bg-white/50 dark:hover:bg-zinc-800/50'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900 dark:text-zinc-100 flex items-center gap-1.5">
                <ArrowRight className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                Early Going
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  (balance?.earlyGoing.remaining ?? 2) > 0
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200/50'
                    : 'bg-rose-50 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-200/50'
                }`}
              >
                {balance?.earlyGoing.remaining ?? 2} / 2 left
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1.5">
              Up to 1 hr before shift end · <strong>{balance?.earlyGoing.remainingHours ?? 2} hrs available</strong>
            </p>
          </div>
        </div>

        {/* 2. Shift Information & Grace Window */}
        <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-900/40 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-bold text-blue-950 dark:text-blue-200">
              Shift: {balance?.shiftTiming || 'General Shift (09:30 AM - 06:30 PM)'}
            </p>
            <p className="text-[11px] text-blue-800/90 dark:text-blue-300/80">
              {type === 'late_coming' ? (
                <>
                  Standard shift starts at <strong>09:30 AM</strong>. With this 1-hr permission, you are authorized to
                  punch in up to <strong>10:30 AM</strong> without receiving a late mark.
                </>
              ) : (
                <>
                  Standard shift ends at <strong>06:30 PM</strong>. With this 1-hr permission, you are authorized to
                  punch out as early as <strong>05:30 PM</strong> without penalty.
                </>
              )}
            </p>
          </div>
        </div>

        {/* 3. Date & Duration Input */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Target Date */}
          <div>
            <label className="block text-slate-700 dark:text-zinc-300 font-semibold mb-1">
              Permission Date <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
              />
            </div>
            <p className="text-[10px] text-slate-400 mt-1">Can apply for today or future dates</p>
          </div>

          {/* Duration in Minutes (up to 60m / 1h) */}
          <div>
            <label className="block text-slate-700 dark:text-zinc-300 font-semibold mb-1">
              Grace Duration <span className="text-red-500">*</span>
            </label>
            <select
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
            >
              <option value={15}>15 Minutes</option>
              <option value={30}>30 Minutes</option>
              <option value={45}>45 Minutes</option>
              <option value={60}>60 Minutes (1 Hour Max)</option>
            </select>
            <p className="text-[10px] text-slate-400 mt-1">Strict maximum: 1 hour (60 min)</p>
          </div>

          {/* Expected Punch Time */}
          <div>
            <label className="block text-slate-700 dark:text-zinc-300 font-semibold mb-1">
              Expected Punch Time
            </label>
            <input
              type="text"
              value={expectedTime}
              onChange={(e) => setExpectedTime(e.target.value)}
              placeholder="e.g. 10:30 AM or 05:30 PM"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
            />
            <p className="text-[10px] text-slate-400 mt-1">Planned arrival or departure</p>
          </div>
        </div>

        {/* 4. Quick Reason Presets */}
        <div>
          <label className="block text-slate-700 dark:text-zinc-300 font-semibold mb-1.5">
            Quick Reason Presets:
          </label>
          <div className="flex flex-wrap gap-1.5">
            {REASON_TEMPLATES.map((tpl) => (
              <button
                key={tpl}
                type="button"
                onClick={() => setReason(tpl)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                  reason === tpl
                    ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-bold'
                    : 'bg-slate-50 dark:bg-zinc-800/60 border-slate-200/80 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                }`}
              >
                {tpl}
              </button>
            ))}
          </div>
        </div>

        {/* 5. Detailed Explanation */}
        <div>
          <label className="block text-slate-700 dark:text-zinc-300 font-semibold mb-1">
            Reason / Remarks <span className="text-red-500">*</span>
          </label>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Please detail why you need early departure or late arrival..."
            className="w-full p-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 font-medium placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none resize-none"
          />
        </div>

        {/* Multi-Stage Routing Notice */}
        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-200/80 dark:border-zinc-700/80 flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-300">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            <strong>Approval Workflow:</strong> Stage 1 Department Manager review &rarr; Stage 2 HR Manager final authorization.
          </span>
        </div>
      </form>
    </MasterModal>
  );
};
