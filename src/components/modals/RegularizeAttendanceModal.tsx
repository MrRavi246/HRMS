import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Clock } from 'lucide-react';
import { useHRMS } from '../../context/HRMSContext';
import { MasterModal } from '../common/MasterModal';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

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
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RegularizeFormValues>({
    resolver: zodResolver(regularizeSchema),
    defaultValues: {
      issueType: 'Biometric Reader Glitch / Missed Punch',
      reason: '',
    },
  });

  const issueType = watch('issueType');

  if (!record) return null;

  const handleClose = () => {
    reset();
    setModalState((prev) => ({ ...prev, regularize: null }));
  };

  const onSubmit = (data: RegularizeFormValues) => {
    regularizeAttendance(record.id, `${data.issueType}: ${data.reason}`);
    handleClose();
  };

  return (
    <MasterModal
      isOpen={!!record}
      onClose={handleClose}
      width="md"
      leadIcon={
        <div className="w-10 h-10 rounded-[8px] border border-[#E4E4DE] dark:border-[#27282F] bg-[#F2F2EB] dark:bg-zinc-800/80 flex items-center justify-center text-zinc-700 dark:text-zinc-200">
          <Clock className="w-5 h-5 stroke-[1.8]" />
        </div>
      }
      title="Regularize attendance"
      description={`Correct punch record for ${record.date}`}
      footerLeft={
        <span className="text-xs text-[#71727A] dark:text-zinc-400">
          Sent to reporting manager for audit
        </span>
      }
      footerRight={
        <>
          <button
            type="button"
            onClick={handleClose}
            className="h-10 px-4 text-xs font-semibold rounded-[8px] border border-[#E4E4DE] dark:border-[#27282F] bg-white dark:bg-[#1C1D22] text-[#141519] dark:text-zinc-200 hover:bg-[#F2F2EC] dark:hover:bg-[#25262C] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit(onSubmit)}
            disabled={isSubmitting}
            className="h-10 px-5 text-xs font-semibold rounded-[8px] bg-[#141519] hover:bg-[#25272F] text-white transition-colors disabled:opacity-50"
          >
            {isSubmitting ? 'Submitting...' : 'Submit regularization'}
          </button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Current Log Summary */}
        <div className="p-3 bg-[#F9F9F6] dark:bg-zinc-900/40 rounded-[8px] border border-[#E4E4DE] dark:border-[#27282F] text-xs space-y-1">
          <p className="font-semibold text-[#141519] dark:text-white">Current system log:</p>
          <p className="text-[#71727A] dark:text-zinc-400">
            Clock in: <strong className="font-semibold text-[#141519] dark:text-white">{record.punchIn}</strong> · Clock out:{' '}
            <strong className="font-semibold text-[#141519] dark:text-white">{record.punchOut}</strong> · Status:{' '}
            <strong className="text-amber-700 dark:text-amber-400 uppercase font-semibold">{record.status}</strong>
          </p>
        </div>

        {/* Issue Category */}
        <div>
          <label className="block text-xs font-medium text-[#141519] dark:text-zinc-200 mb-1.5">
            Issue category <span className="text-red-500">*</span>
          </label>
          <Select
            value={issueType}
            onValueChange={(val) => setValue('issueType', val, { shouldValidate: true })}
          >
            <SelectTrigger className="h-10 rounded-[8px] border-[#E4E4DE] dark:border-[#27282F] text-xs font-medium bg-white dark:bg-zinc-900">
              <SelectValue placeholder="Select issue category" />
            </SelectTrigger>
            <SelectContent className="rounded-[8px] border-[#E4E4DE] dark:border-[#27282F]">
              <SelectItem value="Biometric Reader Glitch / Missed Punch">Biometric Reader Glitch / Missed Punch</SelectItem>
              <SelectItem value="On Duty Client Site Visit">On Duty Client Site Visit</SelectItem>
              <SelectItem value="Approved Work from Home">Approved Work from Home</SelectItem>
              <SelectItem value="Official Travel / Airport Transit">Official Travel / Airport Transit</SelectItem>
            </SelectContent>
          </Select>
          {errors.issueType && <p className="text-[11px] text-red-600 mt-1 font-medium">{errors.issueType.message}</p>}
        </div>

        {/* Explanation */}
        <div>
          <label className="block text-xs font-medium text-[#141519] dark:text-zinc-200 mb-1.5">
            Explanation / Remarks <span className="text-red-500">*</span>
          </label>
          <textarea
            rows={3}
            placeholder="Explain why the punch was missed or delayed..."
            {...register('reason')}
            className="w-full p-3 rounded-[8px] border border-[#E4E4DE] dark:border-[#27282F] bg-white dark:bg-zinc-900 text-xs font-medium text-[#141519] dark:text-white placeholder:text-zinc-400 outline-none focus:border-zinc-900 dark:focus:border-zinc-400 transition-colors resize-none"
          />
          {errors.reason && <p className="text-[11px] text-red-600 mt-1 font-medium">{errors.reason.message}</p>}
        </div>
      </form>
    </MasterModal>
  );
};
