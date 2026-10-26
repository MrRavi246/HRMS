import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { MasterModal } from '../common/MasterModal';
import { leaveService } from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';
import { Calculator, AlertTriangle, CheckCircle2 } from 'lucide-react';

interface SingleLeaveAdjustmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: {
    id: string;
    employeeCode?: string;
    name: string;
    department?: string;
    currentAllocated?: number;
    currentUsed?: number;
    currentPending?: number;
    currentRemaining?: number;
  } | null;
  onSuccess?: () => void;
}

export const SingleLeaveAdjustmentModal: React.FC<SingleLeaveAdjustmentModalProps> = ({
  isOpen,
  onClose,
  employee,
  onSuccess,
}) => {
  const queryClient = useQueryClient();
  const { showToast } = useHRMS();

  const [mode, setMode] = useState<'set_balance' | 'adjust'>('set_balance');
  const [newRemaining, setNewRemaining] = useState<number | string>(employee?.currentRemaining ?? 0);
  const [newUsed, setNewUsed] = useState<number | string>(employee?.currentUsed ?? 0);
  const [delta, setDelta] = useState<number | string>(0);
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  React.useEffect(() => {
    if (employee) {
      setNewRemaining(employee.currentRemaining ?? 0);
      setNewUsed(employee.currentUsed ?? 0);
      setDelta(0);
      setReason('');
    }
  }, [employee]);

  if (!employee) return null;

  const curRemaining = employee.currentRemaining ?? 0;
  const curUsed = employee.currentUsed ?? 0;
  const curPending = employee.currentPending ?? 0;
  const curAllocated = employee.currentAllocated ?? 0;

  let calculatedAfterRemaining = curRemaining;
  let calculatedAfterUsed = curUsed;
  let calculatedAfterAllocated = curAllocated;

  if (mode === 'set_balance') {
    calculatedAfterRemaining = Number(newRemaining) || 0;
    calculatedAfterUsed = Number(newUsed) || 0;
    calculatedAfterAllocated = Math.round((calculatedAfterUsed + curPending + calculatedAfterRemaining) * 10) / 10;
  } else {
    const d = Number(delta) || 0;
    calculatedAfterRemaining = Math.round((curRemaining + d) * 10) / 10;
    calculatedAfterAllocated = Math.round((curAllocated + d) * 10) / 10;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim() || reason.trim().length < 3) {
      showToast('Please provide a valid adjustment reason (min 3 characters)');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await leaveService.adjustSingle({
        employeeId: employee.id,
        mode,
        newUsed: mode === 'set_balance' ? Number(newUsed) : undefined,
        newRemaining: mode === 'set_balance' ? Number(newRemaining) : undefined,
        delta: mode === 'adjust' ? Number(delta) : undefined,
        reason: reason.trim(),
      });

      if (res.success) {
        showToast('Leave balance adjusted successfully');
        queryClient.invalidateQueries({ queryKey: ['leaveBalances'] });
        queryClient.invalidateQueries({ queryKey: ['leaveRequests'] });
        if (onSuccess) onSuccess();
        onClose();
      } else {
        throw new Error(res.message || 'Failed to adjust balance');
      }
    } catch (err: any) {
      showToast(err?.response?.data?.message || err?.message || 'Adjustment failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <MasterModal
      isOpen={isOpen}
      onClose={onClose}
      title="Adjust Employee Leave Balance"
      description={`${employee.name} (${employee.employeeCode || employee.id}) • ${employee.department || 'General'}`}
      width="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Mode Selector */}
        <div className="flex items-center justify-between p-1 bg-slate-100 dark:bg-zinc-800 rounded-lg text-xs font-medium">
          <button
            type="button"
            onClick={() => setMode('set_balance')}
            className={`flex-1 py-1.5 rounded-md text-center transition-colors cursor-pointer ${
              mode === 'set_balance'
                ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white font-semibold shadow-2xs'
                : 'text-slate-600 dark:text-zinc-400'
            }`}
          >
            Set Balance Values
          </button>
          <button
            type="button"
            onClick={() => setMode('adjust')}
            className={`flex-1 py-1.5 rounded-md text-center transition-colors cursor-pointer ${
              mode === 'adjust'
                ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white font-semibold shadow-2xs'
                : 'text-slate-600 dark:text-zinc-400'
            }`}
          >
            Adjust (+ / - Delta)
          </button>
        </div>

        {/* Input fields based on mode */}
        {mode === 'set_balance' ? (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                New Remaining Balance
              </label>
              <input
                type="number"
                step="0.5"
                value={newRemaining}
                onChange={(e) => setNewRemaining(e.target.value)}
                className="w-full px-3 py-1.5 text-sm bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
                New Used Leaves
              </label>
              <input
                type="number"
                step="0.5"
                value={newUsed}
                onChange={(e) => setNewUsed(e.target.value)}
                className="w-full px-3 py-1.5 text-sm bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg"
                required
              />
            </div>
          </div>
        ) : (
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
              Delta to Add or Subtract (+ / - Days)
            </label>
            <input
              type="number"
              step="0.5"
              value={delta}
              onChange={(e) => setDelta(e.target.value)}
              placeholder="e.g. 1.5 or -1.0"
              className="w-full px-3 py-1.5 text-sm bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg"
              required
            />
          </div>
        )}

        {/* Live Invariant Calculation Card */}
        <div className="p-3 bg-slate-50 dark:bg-zinc-800/60 rounded-xl border border-slate-200/80 dark:border-zinc-700/80 text-xs space-y-1.5">
          <div className="flex items-center justify-between text-slate-500">
            <span>Current Balance:</span>
            <span>Rem: {curRemaining} • Used: {curUsed} • Pend: {curPending} • Alloc: {curAllocated}</span>
          </div>
          <div className="flex items-center justify-between font-semibold text-slate-900 dark:text-zinc-100">
            <span>Resulting Balance:</span>
            <span>Rem: {calculatedAfterRemaining} • Used: {calculatedAfterUsed} • Pend: {curPending} • Alloc: {calculatedAfterAllocated}</span>
          </div>
          {calculatedAfterRemaining < 0 && (
            <div className="flex items-center gap-1 text-[11px] text-amber-600 font-medium pt-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Warning: Resulting balance will be negative ({calculatedAfterRemaining})</span>
            </div>
          )}
        </div>

        {/* Mandatory Reason */}
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1">
            Adjustment Reason <span className="text-red-500">*</span>
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explain why this manual adjustment is being made (audit logged)..."
            rows={2}
            className="w-full px-3 py-2 text-xs bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg focus:outline-none focus:ring-1 focus:ring-black dark:focus:ring-white"
            required
          />
        </div>

        {/* Modal Buttons */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800 rounded-lg"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-3.5 py-1.5 text-xs font-semibold bg-black dark:bg-white text-white dark:text-black hover:bg-slate-800 dark:hover:bg-zinc-200 rounded-lg shadow-2xs"
          >
            {isSubmitting ? 'Saving...' : 'Save Adjustment'}
          </button>
        </div>
      </form>
    </MasterModal>
  );
};
