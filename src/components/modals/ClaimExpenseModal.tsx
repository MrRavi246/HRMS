import React, { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useHRMS } from '../../context/HRMSContext';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Upload } from 'lucide-react';
import { documentService } from '../../services/api';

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
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ClaimExpenseFormValues>({
    resolver: zodResolver(claimExpenseSchema),
    defaultValues: {
      title: '',
      category: 'Travel',
      amount: 1500,
      date: new Date().toISOString().split('T')[0],
    },
  });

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
      // 1. Establish immediate fallback data URL so receipt is NEVER lost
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

      // 2. Also attempt genuine backend document archive upload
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
    reset();
    setSelectedFile(null);
    setFilePreview(null);
    setModalState((prev) => ({ ...prev, claimExpense: false }));
  };

  return (
    <Modal
      isOpen={modalState.claimExpense}
      onClose={() => setModalState((prev) => ({ ...prev, claimExpense: false }))}
      title="Submit Business Expense Claim"
      subtitle="Upload tax invoice or receipt for reimbursement"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-xs">
        <div>
          <label className="block font-semibold text-primaryText mb-1">Expense Title / Purpose</label>
          <input
            type="text"
            placeholder="e.g. Client Dinner at Marriott or Uber to Airport"
            {...register('title')}
            className="w-full bg-slate-50 border border-border p-2.5 rounded-xl text-primaryText outline-none focus:bg-white focus:border-brand-500 font-medium"
          />
          {errors.title && <p className="text-[11px] text-rose-500 mt-1 font-semibold">{errors.title.message}</p>}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-primaryText mb-1">Expense Category</label>
            <select
              {...register('category')}
              className="w-full bg-slate-50 border border-border p-2.5 rounded-xl text-primaryText outline-none focus:bg-white focus:border-brand-500 font-medium"
            >
              <option value="Travel">Travel / Flight</option>
              <option value="Fuel">Fuel / Local Cab</option>
              <option value="Food">Meals & Food</option>
              <option value="Hotel">Hotel Accommodation</option>
              <option value="Internet">Internet / Mobile</option>
              <option value="Office">Office Supplies</option>
            </select>
            {errors.category && <p className="text-[11px] text-rose-500 mt-1 font-semibold">{errors.category.message}</p>}
          </div>

          <div>
            <label className="block font-semibold text-primaryText mb-1">Claim Amount (INR ₹)</label>
            <input
              type="number"
              min={1}
              step={0.01}
              placeholder="e.g. 2450"
              {...register('amount', { valueAsNumber: true })}
              className="w-full bg-slate-50 border border-border p-2.5 rounded-xl text-primaryText outline-none focus:bg-white focus:border-brand-500 font-medium"
            />
            {errors.amount && <p className="text-[11px] text-rose-500 mt-1 font-semibold">{errors.amount.message}</p>}
          </div>
        </div>

        <div>
          <label className="block font-semibold text-primaryText mb-1">Invoice / Expense Date</label>
          <input
            type="date"
            {...register('date')}
            className="w-full bg-slate-50 border border-border p-2.5 rounded-xl text-primaryText outline-none focus:bg-white focus:border-brand-500 font-medium"
          />
          {errors.date && <p className="text-[11px] text-rose-500 mt-1 font-semibold">{errors.date.message}</p>}
        </div>

        {/* Genuine File Upload Area */}
        <div>
          <label className="block font-semibold text-primaryText mb-1">Attach Receipt / Tax Invoice</label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,application/pdf"
            className="hidden"
            onChange={handleFileChange}
          />
          {selectedFile ? (
            <div className="flex items-center justify-between p-3 bg-brand-50/60 dark:bg-white/5 border border-brand-200 dark:border-white/10 rounded-2xl">
              <div className="flex items-center gap-3 min-w-0">
                {filePreview ? (
                  <img
                    src={filePreview}
                    alt="Proof preview"
                    className="w-12 h-12 rounded-xl object-cover border border-brand-200 shadow-2xs shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-brand-500 text-white flex items-center justify-center shrink-0 shadow-2xs">
                    <Upload className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold text-primaryText truncate">{selectedFile.name}</p>
                  <p className="text-[10px] text-secondaryText">{(selectedFile.size / 1024).toFixed(1)} KB • Proof Attached & Ready</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedFile(null);
                  setFilePreview(null);
                }}
                className="text-xs text-rose-500 hover:text-rose-700 font-bold px-2 py-1 cursor-pointer"
              >
                Remove
              </button>
            </div>
          ) : (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-200 hover:border-brand-300 rounded-2xl p-4 text-center cursor-pointer bg-slate-50/50 transition-colors"
            >
              <Upload className="w-6 h-6 text-slate-400 mx-auto mb-1" />
              <p className="text-xs font-semibold text-primaryText">Click to select bill image or PDF</p>
              <p className="text-[10px] text-secondaryText">PNG, JPG, PDF up to 10MB</p>
            </div>
          )}
        </div>

        <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setModalState((prev) => ({ ...prev, claimExpense: false }))}
          >
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={isSubmitting || uploadingFile}>
            {uploadingFile ? 'Uploading...' : isSubmitting ? 'Submitting...' : 'Submit Voucher'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
