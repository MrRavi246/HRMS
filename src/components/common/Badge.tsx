import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'success' | 'warning' | 'pending' | 'error' | 'info' | 'purple' | 'neutral' | 'brand' | 'rose';
  className?: string;
  dot?: boolean;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  className = '',
  dot = false,
}) => {
  const styles = {
    brand: 'bg-indigo-50 text-indigo-700 border-indigo-200/70',
    success: 'bg-emerald-50 text-emerald-700 border-emerald-200/60',
    warning: 'bg-amber-50 text-amber-700 border-amber-200/60',
    pending: 'bg-orange-50 text-orange-700 border-orange-200/60',
    error: 'bg-rose-50 text-rose-700 border-rose-200/60',
    rose: 'bg-rose-50 text-rose-700 border-rose-200/60',
    info: 'bg-sky-50 text-sky-700 border-sky-200/60',
    purple: 'bg-purple-50 text-purple-700 border-purple-200/60',
    neutral: 'bg-slate-50 text-slate-700 border-slate-200/60',
  };

  const dotColors = {
    brand: 'bg-indigo-600',
    success: 'bg-emerald-500',
    warning: 'bg-amber-500',
    pending: 'bg-orange-500',
    error: 'bg-rose-500',
    rose: 'bg-rose-500',
    info: 'bg-sky-500',
    purple: 'bg-purple-500',
    neutral: 'bg-slate-400',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${styles[variant]} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dotColors[variant]}`} />}
      {children}
    </span>
  );
};
