import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useHRMS } from '../../context/HRMSContext';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';

const regularizeSchema = z.object({
  issueType: z.string().min(1, 'Please select an issue category'),
  reason: z.string().min(5, 'Please provide an explanation of at least 5 characters'),
});

type RegularizeFormValues = z.infer<typeof regularizeSchema>;

export const RegularizeAttendanceModal: React.FC = () => {
  const { modalState, setModalState, regularizeAttendance } = useHRMS();
  const record = modalState.regularize;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RegularizeFormValues>({
    resolver: zodResolver(regularizeSchema),
    defaultValues: {
      issueType: 'Biometric Reader Glitch / Missed Punch',
      reason: '',
    },
  });

  if (!record) return null;

  const onSubmit = (data: RegularizeFormValues) => {
    regularizeAttendance(record.id, `${data.issueType}: ${data.reason}`);
    reset();
    setModalState((prev) => ({ ...prev, regularize: null }));
  };

  return (
    <Modal
      isOpen={!!record}
      onClose={() => setModalState((prev) => ({ ...prev, regularize: null }))}
      title="Attendance Regularization Request"
      subtitle={`Correct punch records for ${record.date}`}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-xs">
        <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 space-y-1">
          <p className="font-semibold text-primaryText">Current System Log:</p>
          <p className="text-secondaryText">
            Clock In: <strong className="text-primaryText">{record.punchIn}</strong> • Clock Out:{' '}
            <strong className="text-primaryText">{record.punchOut}</strong> • Status:{' '}
            <strong className="text-rose-600 uppercase">{record.status}</strong>
          </p>
        </div>

        <div>
          <label className="block font-semibold text-primaryText mb-1">Issue Category</label>
          <select
            {...register('issueType')}
            className="w-full bg-slate-50 border border-border p-2.5 rounded-xl text-primaryText outline-none focus:bg-white focus:border-brand-500 font-medium"
          >
            <option value="Biometric Reader Glitch / Missed Punch">Biometric Reader Glitch / Missed Punch</option>
            <option value="On Duty Client Site Visit">On Duty Client Site Visit</option>
            <option value="Approved Work from Home">Approved Work from Home</option>
            <option value="Official Travel / Airport Transit">Official Travel / Airport Transit</option>
          </select>
          {errors.issueType && <p className="text-[11px] text-rose-500 mt-1 font-semibold">{errors.issueType.message}</p>}
        </div>

        <div>
          <label className="block font-semibold text-primaryText mb-1">Explanation / Remarks</label>
          <textarea
            rows={3}
            placeholder="Explain why the punch was missed or delayed..."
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
            onClick={() => setModalState((prev) => ({ ...prev, regularize: null }))}
          >
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
            {isSubmitting ? 'Submitting...' : 'Submit Regularization'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
