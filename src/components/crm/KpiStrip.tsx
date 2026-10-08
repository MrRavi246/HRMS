import React from 'react';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

export interface KpiCardItem {
  id: string;
  label: string;
  value: string | number;
  change?: string;
  trend?: 'up' | 'down' | 'neutral';
  isInverse?: boolean; // if true, down is good (green), up is bad (red)
  sparklineData?: number[]; // series of numbers to draw sparkline
  badgeText?: string;
  onClick?: () => void;
}

interface KpiStripProps {
  cards: KpiCardItem[];
}

// Generates smooth SVG path coordinates for the sparkline
function generateSparklinePoints(data: number[], width = 96, height = 36): { linePath: string; areaPath: string } {
  if (!data || data.length === 0) {
    data = [20, 24, 22, 28, 25, 30, 35];
  }
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max === min ? 1 : max - min;
  const padding = 3;
  const effectiveHeight = height - padding * 2;

  const points = data.map((val, idx) => {
    const x = (idx / (data.length - 1)) * width;
    const y = height - padding - ((val - min) / range) * effectiveHeight;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const linePath = `M ${points.join(' L ')}`;
  const areaPath = `M 0,${height} L ${points.join(' L ')} L ${width},${height} Z`;

  return { linePath, areaPath };
}

export const KpiStrip: React.FC<KpiStripProps> = ({ cards }) => {
  return (
    <div className="w-full bg-white border border-[#E8E8EA] rounded-[12px] overflow-hidden select-none">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E8E8EA]">
        {cards.map((card, idx) => {
          const isUp = card.trend === 'up';
          const isDown = card.trend === 'down';

          // Color logic: up is green unless inverse; down is red unless inverse
          let isPositive = false;
          if (card.isInverse) {
            isPositive = isDown;
          } else {
            isPositive = isUp;
          }

          const { linePath, areaPath } = generateSparklinePoints(
            card.sparklineData || [15 + idx * 4, 18, 16 + idx * 2, 24, 22, 29, 32 + idx * 3],
            88,
            32
          );

          return (
            <div
              key={card.id || idx}
              onClick={card.onClick}
              className={`p-5 transition-colors duration-150 flex flex-col justify-between ${
                card.onClick ? 'cursor-pointer hover:bg-[#F3F4F6]' : ''
              }`}
            >
              {/* Top row: Label */}
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[14px] text-[#6B7280] font-normal tracking-tight truncate">
                  {card.label}
                </span>
                {card.badgeText && (
                  <span className="text-[11px] font-medium text-[#6B7280] bg-[#F3F4F6] px-2 py-0.5 rounded-full shrink-0">
                    {card.badgeText}
                  </span>
                )}
              </div>

              {/* Bottom row: Value, Trend Badge, Sparkline */}
              <div className="flex items-end justify-between gap-3 mt-1">
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <span className="text-[32px] sm:text-[36px] font-semibold text-[#0A0A0A] leading-none tabular-nums tracking-tight">
                    {card.value}
                  </span>

                  {card.change && (
                    <span
                      className={`inline-flex items-center gap-0.5 text-[12px] font-medium px-1.5 py-0.5 rounded-md ${
                        isPositive
                          ? 'bg-[#DCFCE7] text-[#166534]'
                          : 'bg-[#FEE2E2] text-[#991B1B]'
                      }`}
                    >
                      {isUp ? (
                        <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.2]" />
                      ) : (
                        <ArrowDownRight className="w-3.5 h-3.5 stroke-[2.2]" />
                      )}
                      <span>{card.change}</span>
                    </span>
                  )}
                </div>

                {/* Sparkline */}
                <div className="w-[88px] h-[32px] shrink-0 pointer-events-none">
                  <svg width="88" height="32" viewBox="0 0 88 32" className="overflow-visible">
                    <defs>
                      <linearGradient id={`grad-${idx}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#111111" stopOpacity="0.12" />
                        <stop offset="100%" stopColor="#111111" stopOpacity="0.01" />
                      </linearGradient>
                    </defs>
                    <path d={areaPath} fill={`url(#grad-${idx})`} />
                    <path
                      d={linePath}
                      fill="none"
                      stroke="#111111"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
