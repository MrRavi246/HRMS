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
      className={`bg-white rounded-2xl border border-border p-5 lg:p-6 shadow-soft transition-all duration-200 ${
        hover ? 'hover:shadow-soft-hover hover:border-slate-300/80 cursor-pointer' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
};
