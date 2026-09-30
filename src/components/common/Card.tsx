import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
  onClick?: () => void;
}

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  hover = false,
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      className={`bg-white dark:bg-[var(--surface-1)] rounded-2xl border border-border dark:border-[var(--color-border)] p-5 lg:p-6 shadow-soft text-primaryText dark:text-[var(--color-text-primary)] transition-all duration-200 ${
        hover ? 'hover:shadow-soft-hover hover:border-slate-300/80 dark:hover:border-[var(--surface-4)] cursor-pointer' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
};
