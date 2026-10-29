import React from 'react';
import { cn } from '@/lib/utils';

export type LoaderSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type LoaderVariant =
  | 'page'
  | 'section'
  | 'card'
  | 'modal'
  | 'inline'
  | 'button'
  | 'overlay';

export interface LoaderProps {
  /** Size of the morphing shape: xs (14px), sm (20px), md (35px), lg (48px), xl (64px) */
  size?: LoaderSize;
  /** Presentation variant */
  variant?: LoaderVariant;
  /** Primary message text (e.g. "Loading attendance records...", "Saving...") */
  text?: React.ReactNode;
  /** Optional secondary subtitle text */
  subtext?: React.ReactNode;
  /** Additional container CSS class */
  className?: string;
  /** Additional CSS class directly on the morphing .loader element */
  loaderClassName?: string;
  /** Whether the overlay variant covers the full viewport fixed instead of parent */
  fullScreen?: boolean;
  /** Whether to apply backdrop blur for overlay variant */
  blur?: boolean;
  /** Explicit minimum height for section/card/page variants */
  minHeight?: string | number;
}

const SIZE_CLASS_MAP: Record<LoaderSize, string> = {
  xs: 'loader-xs',
  sm: 'loader-sm',
  md: 'loader-md',
  lg: 'loader-lg',
  xl: 'loader-xl',
};

const DEFAULT_SIZE_BY_VARIANT: Record<LoaderVariant, LoaderSize> = {
  button: 'xs',
  inline: 'sm',
  card: 'sm',
  modal: 'sm',
  section: 'md',
  page: 'lg',
  overlay: 'lg',
};

export const Loader: React.FC<LoaderProps> = ({
  size,
  variant = 'section',
  text,
  subtext,
  className,
  loaderClassName,
  fullScreen = false,
  blur = true,
  minHeight,
}) => {
  const resolvedSize = size || DEFAULT_SIZE_BY_VARIANT[variant];
  const sizeClass = SIZE_CLASS_MAP[resolvedSize];

  // Morphing shape element
  const morphElement = (
    <span
      className={cn('loader', sizeClass, loaderClassName)}
      aria-hidden="true"
    />
  );

  // Accessible screen reader label
  const srText = typeof text === 'string' ? text : 'Loading, please wait...';

  // 1. Button variant (compact inline for inside buttons)
  if (variant === 'button') {
    return (
      <span
        role="status"
        aria-live="polite"
        className={cn('inline-flex items-center justify-center gap-2 select-none shrink-0', className)}
      >
        {morphElement}
        {text ? <span className="truncate">{text}</span> : <span className="sr-only">{srText}</span>}
      </span>
    );
  }

  // 2. Inline variant (compact horizontal layout for tags, status indicators, badges)
  if (variant === 'inline') {
    return (
      <span
        role="status"
        aria-live="polite"
        className={cn('inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300', className)}
      >
        {morphElement}
        {text ? <span>{text}</span> : <span className="sr-only">{srText}</span>}
      </span>
    );
  }

  // 3. Modal Banner / Modal Card variant
  if (variant === 'modal') {
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn(
          'flex items-center gap-3.5 p-3.5 rounded-xl bg-slate-50/90 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-xs shadow-xs animate-in fade-in duration-150',
          className
        )}
      >
        <div className="shrink-0 flex items-center justify-center">{morphElement}</div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-slate-800 dark:text-white truncate">
            {text || 'Fetching latest record from database...'}
          </p>
          {subtext && <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">{subtext}</p>}
        </div>
        <span className="sr-only">{srText}</span>
      </div>
    );
  }

  // 4. Overlay variant (blocking backdrop for async batch operations, PDF export, payroll)
  if (variant === 'overlay') {
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn(
          fullScreen ? 'fixed inset-0 z-50' : 'absolute inset-0 z-40 rounded-inherit',
          'flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-200',
          blur ? 'backdrop-blur-xs' : '',
          'bg-black/50 dark:bg-black/70',
          className
        )}
      >
        <div className="relative p-6 sm:p-7 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/80 dark:border-white/10 shadow-2xl flex flex-col items-center gap-4 max-w-sm w-full mx-4">
          <div className="flex items-center justify-center py-2">{morphElement}</div>
          {(text || subtext) && (
            <div className="space-y-1">
              {text && (
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {text}
                </p>
              )}
              {subtext && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {subtext}
                </p>
              )}
            </div>
          )}
          <span className="sr-only">{srText}</span>
        </div>
      </div>
    );
  }

  // 5. Card variant (for inside widgets / stats cards)
  if (variant === 'card') {
    return (
      <div
        role="status"
        aria-live="polite"
        style={minHeight ? { minHeight } : undefined}
        className={cn(
          'flex flex-col items-center justify-center p-6 min-h-[140px] w-full text-center animate-in fade-in duration-150',
          className
        )}
      >
        <div className="flex items-center justify-center mb-2.5">{morphElement}</div>
        {text && <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{text}</p>}
        {subtext && <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">{subtext}</p>}
        <span className="sr-only">{srText}</span>
      </div>
    );
  }

  // 6. Page variant (full view / route suspense fallback)
  if (variant === 'page') {
    return (
      <div
        role="status"
        aria-live="polite"
        style={minHeight ? { minHeight } : undefined}
        className={cn(
          'flex flex-col items-center justify-center min-h-[480px] w-full p-8 text-center animate-in fade-in duration-200',
          className
        )}
      >
        <div className="flex items-center justify-center mb-4">{morphElement}</div>
        <div className="space-y-1 max-w-md">
          <h3 className="text-sm sm:text-base font-bold text-slate-800 dark:text-white tracking-tight">
            {text || 'Loading workspace...'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {subtext || 'Synchronizing verified enterprise HRMS data'}
          </p>
        </div>
        <span className="sr-only">{srText}</span>
      </div>
    );
  }

  // 7. Section variant (default: for tab content, data tables, form sections)
  return (
    <div
      role="status"
      aria-live="polite"
      style={minHeight ? { minHeight } : undefined}
      className={cn(
        'flex flex-col items-center justify-center p-8 min-h-[220px] w-full text-center animate-in fade-in duration-150',
        className
      )}
    >
      <div className="flex items-center justify-center mb-3">{morphElement}</div>
      {(text || subtext) && (
        <div className="space-y-0.5 max-w-sm">
          {text && (
            <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200">
              {text}
            </p>
          )}
          {subtext && (
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
              {subtext}
            </p>
          )}
        </div>
      )}
      <span className="sr-only">{srText}</span>
    </div>
  );
};

// Convenience semantic aliases
export const PageLoader: React.FC<Omit<LoaderProps, 'variant'>> = (props) => (
  <Loader variant="page" {...props} />
);

export const SectionLoader: React.FC<Omit<LoaderProps, 'variant'>> = (props) => (
  <Loader variant="section" {...props} />
);

export const ModalLoader: React.FC<Omit<LoaderProps, 'variant'>> = (props) => (
  <Loader variant="modal" {...props} />
);

export const ButtonLoader: React.FC<Omit<LoaderProps, 'variant'>> = (props) => (
  <Loader variant="button" size="xs" {...props} />
);

export const OverlayLoader: React.FC<Omit<LoaderProps, 'variant'>> = (props) => (
  <Loader variant="overlay" {...props} />
);

export const InlineLoader: React.FC<Omit<LoaderProps, 'variant'>> = (props) => (
  <Loader variant="inline" size="sm" {...props} />
);

