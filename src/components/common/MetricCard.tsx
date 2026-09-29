import React from 'react';
import { Card } from './Card';
import { LucideIcon } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon | React.ReactNode;
  trend?: {
    value: string;
    isPositive: boolean;
  };
  badge?: string;
  accentColor?: 'brand' | 'purple' | 'amber' | 'blue' | 'rose';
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
    brand: 'bg-emerald-50 text-emerald-700 border-emerald-200/60 shadow-2xs',
    purple: 'bg-purple-50 text-purple-700 border-purple-200/60 shadow-2xs',
    amber: 'bg-amber-50 text-amber-700 border-amber-200/60 shadow-2xs',
    blue: 'bg-blue-50 text-blue-700 border-blue-200/60 shadow-2xs',
    rose: 'bg-rose-50 text-rose-700 border-rose-200/60 shadow-2xs',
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
      className="flex flex-col justify-between relative overflow-hidden bg-white/90 backdrop-blur-xl border border-white/80 shadow-glass-card specular-top tap-spring"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[11px] font-bold text-slate-500 tracking-wider uppercase">{title}</p>
          <h3 className="text-2xl lg:text-3xl font-black text-[#111318] tracking-tight">{value}</h3>
        </div>
        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center border ${iconColors[accentColor]} shrink-0 specular-top`}>
          {renderIcon()}
        </div>
      </div>

      {(trend || subtitle || badge) && (
        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
          {trend ? (
            <div className="flex items-center gap-1.5">
              <span className={`font-bold ${trend.isPositive ? 'text-emerald-600' : 'text-rose-600'}`}>
                {trend.isPositive ? '↑' : '↓'} {trend.value}
              </span>
              <span className="text-slate-400 font-medium">vs last month</span>
            </div>
          ) : (
            <span className="text-slate-500 font-medium text-[11px]">{subtitle}</span>
          )}

          {badge && (
            <span className="bg-slate-100/80 text-slate-700 border border-slate-200/60 px-2 py-0.5 rounded-full font-bold text-[10px]">
              {badge}
            </span>
          )}
        </div>
      )}
    </Card>
  );
};
