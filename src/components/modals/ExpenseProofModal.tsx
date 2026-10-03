import React, { useState } from 'react';
import { ExpenseClaim } from '../../types/hrms';
import { Badge } from '../common/Badge';
import { useHRMS } from '../../context/HRMSContext';
import { getBackendMediaUrl } from '../../services/api';
import {
  X,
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
  const [imgError, setImgError] = useState(false);
  const isElevated = activeRole === 'super_admin' || activeRole === 'hr_manager' || activeRole === 'department_manager';

  React.useEffect(() => {
    setImgError(false);
    setZoom(1);
  }, [claim?.id, isOpen]);

  if (!isOpen || !claim) return null;

  const resolvedReceiptUrl = getBackendMediaUrl(claim.receiptUrl);
  const isPdf = claim.receiptUrl?.toLowerCase().endsWith('.pdf') || claim.receiptUrl?.startsWith('data:application/pdf');

  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 0.25, 2.5));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 0.25, 0.75));
  const handleResetZoom = () => setZoom(1);

  const handleDownload = () => {
    if (!resolvedReceiptUrl) return;
    const a = document.createElement('a');
    a.href = resolvedReceiptUrl;
    a.download = `Expense_Proof_${claim.id}_${claim.title.replace(/\s+/g, '_')}`;
    a.target = '_blank';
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Dialog Box */}
      <div className="relative w-full max-w-3xl bg-white dark:bg-[#18191B] rounded-3xl border border-slate-200 dark:border-white/10 shadow-2xl p-5 sm:p-6 z-10 max-h-[92vh] flex flex-col animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-start justify-between pb-3 mb-3 border-b border-slate-100 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#111214] text-[#A3E635] flex items-center justify-center font-bold shadow-xs shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-primaryText">Expense Proof & Tax Receipt</h3>
              <p className="text-xs text-secondaryText">
                Official document uploaded by <strong className="text-primaryText">{claim.submittedBy}</strong>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/10 hover:bg-slate-200 text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Claim Summary Card */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 mb-3 shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2.5 border-b border-slate-200/60 dark:border-white/10">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-0.5">
                Voucher Purpose
              </span>
              <h4 className="text-sm font-extrabold text-primaryText leading-snug">{claim.title}</h4>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-center">
              <Badge
                variant={
                  claim.status === 'paid'
                    ? 'success'
                    : claim.status === 'approved'
                    ? 'purple'
                    : claim.status === 'pending'
                    ? 'warning'
                    : 'error'
                }
                dot
              >
                {claim.status.toUpperCase()}
              </Badge>
              <div className="px-3 py-1 rounded-xl bg-white dark:bg-black/30 border border-slate-200 dark:border-white/10 text-right">
                <span className="text-[10px] text-slate-400 block font-semibold">Claim Amount</span>
                <span className="text-sm font-black text-primaryText font-mono">
                  ₹{Number(claim.amount || 0).toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2.5 text-xs">
            <div className="flex items-center gap-1.5 text-secondaryText">
              <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <div className="truncate">
                <span className="text-[10px] text-slate-400 block">Submitted By</span>
                <span className="font-semibold text-primaryText truncate">{claim.submittedBy}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-secondaryText">
              <Tag className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <div>
                <span className="text-[10px] text-slate-400 block">Category</span>
                <span className="font-semibold text-primaryText">{claim.category}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-secondaryText">
              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <div>
                <span className="text-[10px] text-slate-400 block">Expense Date</span>
                <span className="font-mono font-semibold text-primaryText">{claim.date}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-secondaryText">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <div>
                <span className="text-[10px] text-slate-400 block">Tax Verification</span>
                <span className="font-bold text-emerald-600 text-[11px]">GST Invoice Attached</span>
              </div>
            </div>
          </div>
        </div>

        {/* Uploaded Proof Viewer Section */}
        <div className="flex-1 min-h-[220px] max-h-[460px] overflow-hidden rounded-2xl bg-slate-900 border border-slate-800 flex flex-col relative">
          {/* Proof Controls Header */}
          <div className="flex items-center justify-between px-3.5 py-2 bg-slate-950/80 backdrop-blur-md border-b border-slate-800 text-white z-10 shrink-0">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#A3E635] animate-pulse" />
              <span className="text-xs font-bold text-slate-200">
                {isPdf ? 'PDF Receipt Document' : 'Tax Invoice & Receipt Image'}
              </span>
            </div>

            {claim.receiptUrl && !isPdf && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  disabled={zoom <= 0.75}
                  className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-40 transition-colors cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-mono px-1.5 text-slate-400">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  disabled={zoom >= 2.5}
                  className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-40 transition-colors cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleResetZoom}
                  className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer ml-1"
                  title="Reset Zoom"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {resolvedReceiptUrl && (
              <div className="flex items-center gap-1.5">
                <a
                  href={resolvedReceiptUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Open Full</span>
                </a>
              </div>
            )}
          </div>

          {/* Proof Body */}
          <div className="flex-1 overflow-auto p-4 flex items-center justify-center relative bg-slate-950/40">
            {resolvedReceiptUrl ? (
              isPdf ? (
                <div className="text-center p-6 space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-rose-500/20 text-rose-400 mx-auto flex items-center justify-center">
                    <FileText className="w-7 h-7" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">PDF Proof Attached</h4>
                    <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                      This voucher contains an official PDF document invoice. Click below to view or download.
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-2 pt-2">
                    <a
                      href={resolvedReceiptUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> View PDF Invoice
                    </a>
                    <button
                      type="button"
                      onClick={handleDownload}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" /> Download
                    </button>
                  </div>
                </div>
              ) : imgError ? (
                <div className="text-center p-8 text-slate-400 space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-400 mx-auto flex items-center justify-center mb-1">
                    <Receipt className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-200">Proof Image Unavailable</h4>
                  <p className="text-xs text-slate-400 max-w-xs mx-auto">
                    The proof image could not be loaded from storage or was moved.
                  </p>
                </div>
              ) : (
                <div
                  className="transition-transform duration-200 ease-out origin-center flex items-center justify-center min-w-full min-h-full"
                  style={{ transform: `scale(${zoom})` }}
                >
                  <img
                    src={resolvedReceiptUrl}
                    alt={`Proof for ${claim.title}`}
                    onError={() => setImgError(true)}
                    className="max-h-[380px] w-auto max-w-full rounded-lg shadow-2xl object-contain border border-slate-700/50"
                  />
                </div>
              )
            ) : (
              <div className="text-center p-8 text-slate-400 space-y-2">
                <AlertCircle className="w-10 h-10 text-slate-500 mx-auto" />
                <h4 className="text-sm font-bold text-slate-300">No Proof Attached</h4>
                <p className="text-xs text-slate-500 max-w-xs mx-auto">
                  The employee submitted this voucher without an attached bill or tax invoice.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-3.5 mt-3 border-t border-slate-100 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Voucher</span>
            </button>

            {claim.receiptUrl && (
              <button
                type="button"
                onClick={handleDownload}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Save Proof</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            {isElevated && claim.status === 'pending' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    rejectExpenseClaim(claim.id);
                    onClose();
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs border border-rose-200 transition-colors cursor-pointer"
                >
                  Decline
                </button>
                <button
                  type="button"
                  onClick={() => {
                    approveExpenseClaim(claim.id);
                    onClose();
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                  <span>Approve Claim</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#111214] hover:bg-slate-800 text-white font-bold text-xs transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
