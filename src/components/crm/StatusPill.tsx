import React from 'react';

export type StatusVariant = 'neutral' | 'success' | 'warning' | 'danger' | 'lime';

interface StatusPillProps {
  label: string;
  variant?: StatusVariant;
  className?: string;
}

export const StatusPill: React.FC<StatusPillProps> = ({ label, variant, className = '' }) => {
  // Infer variant from label if not explicitly passed
  let resolvedVariant = variant || 'neutral';
  if (!variant) {
    const l = label.toLowerCase();
    if (l.includes('active') || l.includes('won') || l.includes('present') || l.includes('approved') || l.includes('success')) {
      resolvedVariant = 'success';
    } else if (l.includes('overdue') || l.includes('lost') || l.includes('inactive') || l.includes('absent') || l.includes('rejected')) {
      resolvedVariant = 'danger';
    } else if (l.includes('due') || l.includes('pending') || l.includes('review') || l.includes('leave')) {
      resolvedVariant = 'warning';
    } else {
      resolvedVariant = 'neutral';
    }
  }

  let colorClasses = 'bg-white border-[#E8E8EA] text-[#0A0A0A]';
  if (resolvedVariant === 'success') {
    colorClasses = 'bg-[#DCFCE7] border-[#DCFCE7] text-[#166534]';
  } else if (resolvedVariant === 'danger') {
    colorClasses = 'bg-[#FEE2E2] border-[#FEE2E2] text-[#991B1B]';
  } else if (resolvedVariant === 'warning') {
    colorClasses = 'bg-[#FEF3C7] border-[#FEF3C7] text-[#92400E]';
  } else if (resolvedVariant === 'lime') {
    colorClasses = 'bg-[#ECFCCB] border-[#ECFCCB] text-[#3F6212]';
  }

  return (
    <span
      className={`inline-flex items-center justify-center h-[28px] px-2.5 rounded-[6px] border text-[12px] font-medium uppercase tracking-[0.04em] whitespace-nowrap select-none ${colorClasses} ${className}`}
    >
      {label}
    </span>
  );
};
