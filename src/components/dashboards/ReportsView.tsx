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
} from 'lucide-react';
import { Card } from '../common/Card';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';
import { reportsService } from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';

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

const CATEGORY_META: Record<string, { label: string; color: string; icon: any }> = {
  employee: { label: 'Employee Reports', color: 'blue', icon: Users },
  attendance: { label: 'Attendance Reports', color: 'purple', icon: Clock },
  leave: { label: 'Leave Reports', color: 'emerald', icon: Calendar },
  payroll: { label: 'Payroll Reports', color: 'amber', icon: CreditCard },
  expense: { label: 'Expense Reports', color: 'rose', icon: Receipt },
  asset: { label: 'Asset Reports', color: 'indigo', icon: Laptop },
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
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(true);

  // Active Report Viewer State
  const [activeReportKey, setActiveReportKey] = useState<string | null>(null);
  const [activeReportData, setActiveReportData] = useState<any | null>(null);
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [tableSearch, setTableSearch] = useState<string>('');

  // Filters state
  const [filters, setFilters] = useState({
    month: 'September',
    year: 2026,
    startDate: '2026-09-01',
    endDate: '2026-09-30',
    department: 'all',
    branch: 'all',
    status: 'all',
  });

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
      const res = await reportsService.getReportData(reportKey, customFilters);
      if (res.success && res.data) {
        setActiveReportData(res.data);
      }
    } catch (err: any) {
      showToast('Failed to run report: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsLoadingReport(false);
    }
  };

  const handleOpenReport = (reportKey: string) => {
    setActiveReportKey(reportKey);
    loadReportData(reportKey);
  };

  const handleBackToCatalog = () => {
    setActiveReportKey(null);
    setActiveReportData(null);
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
    const defaultFilters = {
      month: 'September',
      year: 2026,
      startDate: '2026-09-01',
      endDate: '2026-09-30',
      department: 'all',
      branch: 'all',
      status: 'all',
    };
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
        r.category.toLowerCase().includes(searchTerm.toLowerCase());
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

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto pb-12">
      {/* 1. Header Banner */}
      <div className="p-6 sm:p-7 rounded-3xl bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 text-white shadow-xl relative overflow-hidden border border-slate-800/80">
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/15 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="absolute bottom-0 left-1/3 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none -mb-20" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-white/10 text-indigo-300 border border-white/10 backdrop-blur-md flex items-center gap-1.5 shadow-inner">
                <BarChart3 className="w-3.5 h-3.5 text-indigo-400" />
                <span>Enterprise Analytics & Reports</span>
              </span>
              <span className="text-xs text-slate-300/85 font-medium">42 Statutory & Master Reports</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white drop-shadow-xs">
              Enterprise Reporting Hub
            </h1>
            <p className="text-xs sm:text-sm text-slate-300/90 max-w-2xl leading-relaxed">
              Instant generation and statutory exports across Employee Master, Biometric Attendance, Leave Balances, Payroll Registers, Claims, and Company Assets.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative min-w-[280px] sm:min-w-[320px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search all 42 reports..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-white/10 hover:bg-white/15 focus:bg-white/15 text-xs text-white placeholder-slate-400 pl-9.5 pr-8 py-2.5 rounded-xl border border-white/20 focus:border-indigo-400/60 outline-none transition-all backdrop-blur-md shadow-inner"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs cursor-pointer"
                  title="Clear search"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* VIEW A: REPORT VIEWER (WHEN A REPORT IS OPENED) */}
      {activeReportKey && activeDef ? (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Top Return & Action Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-white dark:bg-[#15171C] border border-slate-200/80 dark:border-slate-800 shadow-xs">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleBackToCatalog}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>All Reports</span>
              </button>
              <div className="h-4 w-px bg-slate-200 dark:bg-slate-800" />
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>{activeDef.title}</span>
                  <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200/50 dark:border-indigo-800/50">
                    {activeDef.category}
                  </span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {activeDef.description}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => handleExport('xlsx')}
                disabled={isExporting}
                className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Excel</span>
              </button>

              <button
                type="button"
                onClick={() => handleExport('csv')}
                disabled={isExporting}
                className="h-9 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Print Report"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
            </div>
          </div>

          {/* Dynamic Filter Controls */}
          <Card className="p-4 sm:p-5 space-y-4 border border-slate-200/80 dark:border-slate-800 shadow-glass-card">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <Filter className="w-4 h-4" />
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Report Filters & Parameters
                </span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition-colors cursor-pointer"
                >
                  Reset Defaults
                </button>
                <button
                  type="button"
                  onClick={() => loadReportData(activeReportKey)}
                  disabled={isLoadingReport}
                  className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingReport ? 'animate-spin' : ''}`} />
                  <span>Refresh Report</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-3.5">
              {/* Month/Year Filter */}
              {activeDef.filters.includes('monthYear') && (
                <>
                  <div className="w-full sm:w-44">
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                      Cycle Month
                    </label>
                    <div className="relative">
                      <select
                        value={filters.month}
                        onChange={(e) => setFilters({ ...filters, month: e.target.value })}
                        className="w-full h-9.5 pl-3 pr-8 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 appearance-none transition-colors cursor-pointer"
                      >
                        {MONTHS.map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                  <div className="w-full sm:w-32">
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                      Year
                    </label>
                    <div className="relative">
                      <select
                        value={filters.year}
                        onChange={(e) => setFilters({ ...filters, year: parseInt(e.target.value, 10) })}
                        className="w-full h-9.5 pl-3 pr-8 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 appearance-none transition-colors cursor-pointer"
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
                  <div className="w-full sm:w-40">
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                      From Date
                    </label>
                    <input
                      type="date"
                      value={filters.startDate}
                      onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                      className="w-full h-9.5 px-3 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-colors"
                    />
                  </div>
                  <div className="w-full sm:w-40">
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                      To Date
                    </label>
                    <input
                      type="date"
                      value={filters.endDate}
                      onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                      className="w-full h-9.5 px-3 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-colors"
                    />
                  </div>
                </>
              )}

              {/* Department Filter */}
              {activeDef.filters.includes('department') && (
                <div className="w-full sm:w-48">
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    Department
                  </label>
                  <div className="relative">
                    <select
                      value={filters.department}
                      onChange={(e) => setFilters({ ...filters, department: e.target.value })}
                      className="w-full h-9.5 pl-3 pr-8 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 appearance-none transition-colors cursor-pointer"
                    >
                      <option value="all">All Departments</option>
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              )}

              {/* Branch Filter */}
              {activeDef.filters.includes('branch') && (
                <div className="w-full sm:w-44">
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    Branch
                  </label>
                  <div className="relative">
                    <select
                      value={filters.branch}
                      onChange={(e) => setFilters({ ...filters, branch: e.target.value })}
                      className="w-full h-9.5 pl-3 pr-8 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 appearance-none transition-colors cursor-pointer"
                    >
                      <option value="all">All Branches</option>
                      {BRANCHES.map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              )}

              {/* Status Filter */}
              {activeDef.filters.includes('status') && (
                <div className="w-full sm:w-40">
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    Status
                  </label>
                  <div className="relative">
                    <select
                      value={filters.status}
                      onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                      className="w-full h-9.5 pl-3 pr-8 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 appearance-none transition-colors cursor-pointer"
                    >
                      <option value="all">All Statuses</option>
                      <option value="active">Active</option>
                      <option value="pending">Pending</option>
                      <option value="approved">Approved</option>
                      <option value="rejected">Rejected</option>
                      <option value="terminated">Terminated</option>
                      <option value="resigned">Resigned</option>
                      <option value="on_leave">On Leave</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center gap-2 pt-1 sm:pt-0">
                <button
                  type="button"
                  onClick={() => loadReportData(activeReportKey)}
                  disabled={isLoadingReport}
                  className="h-9.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-all shadow-sm shadow-indigo-500/25 cursor-pointer disabled:opacity-50"
                >
                  <Filter className="w-3.5 h-3.5" />
                  <span>Apply Filters</span>
                </button>
              </div>
            </div>
          </Card>

          {/* Summary KPI Ribbon with MetricCards */}
          {activeReportData?.summary && Object.keys(activeReportData.summary).length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3.5">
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

          {/* Table Data Grid */}
          <Card className="overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-glass-card">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/30">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                  Report Dataset
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300 border border-indigo-200/50 dark:border-indigo-800/50">
                  {filteredTableRows.length} {filteredTableRows.length === 1 ? 'Row' : 'Rows'}
                </span>
                {tableSearch.trim() && (
                  <span className="text-[11px] text-slate-400">
                    (filtered from {activeReportData?.data?.length || 0})
                  </span>
                )}
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Filter within this report..."
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 text-xs pl-8.5 pr-8 py-2 rounded-xl border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-slate-800 dark:text-slate-200"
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
                <thead className="bg-slate-50 dark:bg-slate-900/90 backdrop-blur-xs sticky top-0 z-10 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">
                  <tr>
                    <th className="py-3 px-4 w-14 text-center whitespace-nowrap">Sr No</th>
                    {activeDef.columns.map((col: any) => (
                      <th key={col.key} className="py-3 px-4 whitespace-nowrap">
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {isLoadingReport ? (
                    <tr>
                      <td colSpan={activeDef.columns.length + 1} className="py-16 text-center text-slate-400">
                        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2.5 text-indigo-600" />
                        <span className="text-xs font-medium">Querying and calculating report dataset...</span>
                      </td>
                    </tr>
                  ) : filteredTableRows.length === 0 ? (
                    <tr>
                      <td colSpan={activeDef.columns.length + 1} className="py-16 text-center text-slate-400">
                        <HelpCircle className="w-7 h-7 mx-auto mb-2 opacity-40 text-slate-400" />
                        <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">No records found matching the specified parameters.</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">Try widening your filters or clearing search terms.</p>
                      </td>
                    </tr>
                  ) : (
                    filteredTableRows.map((row: any, rIdx: number) => (
                      <tr key={rIdx} className="hover:bg-slate-50/80 dark:hover:bg-slate-900/50 transition-colors">
                        <td className="py-3 px-4 text-center font-mono text-slate-400 font-medium">
                          {rIdx + 1}
                        </td>
                        {activeDef.columns.map((col: any) => {
                          const val = row[col.key];
                          const strVal = String(val ?? '').toLowerCase();
                          return (
                            <td key={col.key} className="py-3 px-4 whitespace-nowrap">
                              {col.type === 'currency' ? (
                                <span className="font-mono font-semibold text-slate-900 dark:text-white">
                                  ₹{Number(val || 0).toLocaleString('en-IN')}
                                </span>
                              ) : col.type === 'badge' ? (
                                <span
                                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                                    strVal === 'active' || strVal === 'approved' || strVal === 'paid' || strVal === 'present' || strVal === 'settled'
                                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60'
                                      : strVal === 'pending' || strVal === 'submitted' || strVal === 'on_leave' || strVal === 'probation'
                                      ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/60'
                                      : strVal === 'absent' || strVal === 'rejected' || strVal === 'terminated' || strVal === 'resigned' || strVal === 'inactive'
                                      ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-200/60 dark:border-rose-800/60'
                                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200/60 dark:border-slate-700/60'
                                  }`}
                                >
                                  {String(val || '—').replace(/_/g, ' ')}
                                </span>
                              ) : col.type === 'number' ? (
                                <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                                  {Number(val || 0).toLocaleString('en-IN')}
                                </span>
                              ) : col.key.toLowerCase().includes('code') || col.key.toLowerCase().includes('id') ? (
                                <span className="font-mono font-semibold text-slate-900 dark:text-white">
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
        /* VIEW B: FULL 42-REPORT CATALOG */
        <div className="space-y-6">
          {/* Category Switcher Tabs */}
          <div className="flex flex-wrap items-center gap-2 p-2 rounded-2xl bg-white dark:bg-[#15171C] border border-slate-200 dark:border-slate-800 shadow-2xs">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              All Reports ({catalog.length})
            </button>

            {categories.map((cat) => {
              const meta = CATEGORY_META[cat.id] || { label: cat.label, color: 'indigo', icon: BarChart3 };
              const Icon = meta.icon;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    selectedCategory === cat.id
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{meta.label}</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    selectedCategory === cat.id ? 'bg-white/20' : 'bg-slate-200 dark:bg-slate-700'
                  }`}>
                    {cat.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Grid of Report Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {isLoadingCatalog ? (
              <div className="col-span-full py-16 text-center text-slate-400">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-600" />
                <span>Loading report catalog...</span>
              </div>
            ) : filteredReports.length === 0 ? (
              <div className="col-span-full py-16 text-center text-slate-400">
                <Search className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm font-semibold">No reports match "{searchTerm}"</p>
                <p className="text-xs mt-1">Try another keyword or select All Reports above.</p>
              </div>
            ) : (
              filteredReports.map((report) => {
                const IconComponent = ICON_MAP[report.icon] || BarChart3;
                const catMeta = CATEGORY_META[report.category] || { label: report.category, color: 'indigo' };

                return (
                  <div
                    key={report.key}
                    className="p-5 rounded-2xl bg-white dark:bg-[#15171C] border border-slate-200/80 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-600 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                          <IconComponent className="w-5 h-5" />
                        </div>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                          {catMeta.label.replace(' Reports', '')}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 transition-colors">
                          {report.title}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                          {report.description}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                        <Layers className="w-3 h-3" />
                        <span>{report.columns.length} columns defined</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-4 mt-2 border-t border-slate-100 dark:border-slate-800/80">
                      <button
                        type="button"
                        onClick={() => handleOpenReport(report.key)}
                        className="flex-1 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 font-semibold text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer"
                      >
                        <span>Run Report</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleExport('xlsx', report.key)}
                        className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
                        title="1-Click Download Excel"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
