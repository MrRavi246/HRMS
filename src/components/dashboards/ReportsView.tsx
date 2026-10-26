import React, { useState, useEffect, useMemo } from 'react';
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
  Grid,
  List,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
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

export const ReportsView: React.FC = () => {
  const { showToast } = useHRMS();

  const [catalog, setCatalog] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [layoutMode, setLayoutMode] = useState<'card' | 'table'>('card');
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(true);
  const [departmentOptions, setDepartmentOptions] = useState<string[]>(DEPARTMENTS);
  const [branchOptions, setBranchOptions] = useState<string[]>(BRANCHES);

  // Active Report Viewer State
  const [activeReportKey, setActiveReportKey] = useState<string | null>(null);
  const [activeReportData, setActiveReportData] = useState<any | null>(null);
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [tableSearch, setTableSearch] = useState<string>('');

  // Dynamic default filter state anchored to active calendar period in IST
  const getDefaultReportFilters = () => {
    const today = getISTDateString();
    const month = new Date().toLocaleString('en-US', { month: 'long' });
    const year = new Date().getFullYear();
    return {
      month,
      year,
      startDate: today,
      endDate: today,
      department: 'all',
      branch: 'all',
      status: 'all',
      attendance: 'all',
    };
  };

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
        setCatalog(res.data.reports || []);
        setCategories(res.data.categories || []);
        const catalogData = res.data as any;
        if (Array.isArray(catalogData.departments) && catalogData.departments.length > 0) {
          setDepartmentOptions(catalogData.departments);
        }
        if (Array.isArray(catalogData.branches) && catalogData.branches.length > 0) {
          setBranchOptions(catalogData.branches);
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
    setReportError(null);
    loadReportData(reportKey);
  };

  const handleBackToCatalog = () => {
    setActiveReportKey(null);
    setActiveReportData(null);
    setReportError(null);
    setTableSearch('');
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
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingReport ? 'animate-spin' : ''}`} />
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
                          <option value={2026}>2026</option>
                          <option value={2025}>2025</option>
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

                {/* Department Filter */}
                {activeDef.filters.includes('department') && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                      Department
                    </label>
                    <div className="relative">
                      <select
                        value={filters.department}
                        onChange={(e) => setFilters({ ...filters, department: e.target.value })}
                        className="w-full h-[38px] px-3 py-2 pr-8 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-xs text-slate-700 dark:text-slate-200 focus:outline-none appearance-none cursor-pointer"
                      >
                        <option value="all">All Departments</option>
                        {departmentOptions.map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                )}

                {/* Branch Filter */}
                {activeDef.filters.includes('branch') && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                      Branch
                    </label>
                    <div className="relative">
                      <select
                        value={filters.branch}
                        onChange={(e) => setFilters({ ...filters, branch: e.target.value })}
                        className="w-full h-[38px] px-3 py-2 pr-8 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-xs text-slate-700 dark:text-slate-200 focus:outline-none appearance-none cursor-pointer"
                      >
                        <option value="all">All Branches</option>
                        {branchOptions.map((b) => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                )}

                {/* Status Filter */}
                {activeDef.filters.includes('status') && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                      Status
                    </label>
                    <div className="relative">
                      <select
                        value={filters.status}
                        onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                        className="w-full h-[38px] px-3 py-2 pr-8 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-xs text-slate-700 dark:text-slate-200 focus:outline-none appearance-none cursor-pointer"
                      >
                        <option value="all">All Statuses</option>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                        <option value="probation">Probation</option>
                        <option value="notice_period">Notice Period</option>
                        <option value="resigned">Resigned</option>
                        <option value="terminated">Terminated</option>
                        <option value="on_leave">On Leave</option>
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                )}

                {/* Attendance Filter */}
                {(activeDef.filters.includes('attendance') || activeDef.key === 'daily-attendance' || activeDef.category === 'attendance') && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                      Attendance
                    </label>
                    <div className="relative">
                      <select
                        value={filters.attendance || 'all'}
                        onChange={(e) => setFilters({ ...filters, attendance: e.target.value })}
                        className="w-full h-[38px] px-3 py-2 pr-8 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-xs text-slate-700 dark:text-slate-200 focus:outline-none appearance-none cursor-pointer"
                      >
                        <option value="all">All Attendance</option>
                        <option value="present">Present</option>
                        <option value="absent">Absent</option>
                        <option value="half_day">Half Day</option>
                        <option value="late">Late Coming</option>
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
          <Card className="overflow-hidden border border-slate-200/80 dark:border-[var(--color-border)]">
            <div className="p-4 border-b border-slate-100 dark:border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50 dark:bg-[var(--surface-2)]">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Report Dataset
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300 border border-indigo-200/50 dark:border-indigo-800/50 font-mono">
                  {filteredTableRows.length} {filteredTableRows.length === 1 ? 'Row' : 'Rows'}
                </span>
                {tableSearch.trim() && (
                  <span className="text-[11px] text-slate-400 font-medium">
                    (filtered from {activeReportData?.data?.length || 0})
                  </span>
                )}
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Filter records within dataset..."
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  className="w-full pl-8.5 pr-8 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-colors"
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
            </div>

            <div className="overflow-x-auto max-h-[620px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/90 dark:bg-[var(--surface-2)]/90 backdrop-blur-md sticky top-0 z-10 border-b border-slate-200/80 dark:border-[var(--color-border)] text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">
                  <tr>
                    <th className="py-3 px-4 w-14 text-center whitespace-nowrap">#</th>
                    {activeDef.columns.map((col: any) => (
                      <th key={col.key} className="py-3 px-4 whitespace-nowrap font-bold">
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                  {isLoadingReport ? (
                    <tr>
                      <td colSpan={activeDef.columns.length + 1} className="py-16 text-center text-slate-400">
                        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2.5 text-indigo-600" />
                        <span className="text-xs font-semibold">Querying database and computing report analytics...</span>
                      </td>
                    </tr>
                  ) : reportError ? (
                    <tr>
                      <td colSpan={activeDef.columns.length + 1} className="py-14 text-center">
                        <div className="max-w-md mx-auto p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50">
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
                  ) : filteredTableRows.length === 0 ? (
                    <tr>
                      <td colSpan={activeDef.columns.length + 1} className="py-16 text-center text-slate-400">
                        <HelpCircle className="w-8 h-8 mx-auto mb-2 opacity-40 text-slate-400" />
                        <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          {tableSearch.trim()
                            ? `No records matching "${tableSearch}"`
                            : 'No records found matching the specified parameters'}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {tableSearch.trim()
                            ? 'Clear the dataset search filter to show all rows.'
                            : 'Try adjusting the date range, month/year, department, or status filters.'}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredTableRows.map((row: any, rIdx: number) => (
                      <tr key={rIdx} className="hover:bg-slate-50/80 dark:hover:bg-[var(--surface-2)]/50 transition-colors">
                        <td className="py-3 px-4 text-center font-mono text-slate-400 font-medium">
                          {rIdx + 1}
                        </td>
                        {activeDef.columns.map((col: any) => {
                          const val = row[col.key];
                          const strVal = String(val ?? '').toLowerCase();
                          return (
                            <td key={col.key} className="py-3 px-4 whitespace-nowrap">
                              {col.type === 'currency' ? (
                                <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                                  ₹{Number(val || 0).toLocaleString('en-IN')}
                                </span>
                              ) : col.type === 'badge' ? (
                                <span
                                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold capitalize tabular-nums ${
                                    strVal === 'active' || strVal === 'approved' || strVal === 'paid' || strVal === 'present' || strVal === 'settled'
                                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60'
                                      : strVal === 'pending' || strVal === 'submitted' || strVal === 'on_leave' || strVal === 'probation' || strVal === 'late'
                                      ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/60'
                                      : strVal === 'half_day'
                                      ? 'bg-purple-50 text-purple-700 dark:bg-purple-950/80 dark:text-purple-300 border border-purple-200/60 dark:border-purple-800/60'
                                      : strVal === 'absent' || strVal === 'rejected' || strVal === 'terminated' || strVal === 'resigned' || strVal === 'inactive'
                                      ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-200/60 dark:border-rose-800/60'
                                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200/60 dark:border-slate-700/60'
                                  }`}
                                >
                                  {strVal === 'late' ? 'Late Coming' : strVal === 'half_day' ? 'Half Day' : String(val || '—').replace(/_/g, ' ')}
                                </span>
                              ) : col.type === 'number' ? (
                                <span className="font-mono font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                                  {Number(val || 0).toLocaleString('en-IN')}
                                </span>
                              ) : col.key.toLowerCase().includes('code') || col.key.toLowerCase().includes('id') ? (
                                <span className="font-mono font-bold text-slate-900 dark:text-white">
                                  {String(val ?? '—')}
                                </span>
                              ) : (
                                <span className="text-slate-800 dark:text-slate-200">{String(val ?? '—')}</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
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
              <div className="py-20 text-center text-slate-400">
                <RefreshCw className="w-7 h-7 animate-spin mx-auto mb-2 text-indigo-600" />
                <span className="text-xs font-medium">Loading report catalog...</span>
              </div>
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
              <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-[var(--color-border)]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-[var(--surface-2)] border-b border-slate-200/80 dark:border-[var(--color-border)] text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">
                    <tr>
                      <th className="py-3 px-4 w-12 text-center">#</th>
                      <th className="py-3 px-4">Report Title</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Description</th>
                      <th className="py-3 px-4 text-center">Columns</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                    {filteredReports.map((report, idx) => {
                      const IconComponent = ICON_MAP[report.icon] || BarChart3;
                      const catMeta = CATEGORY_META[report.category] || { label: report.category, color: 'blue' };

                      return (
                        <tr
                          key={report.key}
                          className="hover:bg-slate-50/80 dark:hover:bg-[var(--surface-2)]/50 transition-colors"
                        >
                          <td className="py-3 px-4 text-center font-mono text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center border border-indigo-100/60 dark:border-indigo-900/50 shrink-0">
                                <IconComponent className="w-3.5 h-3.5" />
                              </div>
                              <div>
                                <span className="font-bold text-slate-900 dark:text-white hover:text-indigo-600 cursor-pointer" onClick={() => handleOpenReport(report.key)}>
                                  {report.title}
                                </span>
                                <p className="text-[10px] text-slate-400 font-mono">{report.key}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 border border-slate-200/60 dark:border-[var(--color-border)]">
                              {catMeta.label.replace(' Reports', '')}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-500 dark:text-slate-400 max-w-xs truncate text-[11px]">
                            {report.description}
                          </td>
                          <td className="py-3 px-4 text-center font-mono text-slate-600 dark:text-slate-300 text-[11px]">
                            {report.columns.length}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenReport(report.key)}
                                className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 font-semibold text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                <span>Run</span>
                                <ChevronRight className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleExport('xlsx', report.key)}
                                disabled={isExporting}
                                className="p-1 rounded-lg border border-slate-200/80 dark:border-[var(--color-border)] hover:bg-slate-100 dark:hover:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                                title="Download Excel"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleExport('csv', report.key)}
                                disabled={isExporting}
                                className="p-1 rounded-lg border border-slate-200/80 dark:border-[var(--color-border)] hover:bg-slate-100 dark:hover:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                                title="Download CSV"
                              >
                                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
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
