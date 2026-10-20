/**
 * Single Source of Truth Formatting Utilities for CMK HRMS.
 * Standardizes currency, date, numbers, percentages, and status badges across the platform.
 */

/**
 * Format currency in Indian Rupee standard format (e.g., ₹1,00,000).
 */
export function formatCurrency(
  amount: number | string | null | undefined,
  options?: { showZero?: boolean; prefix?: string }
): string {
  const prefix = options?.prefix ?? '₹';
  if (amount === null || amount === undefined || isNaN(Number(amount))) {
    return options?.showZero === false ? '' : `${prefix}0`;
  }
  const numeric = Math.round(Number(amount));
  return `${prefix}${numeric.toLocaleString('en-IN')}`;
}

/**
 * Format large currency amounts into compact Indian terms (Cr, L, K).
 */
export function formatCurrencyShort(amount: number | string | null | undefined): string {
  if (amount === null || amount === undefined || isNaN(Number(amount))) {
    return '₹0';
  }
  const value = Math.round(Number(amount));
  if (value >= 10000000) {
    return `₹${(value / 10000000).toFixed(2)} Cr`;
  }
  if (value >= 100000) {
    return `₹${(value / 100000).toFixed(2)} L`;
  }
  if (value >= 1000) {
    return `₹${(value / 1000).toFixed(1)} K`;
  }
  return `₹${value.toLocaleString('en-IN')}`;
}

/**
 * Format integer or decimal numbers according to Indian grouping conventions.
 */
export function formatNumber(value: number | string | null | undefined): string {
  if (value === null || value === undefined || isNaN(Number(value))) {
    return '0';
  }
  return Number(value).toLocaleString('en-IN');
}

/**
 * Format percentage consistently with optional decimals (e.g. 95%, 94.2%).
 */
export function formatPercent(
  value: number | string | null | undefined,
  decimals: number = 0
): string {
  if (value === null || value === undefined || isNaN(Number(value))) {
    return '0%';
  }
  const num = Number(value);
  return `${decimals > 0 ? num.toFixed(decimals) : Math.round(num)}%`;
}

export type DateFormatStyle = 'standard' | 'short' | 'long' | 'monthYear' | 'time' | 'iso';

/**
 * Single source of truth for date formatting across the HRMS platform.
 * Standard format: DD MMM YYYY (e.g. 19 Oct 2026)
 */
export function formatDate(
  dateInput: string | Date | number | null | undefined,
  style: DateFormatStyle = 'standard'
): string {
  if (!dateInput) return '—';

  let date: Date;
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    // Prevent timezone offset skew on YYYY-MM-DD strings
    date = new Date(`${dateInput}T00:00:00`);
  } else {
    date = new Date(dateInput);
  }

  if (isNaN(date.getTime())) {
    return typeof dateInput === 'string' ? dateInput : '—';
  }

  switch (style) {
    case 'standard': {
      // e.g. 19 Oct 2026
      const day = String(date.getDate()).padStart(2, '0');
      const month = date.toLocaleDateString('en-GB', { month: 'short' });
      const year = date.getFullYear();
      return `${day} ${month} ${year}`;
    }
    case 'short': {
      // e.g. 19 Oct
      const day = String(date.getDate()).padStart(2, '0');
      const month = date.toLocaleDateString('en-GB', { month: 'short' });
      return `${day} ${month}`;
    }
    case 'long': {
      // e.g. 19 October 2026
      const day = String(date.getDate()).padStart(2, '0');
      const month = date.toLocaleDateString('en-GB', { month: 'long' });
      const year = date.getFullYear();
      return `${day} ${month} ${year}`;
    }
    case 'monthYear': {
      // e.g. Oct 2026
      const month = date.toLocaleDateString('en-GB', { month: 'short' });
      const year = date.getFullYear();
      return `${month} ${year}`;
    }
    case 'time': {
      // e.g. 09:30 AM
      return date.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    }
    case 'iso': {
      // e.g. 2026-10-19
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
    default:
      return date.toLocaleDateString('en-GB');
  }
}

/**
 * Standardizes status labels into clean Title Case format across all entities.
 */
export function formatStatusLabel(status: string | null | undefined): string {
  if (!status) return 'Unknown';
  const clean = status.trim().toLowerCase().replace(/[_-]/g, ' ');

  const labelMap: Record<string, string> = {
    active: 'Active',
    inactive: 'Inactive',
    present: 'Present',
    late: 'Late',
    absent: 'Absent',
    'on leave': 'On Leave',
    'half day': 'Half Day',
    'weekly off': 'Weekly Off',
    holiday: 'Holiday',
    pending: 'Pending',
    'pending manager': 'Pending Manager',
    'pending hr': 'Pending HR',
    approved: 'Approved',
    rejected: 'Rejected',
    cancelled: 'Cancelled',
    paid: 'Paid',
    processed: 'Processed',
    completed: 'Completed',
    'in progress': 'In Progress',
    todo: 'To Do',
  };

  return (
    labelMap[clean] ||
    clean.replace(/\b\w/g, (char) => char.toUpperCase())
  );
}

export type StatusCategory = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

/**
 * Maps any HR status into unified semantic categories and Tailwind styling tokens.
 */
export function getStatusBadgeTheme(status: string | null | undefined): {
  category: StatusCategory;
  badgeClass: string;
  dotClass: string;
} {
  const norm = (status || '').trim().toLowerCase().replace(/[_-]/g, ' ');

  if (
    norm === 'active' ||
    norm === 'present' ||
    norm === 'approved' ||
    norm === 'paid' ||
    norm === 'completed'
  ) {
    return {
      category: 'success',
      badgeClass:
        'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60',
      dotClass: 'bg-emerald-500',
    };
  }

  if (
    norm === 'late' ||
    norm === 'pending' ||
    norm === 'pending manager' ||
    norm === 'pending hr' ||
    norm === 'half day' ||
    norm === 'in progress'
  ) {
    return {
      category: 'warning',
      badgeClass:
        'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60',
      dotClass: 'bg-amber-500',
    };
  }

  if (
    norm === 'inactive' ||
    norm === 'absent' ||
    norm === 'rejected' ||
    norm === 'cancelled'
  ) {
    return {
      category: 'danger',
      badgeClass:
        'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60',
      dotClass: 'bg-rose-500',
    };
  }

  if (norm === 'on leave' || norm === 'holiday') {
    return {
      category: 'info',
      badgeClass:
        'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/60',
      dotClass: 'bg-sky-500',
    };
  }

  return {
    category: 'neutral',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
    dotClass: 'bg-slate-400',
  };
}
