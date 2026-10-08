import React from 'react';

export interface TabItem {
  id: string;
  label: string;
  count?: number | string;
}

interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({ tabs, activeTab, onChange, className = '' }) => {
  return (
    <div className={`flex items-center border-b border-[#E8E8EA] gap-6 overflow-x-auto select-none ${className}`}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={`flex items-center gap-2 pb-3 text-[15px] font-normal transition-colors cursor-pointer relative whitespace-nowrap ${
              isActive
                ? 'text-[#0A0A0A] font-medium'
                : 'text-[#6B7280] hover:text-[#0A0A0A]'
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={`text-[12px] px-2 py-0.5 rounded-full font-medium tabular-nums ${
                  isActive ? 'bg-[#111111] text-white' : 'bg-[#F3F4F6] text-[#6B7280]'
                }`}
              >
                {tab.count}
              </span>
            )}
            {/* 2px active bottom underline */}
            {isActive && (
              <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#111111]" />
            )}
          </button>
        );
      })}
    </div>
  );
};
