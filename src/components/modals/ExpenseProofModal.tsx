import React, { useState } from 'react';
import { ExpenseClaim } from '../../types/hrms';
import { MasterModal } from '../common/MasterModal';
import { useHRMS } from '../../context/HRMSContext';
import {
  Receipt,
  Download,
  ExternalLink,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Printer,
  Check,
  AlertCircle,
  Calendar,
  User,
  Tag,
  ShieldCheck,
  FileText,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface ExpenseProofModalProps {
  isOpen: boolean;
  onClose: () => void;
  claim: ExpenseClaim | null;
}

export const ExpenseProofModal: React.FC<ExpenseProofModalProps> = ({
  isOpen,
  onClose,
  claim,
}) => {
  const { activeRole, approveExpenseClaim, rejectExpenseClaim, showToast } = useHRMS();
  const [zoom, setZoom] = useState(1);
  const isElevated = activeRole === 'super_admin' || activeRole === 'hr_manager' || activeRole === 'department_manager';

  if (!isOpen || !claim) return null;

  const isPdf = claim.receiptUrl?.toLowerCase().endsWith('.pdf') || claim.receiptUrl?.startsWith('data:application/pdf');

  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 0.25, 2.5));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 0.25, 0.75));
  const handleResetZoom = () => setZoom(1);

  const handleDownload = () => {
    if (!claim.receiptUrl) return;
    const a = document.createElement('a');
    a.href = claim.receiptUrl;
    a.download = `Expense_Proof_${claim.id}_${claim.title.replace(/\s+/g, '_')}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast('Expense proof download started.');
  };

  const handlePrint = () => {
    showToast(`Printing voucher and proof for ${claim.title}`);
    window.print();
  };

  return (
    <MasterModal
      isOpen={isOpen}
      onClose={onClose}
      width="lg"
      leadIcon={
        <div className="w-10 h-10 rounded-[8px] bg-[#EDECE4] dark:bg-[#1F2128] text-[#18191E] dark:text-[#F3F3F5] border border-[#E5E3DC] dark:border-[#282A33] flex items-center justify-center">
          <Receipt className="w-5 h-5 text-[#24262E] dark:text-[#E2E4EC]" />
        </div>
      }
      title="Expense Proof & Tax Receipt"
      description={`Official document uploaded by ${claim.submittedBy}`}
      footerLeft={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="h-10 px-3.5 rounded-[8px] bg-white dark:bg-[#1A1C22] hover:bg-[#FAF9F5] text-[#18191E] dark:text-zinc-200 border border-[#E5E3DC] dark:border-[#282A33] font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Voucher</span>
          </button>

          {claim.receiptUrl && (
            <button
              type="button"
              onClick={handleDownload}
              className="h-10 px-3.5 rounded-[8px] bg-white dark:bg-[#1A1C22] hover:bg-[#FAF9F5] text-[#18191E] dark:text-zinc-200 border border-[#E5E3DC] dark:border-[#282A33] font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Save Proof</span>
            </button>
          )}
        </div>
      }
      footerRight={
        <div className="flex items-center gap-2">
          {isElevated && claim.status === 'pending' && (
            <>
              <button
                type="button"
                onClick={() => {
                  rejectExpenseClaim(claim.id);
                  onClose();
                }}
                className="h-10 px-4 rounded-[8px] bg-red-50 hover:bg-red-100 text-red-700 font-semibold text-xs border border-red-200 transition-colors cursor-pointer"
              >
                Decline
              </button>
              <button
                type="button"
                onClick={() => {
                  approveExpenseClaim(claim.id);
                  onClose();
                }}
                className="h-10 px-4 rounded-[8px] bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5 stroke-[3]" />
                <span>Approve Claim</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-5 rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] bg-[#FAF9F5] dark:bg-[#1C1D22] text-[#18191E] dark:text-zinc-200 hover:bg-[#ECEAE2] font-semibold text-xs transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      }
    >
      <div className="space-y-4 text-xs">
        {/* Claim Summary Card */}
        <div className="p-3.5 rounded-[10px] bg-[#F4F3ED] dark:bg-[#1A1C22] border border-[#E5E3DC] dark:border-[#282A33]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2.5 border-b border-[#E5E3DC] dark:border-[#282A33]">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A8C94] block mb-0.5">
                Voucher Purpose
              </span>
              <h4 className="text-sm font-bold text-[#18191E] dark:text-white leading-snug">{claim.title}</h4>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-center">
              <span
                className={cn(
                  'px-2.5 py-1 rounded-[6px] font-bold uppercase text-[10px] tracking-wide border',
                  claim.status === 'paid'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : claim.status === 'approved'
                    ? 'bg-purple-50 text-purple-800 border-purple-200'
                    : claim.status === 'pending'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-red-50 text-red-800 border-red-200'
                )}
              >
                {claim.status.toUpperCase()}
              </span>
              <div className="px-3 py-1 rounded-[6px] bg-white dark:bg-[#121316] border border-[#E5E3DC] dark:border-[#282A33] text-right">
                <span className="text-[10px] text-[#8A8C94] block font-semibold">Claim Amount</span>
                <span className="text-sm font-bold text-[#18191E] dark:text-white font-mono">
                  ₹{Number(claim.amount || 0).toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2.5 text-xs">
            <div className="flex items-center gap-1.5 text-[#6E7079]">
              <User className="w-3.5 h-3.5 text-[#8A8C94] shrink-0" />
              <div className="truncate">
                <span className="text-[10px] text-[#8A8C94] block">Submitted By</span>
                <span className="font-semibold text-[#18191E] dark:text-white truncate">{claim.submittedBy}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[#6E7079]">
              <Tag className="w-3.5 h-3.5 text-[#8A8C94] shrink-0" />
              <div>
                <span className="text-[10px] text-[#8A8C94] block">Category</span>
                <span className="font-semibold text-[#18191E] dark:text-white">{claim.category}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[#6E7079]">
              <Calendar className="w-3.5 h-3.5 text-[#8A8C94] shrink-0" />
              <div>
                <span className="text-[10px] text-[#8A8C94] block">Expense Date</span>
                <span className="font-mono font-semibold text-[#18191E] dark:text-white">{claim.date}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[#6E7079]">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <div>
                <span className="text-[10px] text-[#8A8C94] block">Tax Verification</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400 text-[11px]">GST Invoice Attached</span>
              </div>
            </div>
          </div>
        </div>

        {/* Uploaded Proof Viewer Section */}
        <div className="min-h-[220px] max-h-[460px] overflow-hidden rounded-[10px] bg-[#121316] border border-[#282A33] flex flex-col relative">
          {/* Proof Controls Header */}
          <div className="flex items-center justify-between px-3.5 py-2 bg-[#181A1F] border-b border-[#282A33] text-white z-10 shrink-0">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs font-bold text-zinc-200">
                {isPdf ? 'PDF Receipt Document' : 'Tax Invoice & Receipt Image'}
              </span>
            </div>

            {claim.receiptUrl && !isPdf && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  disabled={zoom <= 0.75}
                  className="p-1 rounded-[6px] bg-[#22242D] hover:bg-[#2C2E3A] text-zinc-300 disabled:opacity-40 transition-colors cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-mono px-1.5 text-zinc-400">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  disabled={zoom >= 2.5}
                  className="p-1 rounded-[6px] bg-[#22242D] hover:bg-[#2C2E3A] text-zinc-300 disabled:opacity-40 transition-colors cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleResetZoom}
                  className="p-1 rounded-[6px] bg-[#22242D] hover:bg-[#2C2E3A] text-zinc-300 transition-colors cursor-pointer ml-1"
                  title="Reset Zoom"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {claim.receiptUrl && (
              <a
                href={claim.receiptUrl}
                target="_blank"
                rel="noreferrer"
                className="px-2.5 py-1 rounded-[6px] bg-[#22242D] hover:bg-[#2C2E3A] text-zinc-200 text-[11px] font-semibold flex items-center gap-1 transition-colors"
              >
                <ExternalLink className="w-3 h-3" />
                <span>Open Full</span>
              </a>
            )}
          </div>

          {/* Proof Body */}
          <div className="flex-1 overflow-auto p-4 flex items-center justify-center relative bg-[#0E0F12]">
            {claim.receiptUrl ? (
              isPdf ? (
                <div className="text-center p-6 space-y-3">
                  <div className="w-14 h-14 rounded-[10px] bg-red-500/20 text-red-400 mx-auto flex items-center justify-center">
                    <FileText className="w-7 h-7" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">PDF Proof Attached</h4>
                    <p className="text-xs text-zinc-400 mt-1 max-w-sm mx-auto">
                      This voucher contains an official PDF document invoice. Click below to view or download.
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-2 pt-2">
                    <a
                      href={claim.receiptUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-2 rounded-[8px] bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> View PDF Invoice
                    </a>
                    <button
                      type="button"
                      onClick={handleDownload}
                      className="px-4 py-2 rounded-[8px] bg-[#22242D] hover:bg-[#2C2E3A] text-zinc-200 font-semibold text-xs flex items-center gap-1.5 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" /> Download
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className="transition-transform duration-200 ease-out origin-center flex items-center justify-center min-w-full min-h-full"
                  style={{ transform: `scale(${zoom})` }}
                >
                  <img
                    src={claim.receiptUrl}
                    alt={`Proof for ${claim.title}`}
                    className="max-h-[380px] w-auto max-w-full rounded-[6px] shadow-2xl object-contain border border-zinc-800"
                  />
                </div>
              )
            ) : (
              <div className="text-center p-8 text-zinc-500 space-y-2">
                <AlertCircle className="w-10 h-10 text-zinc-600 mx-auto" />
                <h4 className="text-sm font-bold text-zinc-400">No Proof Attached</h4>
                <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                  The employee submitted this voucher without an attached bill or tax invoice.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </MasterModal>
  );
};
