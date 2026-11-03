import React from 'react';

export const Skeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`animate-pulse bg-slate-200 dark:bg-white/10 rounded-lg ${className}`} />
);

export const TableRowSkeleton: React.FC<{ cols?: number; rows?: number }> = ({ cols = 5, rows = 5 }) => (
  <>
    {Array.from({ length: rows }).map((_, rIdx) => (
      <tr key={rIdx} className="border-b border-slate-100 dark:border-[var(--color-border)] animate-pulse">
        {Array.from({ length: cols }).map((_, cIdx) => (
          <td key={cIdx} className="py-3 px-4">
            <div
              className={`h-4 bg-slate-200 dark:bg-white/10 rounded-md ${
                cIdx === 0 ? 'w-28' : cIdx === 1 ? 'w-36' : 'w-20'
              }`}
            />
          </td>
        ))}
      </tr>
    ))}
  </>
);

export const MetricCardSkeleton: React.FC = () => (
  <div className="p-5 rounded-2xl border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] animate-pulse space-y-3">
    <div className="flex items-center justify-between">
      <div className="h-3 w-24 bg-slate-200 dark:bg-white/10 rounded" />
      <div className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-white/10" />
    </div>
    <div className="h-7 w-20 bg-slate-200 dark:bg-white/10 rounded" />
    <div className="h-2.5 w-32 bg-slate-100 dark:bg-white/5 rounded" />
  </div>
);

export const ChartSkeleton: React.FC<{ height?: number }> = ({ height = 260 }) => (
  <div
    style={{ height }}
    className="w-full rounded-2xl border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] p-5 animate-pulse flex flex-col justify-between"
  >
    <div className="flex justify-between items-center">
      <div className="h-4 w-32 bg-slate-200 dark:bg-white/10 rounded" />
      <div className="h-3 w-20 bg-slate-100 dark:bg-white/5 rounded" />
    </div>
    <div className="flex items-end justify-between gap-2 h-36 px-4">
      {Array.from({ length: 7 }).map((_, idx) => (
        <div
          key={idx}
          style={{ height: `${30 + ((idx * 17) % 60)}%` }}
          className="w-8 bg-slate-200 dark:bg-white/10 rounded-t-md"
        />
      ))}
    </div>
    <div className="flex justify-between px-2">
      {Array.from({ length: 7 }).map((_, idx) => (
        <div key={idx} className="h-2.5 w-6 bg-slate-100 dark:bg-white/5 rounded" />
      ))}
    </div>
  </div>
);

