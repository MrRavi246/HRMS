import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type MasterModalWidth = 'sm' | 'md' | 'lg' | 'xl';

export interface MasterModalProps {
  isOpen: boolean;
  onClose: () => void;
  width?: MasterModalWidth;
  leadIcon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  headerActions?: React.ReactNode;
  subNavigation?: React.ReactNode;
  children: React.ReactNode;
  footerLeft?: React.ReactNode;
  footerRight?: React.ReactNode;
  hideFooter?: boolean;
  hideCloseButton?: boolean;
  className?: string;
  bodyClassName?: string;
}

const WIDTH_CLASSES: Record<MasterModalWidth, string> = {
  sm: 'max-w-[440px]',
  md: 'max-w-[640px]',
  lg: 'max-w-[880px]',
  xl: 'max-w-[1120px]',
};

export const MasterModal: React.FC<MasterModalProps> = ({
  isOpen,
  onClose,
  width = 'md',
  leadIcon,
  title,
  description,
  headerActions,
  subNavigation,
  children,
  footerLeft,
  footerRight,
  hideFooter = false,
  hideCloseButton = false,
  className,
  bodyClassName,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 animate-in fade-in duration-150"
    >
      {/* Scrim: rgba(18, 20, 26, 0.52) - crisp, no blur */}
      <div
        className="fixed inset-0 bg-[#12141A]/52 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Master Modal Shell */}
      <div
        ref={modalRef}
        className={cn(
          'relative w-full z-10 flex flex-col',
          // Refined creative warm neutral surface palette
          'bg-[#FAF9F5] dark:bg-[#121316] text-[#18191E] dark:text-[#F3F3F5]',
          // Radius: 14px shell (mobile viewport full-height sheet)
          'rounded-[14px] max-sm:rounded-none max-sm:h-full max-sm:max-h-full',
          // Creative minimal neutral dividers: #E5E3DC
          'border border-[#E5E3DC] dark:border-[#282A33]',
          // Elevation shadow with subtle warm neutral ambient
          'shadow-[0_24px_64px_-12px_rgba(18,20,26,0.32),0_2px_6px_rgba(18,20,26,0.08)]',
          // Height grows with content up to 100vh - 64px, then body scrolls
          'max-h-[calc(100vh-64px)] overflow-hidden',
          WIDTH_CLASSES[width],
          className
        )}
      >
        {/* Header Slot: px-6 py-5 with warm creative neutral surface */}
        <div className="px-6 py-4.5 sm:py-5 border-b border-[#E5E3DC] dark:border-[#282A33] bg-[#FAF9F5] dark:bg-[#121316] shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              {leadIcon && (
                <div className="shrink-0 flex items-center justify-center">
                  {leadIcon}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-[17px] sm:text-[18px] font-semibold text-[#18191E] dark:text-[#F3F3F5] tracking-[-0.015em] leading-snug truncate">
                  {title}
                </div>
                {description && (
                  <div className="text-[13px] text-[#6E7079] dark:text-[#9DA0AB] font-normal leading-normal mt-0.5">
                    {description}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {headerActions}
              {!hideCloseButton && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close dialog"
                  className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#6E7079] dark:text-[#9DA0AB] hover:text-[#18191E] dark:hover:text-white hover:bg-[#ECEAE2] dark:hover:bg-[#1E2028] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Optional Sub-navigation Slot */}
        {subNavigation && (
          <div className="border-b border-[#E5E3DC] dark:border-[#282A33] bg-[#FAF9F5] dark:bg-[#121316] shrink-0">
            {subNavigation}
          </div>
        )}

        {/* Body Slot: Scrolls, Header and Footer stay pinned */}
        <div
          className={cn(
            'overflow-y-auto flex-1 min-h-0',
            width === 'xl' ? 'p-6 sm:p-7 md:p-8' : 'p-6 sm:p-6 md:p-7',
            bodyClassName
          )}
        >
          {children}
        </div>

        {/* Footer Slot: py-3.5 px-6, creative warm neutral footer #F3F2EB */}
        {!hideFooter && (footerLeft || footerRight) && (
          <div className="px-6 py-3.5 border-t border-[#E5E3DC] dark:border-[#282A33] bg-[#F3F2EB] dark:bg-[#101114] shrink-0 flex items-center justify-between gap-3">
            <div className="flex items-center text-xs text-[#6E7079] dark:text-[#9DA0AB] min-w-0">
              {footerLeft}
            </div>
            <div className="flex items-center gap-2.5 ml-auto shrink-0">
              {footerRight}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export interface MasterConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  isLoading?: boolean;
}

export const MasterConfirmModal: React.FC<MasterConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  isDestructive = true,
  isLoading = false,
}) => {
  return (
    <MasterModal
      isOpen={isOpen}
      onClose={onClose}
      width="sm"
      leadIcon={
        <div className="w-10 h-10 rounded-[8px] bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 border border-red-200/80 dark:border-red-900/60 flex items-center justify-center">
          <svg
            className="w-5 h-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
        </div>
      }
      title={title}
      footerRight={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="h-10 px-4 text-xs font-semibold rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] bg-[#FAF9F5] dark:bg-[#1C1D22] text-[#18191E] dark:text-zinc-200 hover:bg-[#ECEAE2] dark:hover:bg-[#25262C] transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={cn(
              'h-10 px-5 text-xs font-semibold rounded-[8px] text-white transition-colors shadow-xs',
              isDestructive
                ? 'bg-[#A31D1D] hover:bg-[#851616] active:bg-[#6D1212]'
                : 'bg-[#18191E] hover:bg-[#2A2B33]'
            )}
          >
            {isLoading ? 'Processing...' : confirmLabel}
          </button>
        </>
      }
    >
      <div className="text-[13px] text-[#52535A] dark:text-zinc-300 leading-relaxed">
        {description}
      </div>
    </MasterModal>
  );
};
