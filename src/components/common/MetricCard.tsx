import React from 'react';
import { Card } from './Card';
import { LucideIcon } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number | React.ReactNode;
  subtitle?: string;
  icon: LucideIcon | React.ReactNode;
  trend?: {
    value: string;
    isPositive: boolean;
  };
  badge?: string;
  accentColor?: 'brand' | 'purple' | 'amber' | 'blue' | 'rose' | 'emerald';
  onClick?: () => void;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  trend,
  badge,
  accentColor = 'brand',
  onClick,
}) => {
  const iconColors = {
    brand: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-800/60 shadow-2xs',
    emerald: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-800/60 shadow-2xs',
    purple: 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-400 border-purple-200/60 dark:border-purple-800/60 shadow-2xs',
    amber: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200/60 dark:border-amber-800/60 shadow-2xs',
    blue: 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border-blue-200/60 dark:border-blue-800/60 shadow-2xs',
    rose: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-200/60 dark:border-rose-800/60 shadow-2xs',
  };

  const renderIcon = () => {
    if (!icon) return null;
    if (React.isValidElement(icon)) {
      return icon;
    }
    const IconComponent = icon as LucideIcon;
    return <IconComponent className="w-5 h-5 stroke-[2.2]" />;
  };

  return (
    <Card
      hover={!!onClick}
      onClick={onClick}
      className="flex flex-col justify-between relative overflow-hidden bg-white/90 dark:bg-[var(--surface-1)]/90 backdrop-blur-xl border border-slate-200/80 dark:border-[var(--color-border)] shadow-glass-card specular-top tap-spring"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="text-[11px] font-bold text-slate-500 dark:text-[var(--color-text-muted)] tracking-wider uppercase truncate">{title}</p>
          <div className="text-2xl lg:text-3xl font-black text-[#111318] dark:text-[var(--color-text-primary)] tracking-tight tabular-nums flex items-baseline gap-1.5 flex-wrap">{value}</div>
        </div>
        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center border ${iconColors[accentColor]} shrink-0 specular-top`}>
          {renderIcon()}
        </div>
      </div>

      {(trend || subtitle || badge) && (
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[var(--color-border)] flex items-center justify-between text-xs">
          {trend ? (
            <div className="flex items-center gap-1.5">
              <span className={`font-bold tabular-nums ${trend.isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {trend.isPositive ? '↑' : '↓'} {trend.value}
              </span>
              <span className="text-slate-400 dark:text-[var(--color-text-muted)] font-medium">vs last month</span>
            </div>
          ) : (
            <span className="text-slate-500 dark:text-[var(--color-text-secondary)] font-medium text-[11px]">{subtitle}</span>
          )}

          {badge && (
            <span className="bg-slate-100/80 dark:bg-[var(--surface-2)] text-slate-700 dark:text-[var(--color-text-secondary)] border border-slate-200/60 dark:border-[var(--color-border)] px-2 py-0.5 rounded-full font-bold text-[10px]">
              {badge}
            </span>
          )}
        </div>
      )}
    </Card>
  );
};
