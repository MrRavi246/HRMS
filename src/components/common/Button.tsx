import React from 'react';
import { ButtonLoader } from './Loader';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'dark' | 'lime' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode | React.ComponentType<{ className?: string }>;
  isLoading?: boolean;
  loadingText?: string;
  children: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  icon,
  isLoading = false,
  loadingText,
  children,
  className = '',
  disabled,
  ...props
}) => {
  const baseStyles =
    'inline-flex items-center justify-center font-bold transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98] select-none';

  const sizeStyles = {
    sm: 'text-xs px-3.5 py-1.5 rounded-full gap-1.5',
    md: 'text-xs px-4 py-2 rounded-full gap-2',
    lg: 'text-sm px-5 py-2.5 rounded-full gap-2.5',
  };

  const variantStyles = {
    primary: 'bg-[#111214] hover:bg-slate-800 text-white shadow-xs',
    secondary: 'bg-slate-100 hover:bg-slate-200 text-[#111318] border border-slate-200/80',
    dark: 'bg-[#111214] hover:bg-slate-800 text-white shadow-xs',
    lime: 'bg-[var(--accent)] hover:opacity-90 text-[var(--accent-fg)] font-black shadow-xs',
    outline: 'bg-white hover:bg-slate-50 text-[#111318] border border-slate-200 hover:border-slate-300 shadow-2xs',
    ghost: 'bg-transparent hover:bg-slate-100 text-slate-600 hover:text-[#111318]',
    danger: 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/80',
  };

  const renderIcon = () => {
    if (isLoading) return null;
    if (!icon) return null;
    if (React.isValidElement(icon)) {
      return icon;
    }
    if (typeof icon === 'function' || (typeof icon === 'object' && icon !== null && '$$typeof' in icon)) {
      const IconComponent = icon as React.ComponentType<{ className?: string }>;
      return <IconComponent className="w-3.5 h-3.5" />;
    }
    return icon as React.ReactNode;
  };

  return (
    <button
      disabled={disabled || isLoading}
      className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
      {...props}
    >
      {isLoading ? (
        <span className="shrink-0">
          <ButtonLoader />
        </span>
      ) : (
        icon && <span className="shrink-0">{renderIcon()}</span>
      )}
      <span>{isLoading && loadingText ? loadingText : children}</span>
    </button>
  );
};
