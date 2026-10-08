import React from 'react';
import {
  Search,
  Filter,
  ArrowUpDown,
  Download,
  Plus,
  LayoutGrid,
  List,
} from 'lucide-react';

interface ToolbarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  searchPlaceholder?: string;
  viewMode?: 'list' | 'grid';
  onViewModeChange?: (mode: 'list' | 'grid') => void;
  onFilterClick?: () => void;
  onSortClick?: () => void;
  onExportClick?: () => void;
  onPrimaryAction?: () => void;
  primaryActionLabel?: string;
  childrenRight?: React.ReactNode;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  searchQuery,
  onSearchChange,
  searchPlaceholder = 'Search records...',
  viewMode,
  onViewModeChange,
  onFilterClick,
  onSortClick,
  onExportClick,
  onPrimaryAction,
  primaryActionLabel = 'Add item',
  childrenRight,
}) => {
  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 select-none">
      {/* Left: Search input & filter/sort icon buttons */}
      <div className="flex items-center gap-2 flex-1 max-w-md">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9CA3AF] pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full h-[44px] bg-[#F3F4F6] text-[#0A0A0A] placeholder-[#9CA3AF] pl-10 pr-3.5 rounded-[10px] text-[14px] outline-none focus:ring-2 focus:ring-[#111111]/20 transition-shadow"
          />
        </div>

        {onFilterClick && (
          <button
            onClick={onFilterClick}
            className="h-[44px] w-[44px] flex items-center justify-center bg-[#F3F4F6] hover:bg-[#EAEBED] text-[#0A0A0A] rounded-[10px] transition-colors cursor-pointer shrink-0"
            title="Filter"
          >
            <Filter className="w-4 h-4" />
          </button>
        )}

        {onSortClick && (
          <button
            onClick={onSortClick}
            className="h-[44px] w-[44px] flex items-center justify-center bg-[#F3F4F6] hover:bg-[#EAEBED] text-[#0A0A0A] rounded-[10px] transition-colors cursor-pointer shrink-0"
            title="Sort"
          >
            <ArrowUpDown className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Right: View toggle, Export, Primary Action */}
      <div className="flex items-center gap-2.5 shrink-0 justify-end flex-wrap">
        {onViewModeChange && viewMode && (
          <div className="flex items-center bg-[#F3F4F6] p-1 rounded-[10px] h-[44px]">
            <button
              onClick={() => onViewModeChange('list')}
              className={`p-2 rounded-[8px] transition-colors cursor-pointer ${
                viewMode === 'list' ? 'bg-white shadow-2xs text-[#0A0A0A]' : 'text-[#6B7280]'
              }`}
              title="List view"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              onClick={() => onViewModeChange('grid')}
              className={`p-2 rounded-[8px] transition-colors cursor-pointer ${
                viewMode === 'grid' ? 'bg-white shadow-2xs text-[#0A0A0A]' : 'text-[#6B7280]'
              }`}
              title="Grid view"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        )}

        {onExportClick && (
          <button
            onClick={onExportClick}
            className="h-[44px] px-4 flex items-center gap-2 bg-[#F3F4F6] hover:bg-[#EAEBED] text-[#0A0A0A] text-[14px] font-medium rounded-[10px] transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export</span>
          </button>
        )}

        {childrenRight}

        {onPrimaryAction && (
          <button
            onClick={onPrimaryAction}
            className="h-[44px] px-4 flex items-center gap-2 bg-[#111111] hover:bg-[#262626] text-white text-[14px] font-medium rounded-[10px] transition-colors cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>{primaryActionLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
};
