import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Users,
  Calendar,
  CalendarDays,
  CreditCard,
  Receipt,
  Laptop,
  Search,
  Download,
  Filter,
  RefreshCw,
  Printer,
  ArrowLeft,
  ChevronRight,
  FileSpreadsheet,
  BarChart3,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Building2,
  Clock,
  Layers,
  Sparkles,
  Share2,
  Coins,
  FileText,
  PieChart,
  UserCheck,
  UserMinus,
  UserPlus,
  UserX,
  Briefcase,
  MapPin,
  ClockAlert,
  CheckCheck,
  Scale,
  HandCoins,
  Wallet,
  Tags,
  Hourglass,
  Banknote,
  ArchiveRestore,
  History,
  ChevronDown,
  ChevronLeft,
  ChevronsLeft,
  ChevronsRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Copy,
  Check,
  TableProperties,
  Grid,
  List,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { Card } from '../common/Card';
import { SectionLoader, InlineLoader } from '../common/Loader';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Avatar } from '../common/Avatar';
import { MetricCard } from '../common/MetricCard';
import { reportsService } from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';
import { formatDate, formatCurrency, formatCurrencyShort, formatPercent, formatStatusLabel } from '../../utils/formatters';
import { getISTDateString } from '../../utils/istDate';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Users,
  UserCheck,
  UserMinus,
  UserPlus,
  UserX,
  Building2,
  MapPin,
  Briefcase,
  Calendar,
  CalendarDays,
  UserCheck2: UserCheck,
  Building: Building2,
  ClockAlert,
  Timer: Clock,
  CheckCheck,
  FileText,
  Scale,
  PieChart,
  User: Users,
  CreditCard,
  Receipt,
  Coins,
  Scissors: CreditCard,
  HandCoins,
  Wallet,
  Clock,
  FileSpreadsheet,
  FileCheck: FileText,
  Tags,
  Hourglass,
  CheckCircle2,
  XCircle: AlertCircle,
  Banknote,
  Laptop,
  Share2,
  ArchiveRestore,
  History,
};

const CATEGORY_META: Record<string, { label: string; color: 'blue' | 'purple' | 'emerald' | 'amber' | 'rose' | 'brand'; icon: any }> = {
  employee: { label: 'Employee Reports', color: 'blue', icon: Users },
  attendance: { label: 'Attendance Reports', color: 'purple', icon: Clock },
  leave: { label: 'Leave Reports', color: 'emerald', icon: Calendar },
  payroll: { label: 'Payroll Reports', color: 'amber', icon: CreditCard },
  expense: { label: 'Expense Reports', color: 'rose', icon: Receipt },
  asset: { label: 'Asset Reports', color: 'brand', icon: Laptop },
};

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const DEPARTMENTS = [
  'PRODUCTION',
  'SALES_MARKETING',
  'MANAGEMENT',
  'ACCOUNT',
  'PURCHASE',
  'HR _ADMIN',
  'QC_QA',
  'DISPATCH',
];

const BRANCHES = [
  'Head Office',
  'Factory Unit 1',
  'Indore Branch',
];

interface MultiSelectOption {
  value: string;
  label: string;
}

interface MultiSelectFilterProps {
  label: string;
  allLabel: string;
  options: MultiSelectOption[];
  selected: string[];
  onChange: (next: string[]) => void;
}

const MultiSelectFilter: React.FC<MultiSelectFilterProps> = ({
  label,
  allLabel,
  options,
  selected,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q));
  }, [options, query]);

  const toggleValue = (val: string) => {
    if (selected.includes(val)) {
      onChange(selected.filter((v) => v !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  const summaryText =
    selected.length === 0
      ? allLabel
      : selected.length === 1
      ? options.find((o) => o.value === selected[0])?.label || selected[0]
      : `${selected.length} selected`;

  return (
    <div ref={containerRef} className="relative">
      <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
        {label}
      </label>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full h-[38px] px-3 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-xs text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2 cursor-pointer hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
        title={selected.length > 0 ? selected.join(', ') : allLabel}
      >
        <span className="truncate text-left">{summaryText}</span>
        <span className="flex items-center gap-1.5 shrink-0">
          {selected.length > 1 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
              {selected.length}
            </span>
          )}
          <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 z-40 rounded-xl border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] shadow-xl p-2 space-y-1.5 min-w-[210px]">
          <div className="flex items-center justify-between px-1 pb-1 border-b border-slate-100 dark:border-[var(--color-border)] text-[10px] font-semibold">
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              {allLabel}
            </button>
            {selected.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                Clear ({selected.length})
              </button>
            )}
          </div>

          {options.length > 6 && (
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${label.toLowerCase()}...`}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-xs text-slate-900 dark:text-white focus:outline-none"
            />
          )}

          <div className="max-h-52 overflow-y-auto space-y-0.5 pr-0.5">
            {filteredOptions.length === 0 ? (
              <p className="text-[11px] text-slate-400 py-3 text-center">No matches</p>
            ) : (
              filteredOptions.map((opt) => {
                const checked = selected.includes(opt.value);
                return (
                  <label
                    key={opt.value}
                    className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 font-semibold'
                        : 'hover:bg-slate-100 dark:hover:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleValue(opt.value)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    <span className="truncate">{opt.label}</span>
                  </label>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const ReportsView: React.FC = () => {
  const { showToast } = useHRMS();
  const [searchParams, setSearchParams] = useSearchParams();

  const [catalog, setCatalog] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [layoutMode, setLayoutMode] = useState<'card' | 'table'>('card');
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(true);
  const [departmentOptions, setDepartmentOptions] = useState<string[]>(DEPARTMENTS);
  const [branchOptions, setBranchOptions] = useState<string[]>(BRANCHES);
  const [designationOptions, setDesignationOptions] = useState<string[]>([]);

  // Active Report Viewer State
  const [activeReportKey, setActiveReportKey] = useState<string | null>(null);
  const [activeReportData, setActiveReportData] = useState<any | null>(null);
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [tableSearch, setTableSearch] = useState<string>('');

  // Table Grid Enhancements State
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);
  const [density, setDensity] = useState<'comfortable' | 'compact'>('comfortable');
  const [copiedCell, setCopiedCell] = useState<string | null>(null);

  // Dynamic default filter state anchored to active calendar period in IST
  const getDefaultReportFilters = () => {
    const today = getISTDateString();
    const [yStr, mStr] = today.split('-');
    const istYear = parseInt(yStr, 10) || new Date().getFullYear();
    const istMonthIdx = (parseInt(mStr, 10) || (new Date().getMonth() + 1)) - 1;
    const month = MONTHS[istMonthIdx] || MONTHS[new Date().getMonth()];
    return {
      month,
      year: istYear,
      startDate: today,
      endDate: today,
      department: [] as string[],
      branch: [] as string[],
      designation: [] as string[],
      status: [] as string[],
      attendance: [] as string[],
      groupBy: 'employee' as 'employee' | 'designation',
    };
  };

  const yearOptions = useMemo(() => {
    const currentYear = parseInt(getISTDateString().split('-')[0], 10) || new Date().getFullYear();
    return [currentYear + 1, currentYear, currentYear - 1, currentYear - 2];
  }, []);

  // Filters state
  const [filters, setFilters] = useState(getDefaultReportFilters());

  // Load catalog on mount
  useEffect(() => {
    loadCatalog();
  }, []);

  const loadCatalog = async () => {
    try {
      setIsLoadingCatalog(true);
      const res = await reportsService.getCatalog();
      if (res.success && res.data) {
        const reportsList = res.data.reports || [];
        setCatalog(reportsList);
        setCategories(res.data.categories || []);
        const catalogData = res.data as any;
        if (Array.isArray(catalogData.departments) && catalogData.departments.length > 0) {
          setDepartmentOptions(catalogData.departments);
        }
        if (Array.isArray(catalogData.branches) && catalogData.branches.length > 0) {
          setBranchOptions(catalogData.branches);
        }
        if (Array.isArray(catalogData.designations) && catalogData.designations.length > 0) {
          setDesignationOptions(catalogData.designations);
        }

        const urlKey = searchParams.get('key') || searchParams.get('report');
        if (urlKey && reportsList.some((r: any) => r.key === urlKey)) {
          setActiveReportKey(urlKey);
          loadReportData(urlKey, filters);
        }
      }
    } catch (err: any) {
      showToast('Failed to load reports catalog: ' + (err.message || 'Error'));
    } finally {
      setIsLoadingCatalog(false);
    }
  };

  const loadReportData = async (reportKey: string, customFilters = filters) => {
    try {
      setIsLoadingReport(true);
      setReportError(null);
      const res = await reportsService.getReportData(reportKey, customFilters);
      if (res.success && res.data) {
        setActiveReportData(res.data);
      } else {
        throw new Error(res.message || 'Failed to generate report');
      }
    } catch (err: any) {
      const errMsg = err.response?.data?.message || err.message || 'Failed to run report';
      setReportError(errMsg);
      showToast('Failed to run report: ' + errMsg);
    } finally {
      setIsLoadingReport(false);
    }
  };

  const handleOpenReport = (reportKey: string) => {
    setActiveReportKey(reportKey);
    setSearchParams({ key: reportKey });
    setReportError(null);
    loadReportData(reportKey);
  };

  const handleBackToCatalog = () => {
    setActiveReportKey(null);
    setSearchParams({});
    setActiveReportData(null);
    setReportError(null);
    setTableSearch('');
    setSortConfig(null);
    setCurrentPage(1);
  };

  const handleExport = async (format: 'xlsx' | 'csv' = 'xlsx', reportKey = activeReportKey) => {
    if (!reportKey) return;
    try {
      setIsExporting(true);
      const blob = await reportsService.exportReport(reportKey, filters, format);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${reportKey}_${new Date().toISOString().split('T')[0]}.${format}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast(`Exported ${format.toUpperCase()} successfully.`);
    } catch (err: any) {
      showToast('Export failed: ' + (err.message || 'Error'));
    } finally {
      setIsExporting(false);
    }
  };

  const handleResetFilters = () => {
    const defaultFilters = getDefaultReportFilters();
    setFilters(defaultFilters);
    if (activeReportKey) {
      loadReportData(activeReportKey, defaultFilters);
    }
  };

  const getMetricMeta = (key: string, index: number) => {
    const k = key.toLowerCase();
    if (k.includes('inactive') || k.includes('resign') || k.includes('term') || k.includes('absent') || k.includes('reject') || k.includes('loss')) {
      return { icon: UserX, accentColor: 'rose' as const };
    }
    if (k.includes('active') || k.includes('present') || k.includes('approv') || k.includes('settle') || k.includes('success')) {
      return { icon: UserCheck, accentColor: 'emerald' as const };
    }
    if (k.includes('leave') || k.includes('holiday') || k.includes('pending') || k.includes('late') || k.includes('due')) {
      return { icon: CalendarDays, accentColor: 'amber' as const };
    }
    if (k.includes('salary') || k.includes('pay') || k.includes('amount') || k.includes('gross') || k.includes('spend') || k.includes('reimburse') || k.includes('cost') || k.includes('ctc') || k.includes('disburs')) {
      return { icon: Banknote, accentColor: 'brand' as const };
    }
    if (k.includes('deduct') || k.includes('tax') || k.includes('pf') || k.includes('esic') || k.includes('claim') || k.includes('loan')) {
      return { icon: Receipt, accentColor: 'purple' as const };
    }
    if (k.includes('asset') || k.includes('laptop') || k.includes('device') || k.includes('hardware')) {
      return { icon: Laptop, accentColor: 'blue' as const };
    }
    const defaultColors: ('brand' | 'purple' | 'amber' | 'blue' | 'rose' | 'emerald')[] = [
      'blue', 'purple', 'emerald', 'amber', 'rose', 'brand'
    ];
    return { icon: BarChart3, accentColor: defaultColors[index % defaultColors.length] };
  };

  const formatMetricValue = (key: string, val: any) => {
    const k = key.toLowerCase();
    const isCurrency = typeof val === 'number' && (
      k.includes('amount') || k.includes('spend') || k.includes('payroll') ||
      k.includes('salary') || k.includes('payout') || k.includes('reimburse') ||
      k.includes('net') || k.includes('gross') || k.includes('ctc') || k.includes('cost')
    );
    if (isCurrency) {
      return `₹${Number(val).toLocaleString('en-IN')}`;
    }
    if (typeof val === 'number') {
      return Number(val).toLocaleString('en-IN');
    }
    return String(val ?? '0');
  };

  // Filter catalog by selected category & search query
  const filteredReports = useMemo(() => {
    return catalog.filter((r) => {
      const matchesCat = selectedCategory === 'all' || r.category === selectedCategory;
      const matchesSearch =
        !searchTerm.trim() ||
        r.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.key.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [catalog, selectedCategory, searchTerm]);

  // Filter table rows by search within active report
  const filteredTableRows = useMemo(() => {
    if (!activeReportData?.data) return [];
    if (!tableSearch.trim()) return activeReportData.data;

    const query = tableSearch.toLowerCase();
    return activeReportData.data.filter((row: any) =>
      Object.values(row).some((val) => String(val).toLowerCase().includes(query))
    );
  }, [activeReportData, tableSearch]);

  // Sorted table rows by active column
  const sortedTableRows = useMemo(() => {
    if (!sortConfig) return filteredTableRows;
    return [...filteredTableRows].sort((a, b) => {
      const aVal = a[sortConfig.key];
      const bVal = b[sortConfig.key];
      if (aVal === bVal) return 0;
      if (aVal === null || aVal === undefined) return 1;
      if (bVal === null || bVal === undefined) return -1;

      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sortConfig.direction === 'asc' ? aVal - bVal : bVal - aVal;
      }

      const aNum = Number(String(aVal).replace(/[^0-9.-]+/g, ''));
      const bNum = Number(String(bVal).replace(/[^0-9.-]+/g, ''));
      if (!isNaN(aNum) && !isNaN(bNum) && String(aVal).match(/\d/) && String(bVal).match(/\d/)) {
        return sortConfig.direction === 'asc' ? aNum - bNum : bNum - aNum;
      }

      const aStr = String(aVal).toLowerCase();
      const bStr = String(bVal).toLowerCase();
      return sortConfig.direction === 'asc' ? aStr.localeCompare(bStr) : bStr.localeCompare(aStr);
    });
  }, [filteredTableRows, sortConfig]);

  // Paginated table rows
  const paginatedRows = useMemo(() => {
    if (pageSize === -1) return sortedTableRows;
    const start = (currentPage - 1) * pageSize;
    return sortedTableRows.slice(start, start + pageSize);
  }, [sortedTableRows, currentPage, pageSize]);

  const totalPages = useMemo(() => {
    if (pageSize === -1 || pageSize === 0) return 1;
    return Math.ceil(sortedTableRows.length / pageSize) || 1;
  }, [sortedTableRows.length, pageSize]);

  // Reset page index on search/filter/report change
  useEffect(() => {
    setCurrentPage(1);
  }, [tableSearch, sortConfig, pageSize, activeReportKey]);

  // Handle column header click for sorting
  const handleSort = (key: string) => {
    setSortConfig((prev) => {
      if (!prev || prev.key !== key) {
        return { key, direction: 'asc' };
      }
      if (prev.direction === 'asc') {
        return { key, direction: 'desc' };
      }
      return null;
    });
  };

  // 1-Click Copy Cell content
  const handleCopyCell = (text: string, cellId: string) => {
    if (!text || text === '—') return;
    navigator.clipboard.writeText(text);
    setCopiedCell(cellId);
    showToast(`Copied "${text}" to clipboard`);
    setTimeout(() => setCopiedCell(null), 2000);
  };

  // Computed column totals for currency & numeric columns
  const columnTotals = useMemo(() => {
    const cols = activeReportData?.definition?.columns;
    if (!cols || !filteredTableRows.length) return null;
    const totals: Record<string, number> = {};
    let hasAnyTotal = false;

    for (const col of cols) {
      if (col.type === 'currency' || col.type === 'number') {
        const sum = filteredTableRows.reduce((acc: number, row: any) => {
          const val = Number(row[col.key]);
          return acc + (isNaN(val) ? 0 : val);
        }, 0);
        totals[col.key] = sum;
        hasAnyTotal = true;
      }
    }
    return hasAnyTotal ? totals : null;
  }, [activeReportData, filteredTableRows]);

  const activeDef = activeReportData?.definition;

  // High-level catalog metric statistics
  const workforceCount = useMemo(() => {
    return catalog.filter((r) => ['employee', 'attendance', 'leave'].includes(r.category)).length;
  }, [catalog]);

  const payrollCount = useMemo(() => {
    return catalog.filter((r) => ['payroll', 'expense'].includes(r.category)).length;
  }, [catalog]);

  const assetsCount = useMemo(() => {
    return catalog.filter((r) => r.category === 'asset').length;
  }, [catalog]);

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* 1. TOP LEVEL MODE & CATEGORY SWITCHER BAR (Inspired by TasksView sprint bar) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[var(--surface-1)] p-2 rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs">
        {activeReportKey && activeDef ? (
          /* Active Report Mode Nav */
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-none w-full sm:w-auto">
            <button
              type="button"
              onClick={handleBackToCatalog}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs flex items-center gap-2 cursor-pointer hover:opacity-95 transition-opacity shrink-0 tap-spring"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Reports Catalog</span>
            </button>
            <div className="h-4 w-px bg-slate-200 dark:bg-white/10 shrink-0" />
            <div className="flex items-center gap-2 truncate">
              <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {activeDef.title}
              </span>
              <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60 shrink-0 font-mono">
                {activeDef.category}
              </span>
            </div>
          </div>
        ) : (
          /* Catalog Category Switcher Pills */
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer shrink-0 tap-spring ${
                selectedCategory === 'all'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[var(--surface-2)]'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>All Reports</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-200/70 dark:bg-[var(--surface-2)] font-mono font-bold tabular-nums">
                {catalog.length}
              </span>
            </button>

            {categories.map((cat) => {
              const meta = CATEGORY_META[cat.id] || { label: cat.label, color: 'blue', icon: BarChart3 };
              const Icon = meta.icon;
              const isSelected = selectedCategory === cat.id;

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer shrink-0 tap-spring ${
                    isSelected
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[var(--surface-2)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{meta.label.replace(' Reports', '')}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold tabular-nums ${
                    isSelected ? 'bg-white/20 text-white dark:text-slate-900 dark:bg-slate-200' : 'bg-slate-200/70 dark:bg-[var(--surface-2)]'
                  }`}>
                    {cat.count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Right side controls */}
        {activeReportKey ? (
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            <Button
              size="sm"
              variant="primary"
              onClick={() => handleExport('xlsx')}
              disabled={isExporting}
              icon={<Download className="w-3.5 h-3.5" />}
              className="text-xs rounded-xl"
            >
              Export Excel
            </Button>
            <button
              type="button"
              onClick={() => handleExport('csv')}
              disabled={isExporting}
              title="Download CSV"
              className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-[var(--surface-2)] hover:bg-slate-200 dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-200 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-200/60 dark:border-[var(--color-border)] tap-spring"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              title="Print Report"
              className="p-2 rounded-xl bg-slate-100 dark:bg-[var(--surface-2)] hover:bg-slate-200 dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-200 text-xs transition-colors cursor-pointer border border-slate-200/60 dark:border-[var(--color-border)] tap-spring"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search report titles or keywords..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-7 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 text-xs transition-colors"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white text-xs cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>
            {/* View Mode Toggle: Card vs Table */}
            <div className="flex items-center p-1 bg-slate-100 dark:bg-[var(--surface-2)] rounded-xl border border-slate-200/60 dark:border-[var(--color-border)] shrink-0">
              <button
                type="button"
                onClick={() => setLayoutMode('card')}
                title="Card View"
                className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                  layoutMode === 'card'
                    ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Grid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('table')}
                title="Table Register View"
                className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                  layoutMode === 'table'
                    ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* VIEW A: REPORT VIEWER (WHEN A REPORT IS OPENED) */}
      {activeReportKey && activeDef ? (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Dynamic Filter Controls Card (TasksView Style) */}
          <Card>
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-[var(--color-border)] pb-3">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-slate-500" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                    Parameters & Filters
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    Reset Defaults
                  </button>
                  <button
                    type="button"
                    onClick={() => loadReportData(activeReportKey)}
                    disabled={isLoadingReport}
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 cursor-pointer disabled:opacity-50 hover:text-indigo-600 transition-colors"
                  >
                    {isLoadingReport ? <InlineLoader size="xs" /> : <RefreshCw className="w-3.5 h-3.5" />}
                    <span>Refresh</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3 pt-1 text-xs items-end">
                {/* Month/Year Filter */}
                {activeDef.filters.includes('monthYear') && (
                  <>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                        Cycle Month
                      </label>
                      <div className="relative">
                        <select
                          value={filters.month}
                          onChange={(e) => setFilters({ ...filters, month: e.target.value })}
                          className="w-full h-[38px] px-3 py-2 pr-8 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-xs text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer appearance-none"
                        >
                          {MONTHS.map((m) => (
                            <option key={m} value={m}>{m}</option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                        Year
                      </label>
                      <div className="relative">
                        <select
                          value={filters.year}
                          onChange={(e) => setFilters({ ...filters, year: parseInt(e.target.value, 10) })}
                          className="w-full h-[38px] px-3 py-2 pr-8 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-xs text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer appearance-none"
                        >
                          {yearOptions.map((y) => (
                            <option key={y} value={y}>{y}</option>
                          ))}
                        </select>
                        <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  </>
                )}

                {/* Date Range Filters */}
                {activeDef.filters.includes('dateRange') && (
                  <>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                        From Date
                      </label>
                      <input
                        type="date"
                        value={filters.startDate}
                        onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                        className="w-full h-[38px] px-3 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-xs text-slate-700 dark:text-slate-200 focus:outline-none transition-colors cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                        To Date
                      </label>
                      <input
                        type="date"
                        value={filters.endDate}
                        onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                        className="w-full h-[38px] px-3 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-xs text-slate-700 dark:text-slate-200 focus:outline-none transition-colors cursor-pointer"
                      />
                    </div>
                  </>
                )}

                {/* Department Filter (Multi-select across all reports) */}
                {activeDef.filters.includes('department') && (
                  <MultiSelectFilter
                    label="Department"
                    allLabel="All Departments"
                    options={departmentOptions.map((d) => ({ value: d, label: d }))}
                    selected={filters.department}
                    onChange={(department) => setFilters({ ...filters, department })}
                  />
                )}

                {/* Designation Filter (Multi-select) */}
                {activeDef.filters.includes('designation') && (
                  <MultiSelectFilter
                    label="Designation"
                    allLabel="All Designations"
                    options={designationOptions.map((d) => ({ value: d, label: d }))}
                    selected={filters.designation}
                    onChange={(designation) => setFilters({ ...filters, designation })}
                  />
                )}

                {/* Branch Filter (Multi-select) */}
                {activeDef.filters.includes('branch') && (
                  <MultiSelectFilter
                    label="Branch"
                    allLabel="All Branches"
                    options={branchOptions.map((b) => ({ value: b, label: b }))}
                    selected={filters.branch}
                    onChange={(branch) => setFilters({ ...filters, branch })}
                  />
                )}

                {/* Status Filter (Multi-select) */}
                {activeDef.filters.includes('status') && (
                  <MultiSelectFilter
                    label="Status"
                    allLabel="All Statuses"
                    options={[
                      { value: 'active', label: 'Active' },
                      { value: 'inactive', label: 'Inactive' },
                      { value: 'probation', label: 'Probation' },
                      { value: 'notice_period', label: 'Notice Period' },
                      { value: 'resigned', label: 'Resigned' },
                      { value: 'terminated', label: 'Terminated' },
                      { value: 'on_leave', label: 'On Leave' },
                    ]}
                    selected={filters.status}
                    onChange={(status) => setFilters({ ...filters, status })}
                  />
                )}

                {/* Attendance Filter (Multi-select) */}
                {(activeDef.filters.includes('attendance') || activeDef.key === 'daily-attendance' || activeDef.category === 'attendance') && (
                  <MultiSelectFilter
                    label="Attendance"
                    allLabel="All Attendance"
                    options={[
                      { value: 'present', label: 'Present' },
                      { value: 'absent', label: 'Absent' },
                      { value: 'half_day', label: 'Half Day' },
                      { value: 'late', label: 'Late Coming' },
                    ]}
                    selected={filters.attendance}
                    onChange={(attendance) => setFilters({ ...filters, attendance })}
                  />
                )}

                {/* Monthly Payroll Report: Fetch Mode (Employee-wise vs Designation-wise) */}
                {activeReportKey === 'monthly-payroll' && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                      Report Mode
                    </label>
                    <div className="flex items-center h-[38px] p-1 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)]">
                      <button
                        type="button"
                        onClick={() => {
                          const next = { ...filters, groupBy: 'employee' as const };
                          setFilters(next);
                          loadReportData(activeReportKey, next);
                        }}
                        className={`flex-1 h-full rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                          filters.groupBy !== 'designation'
                            ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                            : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                        }`}
                      >
                        Employee-wise
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = { ...filters, groupBy: 'designation' as const };
                          setFilters(next);
                          loadReportData(activeReportKey, next);
                        }}
                        className={`flex-1 h-full rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                          filters.groupBy === 'designation'
                            ? 'bg-indigo-600 text-white shadow-2xs'
                            : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                        }`}
                      >
                        Designation-wise
                      </button>
                    </div>
                  </div>
                )}

                {/* Apply Button */}
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => loadReportData(activeReportKey)}
                    disabled={isLoadingReport}
                    className="w-full h-[38px] px-5 rounded-full bg-slate-900 hover:bg-black dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    <Filter className="w-3.5 h-3.5" />
                    <span>Apply Filters</span>
                  </button>
                </div>
              </div>
            </div>
          </Card>

          {/* Dynamic KPI MetricCards (TasksView Style) */}
          {activeReportData?.summary && Object.keys(activeReportData.summary).length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Object.entries(activeReportData.summary).map(([key, val]: [string, any], i) => {
                const meta = getMetricMeta(key, i);
                const formattedTitle = key.replace(/([A-Z])/g, ' $1').trim();
                return (
                  <MetricCard
                    key={key}
                    title={formattedTitle}
                    value={formatMetricValue(key, val)}
                    icon={meta.icon}
                    accentColor={meta.accentColor}
                  />
                );
              })}
            </div>
          )}

          {/* Report Dataset Table Card */}
          <Card className="overflow-hidden border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs rounded-2xl">
            {/* Table Toolbar */}
            <div className="p-4 border-b border-slate-200/80 dark:border-[var(--color-border)] flex flex-col md:flex-row md:items-center justify-between gap-3 bg-gradient-to-r from-slate-50/80 via-white to-slate-50/80 dark:from-[var(--surface-2)]/80 dark:via-[var(--surface-1)] dark:to-[var(--surface-2)]/80">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold border border-indigo-100/60 dark:border-indigo-900/50">
                  <TableProperties className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {activeDef.title} Data Grid
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60 font-mono">
                      {filteredTableRows.length} {filteredTableRows.length === 1 ? 'Record' : 'Records'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Click column headers to sort • Interactive enterprise ledger
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                {/* Instant Dataset Search */}
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Filter records in grid..."
                    value={tableSearch}
                    onChange={(e) => setTableSearch(e.target.value)}
                    className="w-full pl-8.5 pr-8 py-1.5 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-colors"
                  />
                  {tableSearch && (
                    <button
                      type="button"
                      onClick={() => setTableSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Density Toggle (Normal vs Compact) */}
                <div className="flex items-center p-0.5 bg-slate-100 dark:bg-[var(--surface-2)] rounded-xl border border-slate-200/60 dark:border-[var(--color-border)]">
                  <button
                    type="button"
                    onClick={() => setDensity('comfortable')}
                    title="Comfortable Density"
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                      density === 'comfortable'
                        ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Normal
                  </button>
                  <button
                    type="button"
                    onClick={() => setDensity('compact')}
                    title="Compact Dense View"
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                      density === 'compact'
                        ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Compact
                  </button>
                </div>

                {/* Export Action */}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleExport('xlsx')}
                  disabled={isExporting}
                  icon={<Download className="w-3.5 h-3.5 text-emerald-600" />}
                  className="text-xs h-8 rounded-xl font-semibold px-3"
                  title="Export to Excel"
                >
                  Excel
                </Button>
              </div>
            </div>

            {/* Scrollable Table Container */}
            <div className="overflow-x-auto max-h-[620px] overflow-y-auto scrollbar-thin">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50/95 dark:bg-[var(--surface-2)]/95 backdrop-blur-md sticky top-0 z-20 border-b border-slate-200 dark:border-[var(--color-border)] shadow-2xs">
                  <tr>
                    <th className="py-3 px-3.5 w-12 text-center whitespace-nowrap font-mono text-[10px] uppercase font-bold text-slate-400">
                      #
                    </th>
                    {(activeReportData?.definition?.columns || activeDef.columns).map((col: any) => {
                      const isSorted = sortConfig?.key === col.key;
                      const isNumeric = col.type === 'currency' || col.type === 'number';
                      return (
                        <th
                          key={col.key}
                          onClick={() => handleSort(col.key)}
                          className={`py-3 px-4 whitespace-nowrap font-bold text-[10px] uppercase tracking-wider cursor-pointer select-none transition-colors group/th ${
                            isNumeric ? 'text-right' : 'text-left'
                          } ${
                            isSorted
                              ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50/50 dark:bg-indigo-950/30'
                              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/60 dark:hover:bg-white/5'
                          }`}
                        >
                          <div className={`inline-flex items-center gap-1.5 ${isNumeric ? 'justify-end w-full' : ''}`}>
                            <span>{col.label}</span>
                            <span className="shrink-0">
                              {isSorted && sortConfig ? (
                                sortConfig.direction === 'asc' ? (
                                  <ArrowUp className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                                ) : (
                                  <ArrowDown className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                                )
                              ) : (
                                <ArrowUpDown className="w-3 h-3 text-slate-300 dark:text-slate-600 group-hover/th:text-slate-500 transition-colors" />
                              )}
                            </span>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                  {isLoadingReport ? (
                    <tr>
                      <td colSpan={(activeReportData?.definition?.columns || activeDef.columns).length + 1} className="py-12 text-center text-slate-400">
                        <SectionLoader
                          minHeight={180}
                          text="Querying database and computing report analytics..."
                          subtext="Processing aggregation rules and calculated fields"
                        />
                      </td>
                    </tr>
                  ) : reportError ? (
                    <tr>
                      <td colSpan={(activeReportData?.definition?.columns || activeDef.columns).length + 1} className="py-16 text-center">
                        <div className="max-w-md mx-auto p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 shadow-sm">
                          <AlertCircle className="w-8 h-8 mx-auto mb-2 text-rose-600 dark:text-rose-400" />
                          <p className="text-xs font-bold text-rose-900 dark:text-rose-200">Failed to load report data</p>
                          <p className="text-[11px] text-rose-700 dark:text-rose-300 mt-1 mb-3">{reportError}</p>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => loadReportData(activeReportKey)}
                            icon={<RefreshCw className="w-3.5 h-3.5" />}
                            className="text-xs mx-auto"
                          >
                            Retry
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ) : paginatedRows.length === 0 ? (
                    <tr>
                      <td colSpan={(activeReportData?.definition?.columns || activeDef.columns).length + 1} className="py-20 text-center text-slate-400">
                        <HelpCircle className="w-8 h-8 mx-auto mb-2 opacity-40 text-slate-400" />
                        <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          {tableSearch.trim()
                            ? `No records matching "${tableSearch}"`
                            : 'No records found matching the specified parameters'}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {tableSearch.trim()
                            ? 'Clear the search query above to view all records in this dataset.'
                            : 'Try adjusting the date range, cycle month/year, department, or status filters.'}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    paginatedRows.map((row: any, rIdx: number) => {
                      const absoluteIdx = (currentPage - 1) * (pageSize === -1 ? paginatedRows.length : pageSize) + rIdx + 1;
                      const cellPadding = density === 'compact' ? 'py-2 px-3.5' : 'py-3.5 px-4';

                      return (
                        <tr
                          key={rIdx}
                          className="hover:bg-indigo-50/40 dark:hover:bg-[var(--surface-2)]/60 even:bg-slate-50/30 dark:even:bg-[var(--surface-2)]/20 transition-colors duration-150"
                        >
                          <td className={`${cellPadding} text-center font-mono text-slate-400 font-medium text-[11px]`}>
                            {absoluteIdx}
                          </td>

                          {(activeReportData?.definition?.columns || activeDef.columns).map((col: any) => {
                            const val = row[col.key];
                            const strVal = String(val ?? '').toLowerCase();
                            const isEmployeeCol = col.key === 'employeeName' || col.key === 'name' || col.key === 'employee';
                            const isCodeCol = col.key.toLowerCase().includes('code') || col.key.toLowerCase().includes('id');
                            const isNumericCol = col.type === 'currency' || col.type === 'number';

                            return (
                              <td
                                key={col.key}
                                className={`${cellPadding} whitespace-nowrap ${isNumericCol ? 'text-right' : 'text-left'}`}
                              >
                                {isEmployeeCol ? (
                                  <div className="flex items-center gap-2.5">
                                    <Avatar
                                      name={String(val || 'Employee')}
                                      className="w-7 h-7 rounded-xl text-[10px] font-bold shadow-2xs shrink-0 ring-1 ring-slate-200/80 dark:ring-white/10"
                                    />
                                    <div className="min-w-0">
                                      <span className="font-bold text-slate-900 dark:text-white truncate block hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                                        {String(val || '—')}
                                      </span>
                                      {row.employeeCode && (
                                        <span className="text-[10px] text-slate-400 font-mono">
                                          #{row.employeeCode}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                ) : col.type === 'currency' ? (
                                  <div className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal mr-0.5">₹</span>
                                    <span>{Number(val || 0).toLocaleString('en-IN')}</span>
                                  </div>
                                ) : col.type === 'badge' ? (
                                  <span
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold capitalize tabular-nums border ${
                                      strVal === 'active' || strVal === 'approved' || strVal === 'paid' || strVal === 'present' || strVal === 'settled' || strVal === 'completed'
                                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border-emerald-200/60 dark:border-emerald-800/60'
                                        : strVal === 'pending' || strVal === 'submitted' || strVal === 'on_leave' || strVal === 'probation' || strVal === 'late'
                                        ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300 border-amber-200/60 dark:border-amber-800/60'
                                        : strVal === 'half_day'
                                        ? 'bg-purple-50 text-purple-700 dark:bg-purple-950/80 dark:text-purple-300 border-purple-200/60 dark:border-purple-800/60'
                                        : strVal === 'absent' || strVal === 'rejected' || strVal === 'terminated' || strVal === 'resigned' || strVal === 'inactive'
                                        ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 border-rose-200/60 dark:border-rose-800/60'
                                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200/60 dark:border-slate-700/60'
                                    }`}
                                  >
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                        strVal === 'active' || strVal === 'approved' || strVal === 'paid' || strVal === 'present' || strVal === 'settled' || strVal === 'completed'
                                          ? 'bg-emerald-500'
                                          : strVal === 'pending' || strVal === 'submitted' || strVal === 'on_leave' || strVal === 'probation' || strVal === 'late'
                                          ? 'bg-amber-500'
                                          : strVal === 'half_day'
                                          ? 'bg-purple-500'
                                          : strVal === 'absent' || strVal === 'rejected' || strVal === 'terminated' || strVal === 'resigned' || strVal === 'inactive'
                                          ? 'bg-rose-500'
                                          : 'bg-slate-400'
                                      }`}
                                    />
                                    <span>{strVal === 'late' ? 'Late Coming' : strVal === 'half_day' ? 'Half Day' : String(val || '—').replace(/_/g, ' ')}</span>
                                  </span>
                                ) : col.type === 'number' ? (
                                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                                    {Number(val || 0).toLocaleString('en-IN')}
                                  </span>
                                ) : isCodeCol ? (
                                  <div className="group/code inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-[var(--surface-3)] text-slate-800 dark:text-slate-200 font-mono text-[11px] font-bold border border-slate-200/60 dark:border-white/5">
                                    <span>{String(val ?? '—')}</span>
                                    <button
                                      type="button"
                                      onClick={() => handleCopyCell(String(val), `c-${rIdx}-${col.key}`)}
                                      className="text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 opacity-0 group-hover/code:opacity-100 transition-opacity cursor-pointer"
                                      title="Copy code"
                                    >
                                      {copiedCell === `c-${rIdx}-${col.key}` ? (
                                        <Check className="w-3 h-3 text-emerald-500" />
                                      ) : (
                                        <Copy className="w-3 h-3" />
                                      )}
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-slate-800 dark:text-slate-200 font-medium">
                                    {String(val ?? '—')}
                                  </span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })
                  )}
                </tbody>

                {/* Sticky Summary Totals Row */}
                {columnTotals && paginatedRows.length > 0 && (
                  <tfoot className="sticky bottom-0 z-10 bg-slate-100/95 dark:bg-[var(--surface-3)]/95 backdrop-blur-md border-t-2 border-slate-300 dark:border-slate-700 shadow-sm">
                    <tr>
                      <td className="py-3 px-3.5 text-center font-mono text-[10px] uppercase font-bold text-slate-500">
                        TOTAL
                      </td>
                      {activeDef.columns.map((col: any, cIdx: number) => {
                        const total = columnTotals[col.key];
                        if (total !== undefined) {
                          return (
                            <td key={col.key} className="py-3 px-4 whitespace-nowrap text-right font-mono font-bold text-slate-900 dark:text-white">
                              {col.type === 'currency' ? (
                                <>
                                  <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal mr-0.5">₹</span>
                                  <span>{total.toLocaleString('en-IN')}</span>
                                </>
                              ) : (
                                <span>{total.toLocaleString('en-IN')}</span>
                              )}
                            </td>
                          );
                        }
                        if (cIdx === 0) {
                          return (
                            <td key={col.key} className="py-3 px-4 whitespace-nowrap text-slate-600 dark:text-slate-300 font-semibold text-[11px]">
                              Summary ({filteredTableRows.length} Rows)
                            </td>
                          );
                        }
                        return <td key={col.key} className="py-3 px-4"></td>;
                      })}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            {/* Pagination Controls Bar */}
            {sortedTableRows.length > 0 && (
              <div className="p-3.5 border-t border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50/80 dark:bg-[var(--surface-2)]/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                {/* Entries Info */}
                <div className="text-slate-500 dark:text-slate-400 text-xs">
                  <span>
                    Showing <strong className="text-slate-900 dark:text-white font-mono">{sortedTableRows.length > 0 ? (currentPage - 1) * (pageSize === -1 ? sortedTableRows.length : pageSize) + 1 : 0}</strong> to{' '}
                    <strong className="text-slate-900 dark:text-white font-mono">{pageSize === -1 ? sortedTableRows.length : Math.min(currentPage * pageSize, sortedTableRows.length)}</strong> of{' '}
                    <strong className="text-slate-900 dark:text-white font-mono">{sortedTableRows.length}</strong> records
                  </span>
                </div>

                {/* Page Size & Page Controls */}
                <div className="flex items-center gap-4 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-400 font-medium">Rows per page:</span>
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setCurrentPage(1);
                      }}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
                    >
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                      <option value={-1}>All ({sortedTableRows.length})</option>
                    </select>
                  </div>

                  {totalPages > 1 && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setCurrentPage(1)}
                        disabled={currentPage === 1}
                        className="p-1 rounded-lg border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] transition-colors cursor-pointer"
                        title="First page"
                      >
                        <ChevronsLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] font-medium text-xs flex items-center gap-0.5 transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>Prev</span>
                      </button>

                      {/* Page display pill */}
                      <span className="px-2.5 py-1 text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 rounded-lg border border-indigo-200/60 dark:border-indigo-800/60 font-mono">
                        Page {currentPage} of {totalPages}
                      </span>

                      <button
                        type="button"
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] font-medium text-xs flex items-center gap-0.5 transition-colors cursor-pointer"
                      >
                        <span>Next</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setCurrentPage(totalPages)}
                        disabled={currentPage === totalPages}
                        className="p-1 rounded-lg border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] text-slate-700 dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] transition-colors cursor-pointer"
                        title="Last page"
                      >
                        <ChevronsRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </Card>
        </div>
      ) : (
        /* VIEW B: FULL REPORT CATALOG (TasksView Inspired) */
        <div className="space-y-6">
          {/* 2. Top Metric Cards (Workforce, Financial, Assets summary like TasksView) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="Reports Catalog"
              value={catalog.length}
              subtitle="Statutory & custom audit reports"
              icon={FileSpreadsheet}
              accentColor="brand"
            />
            <MetricCard
              title="Workforce & Compliance"
              value={workforceCount}
              subtitle="Attendance, roster & leaves"
              icon={Users}
              accentColor="emerald"
            />
            <MetricCard
              title="Payroll & Financials"
              value={payrollCount}
              subtitle="Salary registers, PF, ESIC & tax"
              icon={CreditCard}
              accentColor="purple"
            />
            <MetricCard
              title="Asset & Operations"
              value={assetsCount}
              subtitle="Hardware, allocation & tracking"
              icon={Laptop}
              accentColor="amber"
            />
          </div>

          {/* 3. Main Directory Card with Header, Search and Filter Control */}
          <Card>
            <div className="space-y-4 mb-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Reports Directory & Exports
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Select a report to generate instant compliance data or export directly to Excel / CSV
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Showing <span className="text-slate-900 dark:text-white font-bold">{filteredReports.length}</span> of {catalog.length} reports
                  </span>
                </div>
              </div>

              {/* Search & Filter Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2 border-t border-slate-100 dark:border-[var(--color-border)] text-xs">
                {/* Search */}
                <div className="lg:col-span-4 relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search by title, description, or category..."
                    className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-400 text-xs transition-colors"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white text-xs cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Category Filter Dropdown */}
                <div className="lg:col-span-2">
                  <div className="relative">
                    <select
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 text-xs focus:outline-none cursor-pointer appearance-none"
                    >
                      <option value="all">All Report Categories ({catalog.length})</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label} ({c.count})
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>
            </div>

            {/* Catalog Content: Card View vs Table Register View */}
            {isLoadingCatalog ? (
              <SectionLoader
                minHeight={200}
                text="Loading enterprise report catalog..."
                subtext="Retrieving payroll, attendance, and compliance templates"
              />
            ) : filteredReports.length === 0 ? (
              <div className="py-20 text-center text-slate-400">
                <Search className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">No reports match "{searchTerm}"</p>
                <p className="text-xs mt-1">Try another keyword or select All Reports above.</p>
              </div>
            ) : layoutMode === 'card' ? (
              /* Card Grid (TasksView Card Style) */
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredReports.map((report) => {
                  const IconComponent = ICON_MAP[report.icon] || BarChart3;
                  const catMeta = CATEGORY_META[report.category] || { label: report.category, color: 'blue' };

                  return (
                    <div
                      key={report.key}
                      className="p-4 rounded-2xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] hover:border-slate-400 dark:hover:border-white/20 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between group tap-spring"
                    >
                      <div className="space-y-3">
                        {/* Top: Icon & Category Badge */}
                        <div className="flex items-center justify-between">
                          <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center group-hover:scale-105 transition-transform border border-indigo-100/60 dark:border-indigo-900/50">
                            <IconComponent className="w-4 h-4" />
                          </div>
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 border border-slate-200/60 dark:border-[var(--color-border)]">
                            {catMeta.label.replace(' Reports', '')}
                          </span>
                        </div>

                        {/* Title & Description */}
                        <div>
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors line-clamp-1">
                            {report.title}
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                            {report.description}
                          </p>
                        </div>

                        {/* Column Count Tag */}
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-mono">
                          <Layers className="w-3 h-3 text-slate-400" />
                          <span>{report.columns.length} columns defined</span>
                        </div>
                      </div>

                      {/* Action Buttons Footer */}
                      <div className="flex items-center gap-2 pt-3 mt-3 border-t border-slate-100 dark:border-[var(--color-border)]">
                        <button
                          type="button"
                          onClick={() => handleOpenReport(report.key)}
                          className="flex-1 h-8 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer tap-spring"
                        >
                          <span>Run Report</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleExport('xlsx', report.key)}
                          disabled={isExporting}
                          className="h-8 w-8 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] hover:bg-slate-100 dark:hover:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer tap-spring disabled:opacity-50"
                          title="1-Click Download Excel"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Table Register View (TasksView List Style) */
              <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50/95 dark:bg-[var(--surface-2)]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-[var(--color-border)] text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">
                    <tr>
                      <th className="py-3 px-3.5 w-12 text-center font-mono">#</th>
                      <th className="py-3 px-4">Report Specification</th>
                      <th className="py-3 px-4">Domain</th>
                      <th className="py-3 px-4">Scope & Description</th>
                      <th className="py-3 px-4 text-center">Dataset Columns</th>
                      <th className="py-3 px-4 text-right">Instant Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                    {filteredReports.map((report, idx) => {
                      const IconComponent = ICON_MAP[report.icon] || BarChart3;
                      const catMeta = CATEGORY_META[report.category] || { label: report.category, color: 'blue' };

                      const categoryBadgeColor =
                        report.category === 'employee'
                          ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200/60 dark:border-blue-800/60'
                          : report.category === 'attendance'
                          ? 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200/60 dark:border-purple-800/60'
                          : report.category === 'leave'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200/60 dark:border-emerald-800/60'
                          : report.category === 'payroll'
                          ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200/60 dark:border-amber-800/60'
                          : report.category === 'expense'
                          ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200/60 dark:border-rose-800/60'
                          : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200/60 dark:border-indigo-800/60';

                      return (
                        <tr
                          key={report.key}
                          className="hover:bg-indigo-50/40 dark:hover:bg-[var(--surface-2)]/60 even:bg-slate-50/30 dark:even:bg-[var(--surface-2)]/20 transition-colors duration-150 group"
                        >
                          <td className="py-3.5 px-3.5 text-center font-mono text-slate-400 text-[11px]">
                            {idx + 1}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center border border-indigo-100/60 dark:border-indigo-900/50 shrink-0 group-hover:scale-105 transition-transform">
                                <IconComponent className="w-4 h-4" />
                              </div>
                              <div>
                                <span
                                  className="font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 cursor-pointer text-xs block transition-colors"
                                  onClick={() => handleOpenReport(report.key)}
                                >
                                  {report.title}
                                </span>
                                <span className="text-[10px] text-slate-400 font-mono">
                                  {report.key}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${categoryBadgeColor}`}>
                              {catMeta.label.replace(' Reports', '')}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 max-w-sm text-[11px] leading-relaxed">
                            {report.description}
                          </td>
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-[var(--surface-3)] font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300 border border-slate-200/50 dark:border-white/5">
                              <Layers className="w-3 h-3 text-slate-400" />
                              <span>{report.columns.length} Cols</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenReport(report.key)}
                                className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer tap-spring shadow-2xs"
                              >
                                <span>Run</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleExport('xlsx', report.key)}
                                disabled={isExporting}
                                className="h-7 w-7 rounded-lg border border-slate-200/80 dark:border-[var(--color-border)] hover:bg-slate-100 dark:hover:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                                title="Download Excel (.xlsx)"
                              >
                                <Download className="w-3.5 h-3.5 text-emerald-600" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleExport('csv', report.key)}
                                disabled={isExporting}
                                className="h-7 w-7 rounded-lg border border-slate-200/80 dark:border-[var(--color-border)] hover:bg-slate-100 dark:hover:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                                title="Download CSV (.csv)"
                              >
                                <FileSpreadsheet className="w-3.5 h-3.5 text-blue-600" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
};
