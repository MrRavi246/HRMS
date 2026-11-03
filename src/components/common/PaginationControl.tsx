import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../ui/button';

export interface PaginationControlProps {
  currentPage: number;
  totalPages: number;
  totalRecords: number;
  itemsPerPage: number;
  onPageChange: (page: number) => void;
  onItemsPerPageChange?: (limit: number) => void;
  pageSizeOptions?: number[];
  className?: string;
  itemLabel?: string;
}

export const PaginationControl: React.FC<PaginationControlProps> = ({
  currentPage,
  totalPages,
  totalRecords,
  itemsPerPage,
  onPageChange,
  onItemsPerPageChange,
  pageSizeOptions = [20, 50, 100],
  className = '',
  itemLabel = 'records',
}) => {
  if (totalRecords <= 0) return null;

  const startRecord = Math.min(((currentPage - 1) * itemsPerPage) + 1, totalRecords);
  const endRecord = Math.min(currentPage * itemsPerPage, totalRecords);

  return (
    <div
      className={`px-4 py-3 bg-slate-50 dark:bg-[var(--surface-2)]/60 border-t border-slate-200 dark:border-[var(--color-border)] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs ${className}`}
    >
      <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
        {onItemsPerPageChange && (
          <>
            <span>Rows per page:</span>
            <select
              value={itemsPerPage}
              onChange={(e) => {
                onItemsPerPageChange(Number(e.target.value));
                onPageChange(1);
              }}
              className="h-7 px-2 rounded-lg border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] text-xs text-slate-700 dark:text-slate-300 font-medium cursor-pointer transition-colors focus:ring-1 focus:ring-blue-500"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </>
        )}
        <span>
          Showing <strong className="font-semibold text-slate-700 dark:text-slate-200">{startRecord}</strong> to{' '}
          <strong className="font-semibold text-slate-700 dark:text-slate-200">{endRecord}</strong> of{' '}
          <strong className="font-semibold text-slate-700 dark:text-slate-200">{totalRecords.toLocaleString('en-IN')}</strong> {itemLabel}
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="sm"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(Math.max(currentPage - 1, 1))}
          className="h-8 px-2.5 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label="Previous Page"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Prev</span>
        </Button>

        <span className="px-3 py-1 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
          Page {currentPage} of {Math.max(totalPages, 1)}
        </span>

        <Button
          variant="outline"
          size="sm"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(Math.min(currentPage + 1, totalPages))}
          className="h-8 px-2.5 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label="Next Page"
        >
          <span>Next</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
};

