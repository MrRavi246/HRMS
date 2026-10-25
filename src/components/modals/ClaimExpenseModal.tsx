import React, { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useHRMS } from '../../context/HRMSContext';
import { MasterModal } from '../common/MasterModal';
import { Receipt, Upload, Calendar } from 'lucide-react';
import { documentService } from '../../services/api';
import { getISTDateString } from '../../utils/istDate';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const claimExpenseSchema = z.object({
  title: z.string().min(3, 'Expense title must be at least 3 characters'),
  category: z.enum(['Travel', 'Food', 'Hotel', 'Fuel', 'Internet', 'Office']),
  amount: z.number().positive('Amount must be greater than zero'),
  date: z.string().min(1, 'Invoice date is required'),
});

type ClaimExpenseFormValues = z.infer<typeof claimExpenseSchema>;

export const ClaimExpenseModal: React.FC = () => {
  const { modalState, setModalState, addExpenseClaim } = useHRMS();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ClaimExpenseFormValues>({
    resolver: zodResolver(claimExpenseSchema),
    defaultValues: {
      title: '',
      category: 'Travel',
      amount: 1500,
      date: getISTDateString(),
    },
  });

  const category = watch('category');

  const handleClose = () => {
    reset();
    setSelectedFile(null);
    setFilePreview(null);
    setModalState((prev) => ({ ...prev, claimExpense: false }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onloadend = () => {
          setFilePreview(reader.result as string);
        };
        reader.readAsDataURL(file);
      } else {
        setFilePreview(null);
      }
    }
  };

  const onSubmit = async (data: ClaimExpenseFormValues) => {
    let receiptUrl: string | undefined = undefined;

    if (selectedFile) {
      let localFallbackUrl = filePreview;
      if (!localFallbackUrl) {
        try {
          localFallbackUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result as string);
            reader.readAsDataURL(selectedFile);
          });
        } catch {
          localFallbackUrl = URL.createObjectURL(selectedFile);
        }
      }
      receiptUrl = localFallbackUrl || undefined;

      try {
        setUploadingFile(true);
        const formData = new FormData();
        formData.append('file', selectedFile);
        formData.append('title', `Receipt: ${data.title}`);
        formData.append('category', 'receipt');

        const res = await documentService.upload(formData);
        if (res.success && res.data) {
          const fp = res.data.filePath;
          if (fp) {
            receiptUrl = fp.startsWith('http') || fp.startsWith('data:') ? fp : `/uploads/${fp}`;
          }
        }
      } catch (err) {
        console.warn('Backend file upload fallback to local preview data:', err);
      } finally {
        setUploadingFile(false);
      }
    }

    addExpenseClaim({ ...data, receiptUrl });
    handleClose();
  };

  return (
    <MasterModal
      isOpen={modalState.claimExpense}
      onClose={handleClose}
      width="md"
      leadIcon={
        <div className="w-10 h-10 rounded-[8px] border border-[#E4E4DE] dark:border-[#27282F] bg-[#F2F2EB] dark:bg-zinc-800/80 flex items-center justify-center text-zinc-700 dark:text-zinc-200">
          <Receipt className="w-5 h-5 stroke-[1.8]" />
        </div>
      }
      title="Submit expense claim"
      description="Upload invoice or receipt for reimbursement"
      footerLeft={
        <span className="text-xs text-[#71727A] dark:text-zinc-400">
          Reviewed by finance & department head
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
            disabled={isSubmitting || uploadingFile}
            className="h-10 px-5 text-xs font-semibold rounded-[8px] bg-[#141519] hover:bg-[#25272F] text-white transition-colors disabled:opacity-50"
          >
            {uploadingFile ? 'Uploading...' : isSubmitting ? 'Submitting...' : 'Submit claim'}
          </button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#141519] dark:text-zinc-200 mb-1.5">
            Expense title / Purpose <span className="text-red-500">*</span>
          </label>
          <Input
            type="text"
            placeholder="e.g. Client Dinner at Marriott or Cab to Airport"
            {...register('title')}
            className="h-10 rounded-[8px] border-[#E4E4DE] dark:border-[#27282F] text-xs font-medium"
          />
          {errors.title && <p className="text-[11px] text-red-600 mt-1 font-medium">{errors.title.message}</p>}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#141519] dark:text-zinc-200 mb-1.5">
              Category <span className="text-red-500">*</span>
            </label>
            <Select
              value={category}
              onValueChange={(val: any) => setValue('category', val, { shouldValidate: true })}
            >
              <SelectTrigger className="h-10 rounded-[8px] border-[#E4E4DE] dark:border-[#27282F] text-xs font-medium bg-white dark:bg-zinc-900">
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent className="rounded-[8px] border-[#E4E4DE] dark:border-[#27282F]">
                <SelectItem value="Travel">Travel / Flight</SelectItem>
                <SelectItem value="Fuel">Fuel / Local Cab</SelectItem>
                <SelectItem value="Food">Meals & Food</SelectItem>
                <SelectItem value="Hotel">Hotel Accommodation</SelectItem>
                <SelectItem value="Internet">Internet / Mobile</SelectItem>
                <SelectItem value="Office">Office Supplies</SelectItem>
              </SelectContent>
            </Select>
            {errors.category && <p className="text-[11px] text-red-600 mt-1 font-medium">{errors.category.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#141519] dark:text-zinc-200 mb-1.5">
              Amount (INR ₹) <span className="text-red-500">*</span>
            </label>
            <Input
              type="number"
              min={1}
              step={0.01}
              placeholder="e.g. 2450"
              {...register('amount', { valueAsNumber: true })}
              className="h-10 rounded-[8px] border-[#E4E4DE] dark:border-[#27282F] text-xs font-medium font-mono"
            />
            {errors.amount && <p className="text-[11px] text-red-600 mt-1 font-medium">{errors.amount.message}</p>}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#141519] dark:text-zinc-200 mb-1.5">
            Invoice / Expense date <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Input
              type="date"
              {...register('date')}
              className="h-10 pr-8 rounded-[8px] border-[#E4E4DE] dark:border-[#27282F] text-xs font-medium"
            />
            <Calendar className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
          {errors.date && <p className="text-[11px] text-red-600 mt-1 font-medium">{errors.date.message}</p>}
        </div>

        {/* File Upload Area */}
        <div>
          <label className="block text-xs font-medium text-[#141519] dark:text-zinc-200 mb-1.5">
            Attach receipt or bill
          </label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,application/pdf"
            className="hidden"
            onChange={handleFileChange}
          />
          {selectedFile ? (
            <div className="flex items-center justify-between p-3 bg-[#F9F9F6] dark:bg-zinc-900/40 border border-[#E4E4DE] dark:border-[#27282F] rounded-[8px]">
              <div className="flex items-center gap-3 min-w-0">
                {filePreview ? (
                  <img
                    src={filePreview}
                    alt="Proof preview"
                    className="w-10 h-10 rounded-[6px] object-cover border border-[#E4E4DE] shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-[6px] bg-[#F2F2EB] dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-300 shrink-0">
                    <Upload className="w-4 h-4" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#141519] dark:text-white truncate">{selectedFile.name}</p>
                  <p className="text-[11px] text-[#71727A]">{(selectedFile.size / 1024).toFixed(1)} KB · Attached</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedFile(null);
                  setFilePreview(null);
                }}
                className="text-xs text-red-600 hover:underline font-medium px-2 py-1 cursor-pointer"
              >
                Remove
              </button>
            </div>
          ) : (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-[#E4E4DE] dark:border-[#27282F] hover:border-zinc-400 rounded-[8px] p-4 text-center cursor-pointer bg-[#F9F9F6] dark:bg-zinc-900/20 transition-colors"
            >
              <Upload className="w-5 h-5 text-zinc-400 mx-auto mb-1" />
              <p className="text-xs font-semibold text-[#141519] dark:text-white">Click to select bill image or PDF</p>
              <p className="text-[11px] text-zinc-500">PNG, JPG, PDF up to 10MB</p>
            </div>
          )}
        </div>
      </form>
    </MasterModal>
  );
};
