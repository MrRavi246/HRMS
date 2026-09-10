import React from 'react';
import { Card } from './Card';
import { LucideIcon } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  trend?: {
    value: string;
    isPositive: boolean;
  };
  badge?: string;
  accentColor?: 'brand' | 'purple' | 'amber' | 'blue';
  onClick?: () => void;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  badge,
  accentColor = 'brand',
  onClick,
}) => {
  const iconColors = {
    brand: 'bg-brand-50 text-brand-600 border-brand-200/50',
    purple: 'bg-accent-100 text-accent-700 border-accent-200/50',
    amber: 'bg-amber-50 text-amber-600 border-amber-200/50',
    blue: 'bg-sky-50 text-sky-600 border-sky-200/50',
  };

  return (
    <Card hover={!!onClick} onClick={onClick} className="flex flex-col justify-between relative overflow-hidden">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-secondaryText tracking-wide uppercase">{title}</p>
          <h3 className="text-2xl lg:text-3xl font-semibold text-primaryText tracking-tight">{value}</h3>
        </div>
        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center border ${iconColors[accentColor]} shrink-0`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>

      {(trend || subtitle || badge) && (
        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
          {trend ? (
            <div className="flex items-center gap-1.5">
              <span className={`font-semibold ${trend.isPositive ? 'text-brand-600' : 'text-rose-600'}`}>
                {trend.isPositive ? '↑' : '↓'} {trend.value}
              </span>
              <span className="text-secondaryText">vs last month</span>
            </div>
          ) : (
            <span className="text-secondaryText">{subtitle}</span>
          )}

          {badge && (
            <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md font-medium text-[11px]">
              {badge}
            </span>
          )}
        </div>
      )}
    </Card>
  );
};
