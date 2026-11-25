import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { auditService } from '../../services/api';
import { SectionLoader } from '../common/Loader';
import {
  ScrollText,
  Search,
  Filter,
  Download,
  RefreshCw,
  Clock,
  ShieldAlert,
  ShieldCheck,
  User,
  CreditCard,
  CalendarCheck,
  Building2,
  FileText,
  AlertCircle,
  Eye,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Activity,
  Layers,
  ArrowRight,
  FileSpreadsheet,
  Receipt,
  Laptop,
  Settings,
  X,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  SlidersHorizontal,
  FileDown,
  ExternalLink,
  Lock,
  History,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Avatar } from '../common/Avatar';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { LeaveTimelineModal } from '../modals/LeaveTimelineModal';

export interface AuditDiffItem {
  field: string;
  label?: string;
  previousValue: any;
  newValue: any;
  type?: 'changed' | 'added' | 'removed';
}

export interface AuditLogItem {
  id: string;
  event: string;
  category: string;
  action: string;
  summary: string;
  target_type?: string | null;
  target_id?: string | null;
  target_name?: string | null;
  result: string;
  source: string;
  actor_id?: string | null;
  actor_name: string;
  actor_email?: string | null;
  actor_avatar?: string | null;
  actor_role?: string | null;
  ip_address?: string;
  user_agent?: string | null;
  diff?: AuditDiffItem[] | null;
  metadata?: any;
  reason?: string | null;
  created_at: string;
}

export interface AuditStats {
  totalLogs: number;
  todayLogs: number;
  attendanceModifications: number;
  leaveActions: number;
  payrollActions: number;
  securityEvents: number;
  failedEvents?: number;
  employeeActions?: number;
}

const CATEGORIES = [
  { id: 'all', label: 'All Categories', icon: Layers },
  { id: 'auth', label: 'Authentication & Security', icon: ShieldCheck },
  { id: 'employee', label: 'Employee Management', icon: User },
  { id: 'attendance', label: 'Attendance', icon: Clock },
  { id: 'bulk_attendance', label: 'Bulk Attendance', icon: FileSpreadsheet },
  { id: 'leave', label: 'Leave', icon: CalendarCheck },
  { id: 'payroll', label: 'Payroll & Compensation', icon: CreditCard },
  { id: 'expense', label: 'Expense', icon: Receipt },
  { id: 'asset', label: 'Asset', icon: Laptop },
  { id: 'admin', label: 'Administration & Config', icon: Settings },
  { id: 'reports', label: 'Reports, Imports & Exports', icon: FileDown },
];

const ACTION_OPTIONS = [
  { value: 'all', label: 'All Action Types' },
  { value: 'create', label: 'Create / Register' },
  { value: 'update', label: 'Update / Modify' },
  { value: 'delete', label: 'Delete / Deactivate' },
  { value: 'override', label: 'Manual Override' },
  { value: 'approve', label: 'Approve' },
  { value: 'reject', label: 'Reject' },
  { value: 'login', label: 'Login' },
  { value: 'logout', label: 'Logout' },
  { value: 'export', label: 'Export Data' },
  { value: 'import', label: 'Bulk Import' },
  { value: 'assign', label: 'Asset Assign' },
  { value: 'status_change', label: 'Status Change' },
  { value: 'permission_change', label: 'Permission Change' },
];

const RESULT_OPTIONS = [
  { value: 'all', label: 'All Results' },
  { value: 'success', label: 'Success' },
  { value: 'failed', label: 'Failed' },
  { value: 'denied', label: 'Denied / Suspended' },
  { value: 'partial', label: 'Partial Success' },
];

export const AuditLogsView: React.FC = () => {
  const { showToast, activeRole } = useHRMS();
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  // State
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [stats, setStats] = useState<AuditStats | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [exportingFormat, setExportingFormat] = useState<'xlsx' | 'csv' | null>(null);
  const [timelineModalOpen, setTimelineModalOpen] = useState<boolean>(false);
  const [selectedTimelineLeaveId, setSelectedTimelineLeaveId] = useState<string | null>(null);

  // Filters
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedAction, setSelectedAction] = useState<string>('all');
  const [selectedResult, setSelectedResult] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [datePreset, setDatePreset] = useState<string>('all');

  // Pagination
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(20);

  // Detail Modal / Drawer
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [showRawPayload, setShowRawPayload] = useState<boolean>(false);

  // Search debounce
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setCurrentPage(1);
    }, 350);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  // Date Preset handler
  const handleDatePreset = (preset: string) => {
    setDatePreset(preset);
    setCurrentPage(1);

    const now = new Date();
    const toDateStr = (d: Date) => d.toISOString().split('T')[0];

    if (preset === 'today') {
      const todayStr = toDateStr(now);
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (preset === '7d') {
      const past = new Date(now);
      past.setDate(past.getDate() - 7);
      setStartDate(toDateStr(past));
      setEndDate(toDateStr(now));
    } else if (preset === '30d') {
      const past = new Date(now);
      past.setDate(past.getDate() - 30);
      setStartDate(toDateStr(past));
      setEndDate(toDateStr(now));
    } else if (preset === 'month') {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDate(toDateStr(first));
      setEndDate(toDateStr(now));
    } else {
      setStartDate('');
      setEndDate('');
    }
  };

  // Fetch telemetry stats
  const fetchStats = async () => {
    try {
      const res = await auditService.getAuditStats();
      if (res && res.data) {
        setStats(res.data);
      }
    } catch (err) {
      console.error('Failed to load audit stats:', err);
    }
  };

  // Fetch audit logs with active server-side filters & pagination
  const fetchLogs = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);

      try {
        const res = await auditService.getAuditLogs({
          category: selectedCategory !== 'all' ? selectedCategory : undefined,
          action: selectedAction !== 'all' ? selectedAction : undefined,
          result: selectedResult !== 'all' ? selectedResult : undefined,
          search: debouncedSearch.trim() || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          page: currentPage,
          limit: itemsPerPage,
          paginated: true,
        });

        if (res && res.data) {
          const data = res.data;
          if (Array.isArray(data)) {
            setLogs(data);
            setTotalCount(data.length);
            setTotalPages(1);
          } else {
            setLogs(data.logs || []);
            setTotalCount(data.total || 0);
            setTotalPages(data.totalPages || 1);
          }
        }
      } catch (err) {
        console.error('Failed to load system audit logs:', err);
        showToastRef.current('Failed to load system audit logs.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [
      selectedCategory,
      selectedAction,
      selectedResult,
      debouncedSearch,
      startDate,
      endDate,
      currentPage,
      itemsPerPage,
    ]
  );

  useEffect(() => {
    fetchStats();
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  // Open detail modal and fetch full before/after diff trace
  const handleOpenDetail = async (logSummary: AuditLogItem) => {
    setSelectedLog(logSummary);
    setDetailLoading(true);
    setShowRawPayload(false);

    try {
      const res = await auditService.getAuditLogById(logSummary.id);
      if (res && res.data) {
        setSelectedLog(res.data);
      }
    } catch (err) {
      console.error('Failed to load audit log detail trace:', err);
    } finally {
      setDetailLoading(false);
    }
  };

  // Reset all filters
  const handleResetFilters = () => {
    setSelectedCategory('all');
    setSelectedAction('all');
    setSelectedResult('all');
    setSearchTerm('');
    setStartDate('');
    setEndDate('');
    setDatePreset('all');
    setCurrentPage(1);
  };

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    selectedAction !== 'all' ||
    selectedResult !== 'all' ||
    searchTerm.trim() !== '' ||
    startDate !== '' ||
    endDate !== '';

  // Export filtered audit logs
  const handleExport = async (format: 'xlsx' | 'csv') => {
    setExportingFormat(format);
    try {
      const blob = await auditService.exportAuditLogs(
        {
          category: selectedCategory !== 'all' ? selectedCategory : undefined,
          action: selectedAction !== 'all' ? selectedAction : undefined,
          result: selectedResult !== 'all' ? selectedResult : undefined,
          search: debouncedSearch.trim() || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        },
        format
      );

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStr = new Date().toISOString().split('T')[0];
      a.href = url;
      a.download = `cmk_system_audit_logs_${dateStr}.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      showToast(`Audit logs exported successfully as .${format.toUpperCase()}`);
      // Refresh stats to include export audit event
      fetchStats();
    } catch (err) {
      console.error('Failed to export audit logs:', err);
      showToast('Export failed. Please check permissions or try again.');
    } finally {
      setExportingFormat(null);
    }
  };

  // Category Icon & Badge Helper
  const getCategoryMeta = (cat: string) => {
    const c = (cat || 'system').toLowerCase();
    switch (c) {
      case 'auth':
      case 'security':
        return { label: 'Auth & Security', color: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/60', icon: ShieldCheck };
      case 'employee':
        return { label: 'Employee', color: 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800/60', icon: User };
      case 'attendance':
        return { label: 'Attendance', color: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60', icon: Clock };
      case 'bulk_attendance':
        return { label: 'Bulk Attendance', color: 'bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800/60', icon: FileSpreadsheet };
      case 'leave':
        return { label: 'Leave', color: 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/60', icon: CalendarCheck };
      case 'payroll':
        return { label: 'Payroll & CTC', color: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60', icon: CreditCard };
      case 'expense':
        return { label: 'Expense', color: 'bg-cyan-50 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800/60', icon: Receipt };
      case 'asset':
        return { label: 'Asset', color: 'bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800/60', icon: Laptop };
      case 'admin':
      case 'administration':
        return { label: 'Administration', color: 'bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)]', icon: Settings };
      case 'reports':
        return { label: 'Reports & Exports', color: 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/60', icon: FileDown };
      default:
        return { label: cat.toUpperCase(), color: 'bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)]', icon: Activity };
    }
  };

  // Result Badge Helper
  const getResultBadge = (result: string) => {
    const r = (result || 'success').toLowerCase();
    if (r === 'success') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
          <CheckCircle2 className="w-3 h-3" />
          <span>Success</span>
        </span>
      );
    }
    if (r === 'failed') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60">
          <XCircle className="w-3 h-3" />
          <span>Failed</span>
        </span>
      );
    }
    if (r === 'denied') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
          <AlertTriangle className="w-3 h-3" />
          <span>Denied</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60">
        <Activity className="w-3 h-3" />
        <span className="capitalize">{result}</span>
      </span>
    );
  };

  // Format value for diff display
  const renderDiffValue = (val: any) => {
    if (val === null || val === undefined) {
      return <span className="text-slate-400 italic font-mono text-[11px]">null</span>;
    }
    if (typeof val === 'boolean') {
      return <span className="font-mono text-[11px] font-semibold">{val ? 'true' : 'false'}</span>;
    }
    if (typeof val === 'object') {
      return <span className="font-mono text-[11px] truncate max-w-[220px] block">{JSON.stringify(val)}</span>;
    }
    if (typeof val === 'string' && val.includes('••••')) {
      return (
        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-800/60">
          <Lock className="w-3 h-3 inline" /> {val}
        </span>
      );
    }
    return <span className="font-mono text-[11px] text-slate-800 dark:text-slate-200">{String(val)}</span>;
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-14 animate-in fade-in duration-200">
      {/* 1. Header & Global Actions */}
      <div className="bg-white dark:bg-[var(--surface-1)] rounded-3xl p-6 border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 flex items-center justify-center shadow-xs shrink-0">
              <ScrollText className="w-6 h-6 stroke-[2]" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  System Audit Logs
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Audit Trail
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-slate-100 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[var(--color-border)]">
                  {totalCount.toLocaleString('en-IN')} total events
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Complete, centralized audit trail of activities performed across the HRMS with field-level change history and RBAC masking.
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              onClick={() => fetchLogs(true)}
              variant="outline"
              size="sm"
              isLoading={refreshing}
              className="rounded-xl px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-2xs border-slate-200 dark:border-[var(--color-border)] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[var(--surface-2)]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </Button>

            <Button
              onClick={() => handleExport('xlsx')}
              variant="outline"
              size="sm"
              isLoading={exportingFormat === 'xlsx'}
              className="rounded-xl px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-2xs border-slate-200 dark:border-[var(--color-border)] text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Export Excel</span>
            </Button>

            <Button
              onClick={() => handleExport('csv')}
              variant="outline"
              size="sm"
              isLoading={exportingFormat === 'csv'}
              className="rounded-xl px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-2xs border-slate-200 dark:border-[var(--color-border)] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[var(--surface-2)]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </Button>
          </div>
        </div>

        {/* 2. Telemetry KPI Strip */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-6 pt-5 border-t border-slate-100 dark:border-[var(--color-border)]">
            <div className="bg-slate-50/70 dark:bg-[var(--surface-2)]/60 rounded-xl p-3 border border-slate-200/60 dark:border-[var(--color-border)]">
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Total Recorded</span>
              <span className="text-base font-bold text-slate-900 dark:text-white font-mono mt-0.5 block tabular-nums">
                {stats.totalLogs.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="bg-slate-50/70 dark:bg-[var(--surface-2)]/60 rounded-xl p-3 border border-slate-200/60 dark:border-[var(--color-border)]">
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Today's Events</span>
              <span className="text-base font-bold text-brand-600 dark:text-brand-400 font-mono mt-0.5 block tabular-nums">
                {stats.todayLogs}
              </span>
            </div>

            <div className="bg-indigo-50/50 dark:bg-indigo-950/20 rounded-xl p-3 border border-indigo-200/60 dark:border-indigo-800/40">
              <span className="text-[10px] font-semibold text-indigo-700 dark:text-indigo-300 uppercase tracking-wider block">Auth & Security</span>
              <span className="text-base font-bold text-indigo-900 dark:text-indigo-200 font-mono mt-0.5 block tabular-nums">
                {stats.securityEvents}
              </span>
            </div>

            <div className={`rounded-xl p-3 border ${
              (stats.failedEvents || 0) > 0
                ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60'
                : 'bg-slate-50/70 dark:bg-[var(--surface-2)]/60 border-slate-200/60 dark:border-[var(--color-border)]'
            }`}>
              <span className={`text-[10px] font-semibold uppercase tracking-wider block ${
                (stats.failedEvents || 0) > 0 ? 'text-rose-700 dark:text-rose-300' : 'text-slate-400'
              }`}>
                Failed / Denied
              </span>
              <span className={`text-base font-bold font-mono mt-0.5 block tabular-nums ${
                (stats.failedEvents || 0) > 0 ? 'text-rose-700 dark:text-rose-300' : 'text-slate-900 dark:text-white'
              }`}>
                {stats.failedEvents || 0}
              </span>
            </div>

            <div className="bg-amber-50/50 dark:bg-amber-950/20 rounded-xl p-3 border border-amber-200/60 dark:border-amber-800/40">
              <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 uppercase tracking-wider block">Attendance Mod</span>
              <span className="text-base font-bold text-amber-900 dark:text-amber-200 font-mono mt-0.5 block tabular-nums">
                {stats.attendanceModifications}
              </span>
            </div>

            <div className="bg-emerald-50/50 dark:bg-emerald-950/20 rounded-xl p-3 border border-emerald-200/60 dark:border-emerald-800/40">
              <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider block">Payroll / CTC</span>
              <span className="text-base font-bold text-emerald-900 dark:text-emerald-200 font-mono mt-0.5 block tabular-nums">
                {stats.payrollActions}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* 3. Category Selection Tabs */}
      <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl p-4 border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs space-y-4">
        {/* Horizontal Category Pill List */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => {
                  setSelectedCategory(cat.id);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                    : 'bg-slate-50 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] border border-slate-200/60 dark:border-[var(--color-border)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Multi-Dimensional Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-[var(--color-border)]">
          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search actor, target, event, remarks..."
              className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500 font-medium"
            />
          </div>

          {/* Action Type Dropdown */}
          <div>
            <select
              value={selectedAction}
              onChange={(e) => {
                setSelectedAction(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500 font-medium"
            >
              {ACTION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Result / Outcome Dropdown */}
          <div>
            <select
              value={selectedResult}
              onChange={(e) => {
                setSelectedResult(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500 font-medium"
            >
              {RESULT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Date Presets and Range */}
          <div className="flex items-center gap-1.5">
            <select
              value={datePreset}
              onChange={(e) => handleDatePreset(e.target.value)}
              className="h-9 px-2 rounded-xl border border-slate-200 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-xs text-slate-800 dark:text-slate-100 focus:outline-none font-medium shrink-0"
            >
              <option value="all">All Dates</option>
              <option value="today">Today</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="month">This Month</option>
              <option value="custom">Custom Range</option>
            </select>

            {datePreset === 'custom' && (
              <div className="flex items-center gap-1">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="h-9 px-1.5 rounded-xl border border-slate-200 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-[11px] text-slate-800 dark:text-slate-100 focus:outline-none font-medium w-28"
                />
                <span className="text-slate-400 text-xs">-</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="h-9 px-1.5 rounded-xl border border-slate-200 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-[11px] text-slate-800 dark:text-slate-100 focus:outline-none font-medium w-28"
                />
              </div>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs text-rose-600 dark:text-rose-400 font-semibold hover:underline cursor-pointer ml-auto shrink-0"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4. Audit Table */}
      <Card className="p-0 overflow-hidden border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 text-[11px] font-semibold border-b border-slate-200 dark:border-[var(--color-border)]">
              <tr>
                <th className="py-3 px-4 font-semibold min-w-[130px]">Timestamp</th>
                <th className="py-3 px-4 font-semibold min-w-[190px]">Actor</th>
                <th className="py-3 px-4 font-semibold min-w-[110px]">Role</th>
                <th className="py-3 px-4 font-semibold min-w-[140px]">Category</th>
                <th className="py-3 px-4 font-semibold min-w-[100px]">Action</th>
                <th className="py-3 px-4 font-semibold min-w-[170px]">Target</th>
                <th className="py-3 px-4 font-semibold min-w-[280px]">Summary & Remarks</th>
                <th className="py-3 px-4 font-semibold min-w-[90px]">Result</th>
                <th className="py-3 px-4 font-semibold min-w-[90px]">Source</th>
                <th className="py-3 px-4 font-semibold text-right min-w-[80px]">Details</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    <SectionLoader
                      minHeight={180}
                      text="Loading system audit logs..."
                      subtext="Querying immutable audit trail and security records"
                    />
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <ScrollText className="w-8 h-8 opacity-40 text-slate-400" />
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        No audit records match the current filters.
                      </p>
                      {hasActiveFilters && (
                        <button
                          onClick={handleResetFilters}
                          className="text-xs text-brand-600 dark:text-brand-400 font-semibold hover:underline cursor-pointer"
                        >
                          Clear all filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const catMeta = getCategoryMeta(log.category);
                  const CatIcon = catMeta.icon;
                  const dateObj = new Date(log.created_at);

                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-[var(--surface-2)]/50 transition-colors group"
                    >
                      {/* Timestamp */}
                      <td className="py-3 px-4 align-top font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        <div className="font-semibold text-slate-900 dark:text-slate-200">
                          {dateObj.toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {dateObj.toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                            hour12: true,
                          })}
                        </div>
                      </td>

                      {/* Actor */}
                      <td className="py-3 px-4 align-top">
                        <div className="flex items-center gap-2.5">
                          <Avatar
                            src={log.actor_avatar}
                            name={log.actor_name || 'System'}
                            className="w-7 h-7 rounded-full ring-1 ring-slate-200 dark:ring-[var(--color-border)] shrink-0"
                          />
                          <div className="truncate max-w-[150px]">
                            <p className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                              {log.actor_name || 'System Automation'}
                            </p>
                            <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate">
                              {log.actor_email || 'automated-task@cmk'}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Role */}
                      <td className="py-3 px-4 align-top">
                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-[var(--color-border)] capitalize truncate max-w-[100px]">
                          {log.actor_role || 'System'}
                        </span>
                      </td>

                      {/* Category */}
                      <td className="py-3 px-4 align-top">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border ${catMeta.color}`}
                        >
                          <CatIcon className="w-3 h-3 shrink-0" />
                          <span className="truncate">{catMeta.label}</span>
                        </span>
                      </td>

                      {/* Action */}
                      <td className="py-3 px-4 align-top">
                        <span className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300 uppercase">
                          {log.action}
                        </span>
                      </td>

                      {/* Target */}
                      <td className="py-3 px-4 align-top">
                        {log.target_name || log.target_id ? (
                          <div className="space-y-0.5 truncate max-w-[160px]">
                            <p className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                              {log.target_name || log.target_id}
                            </p>
                            {log.target_type && (
                              <p className="text-[10px] text-slate-400 font-mono uppercase">
                                {log.target_type}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic text-[11px]">—</span>
                        )}
                      </td>

                      {/* Summary */}
                      <td className="py-3 px-4 align-top">
                        <div className="space-y-1">
                          <p className="text-xs text-slate-800 dark:text-slate-200 font-medium">
                            {log.summary || log.event.replace(/_/g, ' ')}
                          </p>
                          {log.reason && (
                            <p className="text-[11px] text-amber-700 dark:text-amber-400 italic">
                              "{log.reason}"
                            </p>
                          )}
                          {log.diff && log.diff.length > 0 && (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[10px] font-semibold text-slate-400">
                                Changed ({log.diff.length}):
                              </span>
                              {log.diff.slice(0, 3).map((d) => (
                                <span
                                  key={d.field}
                                  className="font-mono text-[10px] bg-slate-100 dark:bg-[var(--surface-2)] px-1.5 py-0.2 rounded border border-slate-200/80 dark:border-[var(--color-border)] text-slate-600 dark:text-slate-400"
                                >
                                  {d.label || d.field}
                                </span>
                              ))}
                              {log.diff.length > 3 && (
                                <span className="text-[10px] font-medium text-slate-400">
                                  +{log.diff.length - 3} more
                                </span>
                              )}
                            </div>
                          )}
                          {((log.category === 'leave' || log.target_type === 'leave_request' || log.target_type === 'leave') && (log.target_id || log.metadata?.leaveId)) && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedTimelineLeaveId(log.target_id || log.metadata?.leaveId);
                                setTimelineModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline pt-0.5 cursor-pointer"
                            >
                              <History className="w-3 h-3" />
                              <span>View leave timeline</span>
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Result */}
                      <td className="py-3 px-4 align-top">
                        {getResultBadge(log.result)}
                      </td>

                      {/* Source */}
                      <td className="py-3 px-4 align-top">
                        <span className="font-mono text-[10px] font-medium text-slate-500 uppercase">
                          {log.source || 'ui'}
                        </span>
                      </td>

                      {/* Details / Action */}
                      <td className="py-3 px-4 align-top text-right">
                        <button
                          type="button"
                          onClick={() => handleOpenDetail(log)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[var(--surface-2)] hover:bg-slate-200 dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-200 text-[11px] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 border border-slate-200/60 dark:border-[var(--color-border)]"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Diff</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* 5. Server-side Pagination Footer */}
        {!loading && logs.length > 0 && (
          <div className="px-4 py-3 bg-slate-50 dark:bg-[var(--surface-2)]/60 border-t border-slate-200 dark:border-[var(--color-border)] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
              <span>Rows per page:</span>
              <select
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="h-7 px-2 rounded-lg border border-slate-200 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] text-xs text-slate-700 dark:text-slate-300 font-medium"
              >
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span>
                Showing {((currentPage - 1) * itemsPerPage) + 1} to{' '}
                {Math.min(currentPage * itemsPerPage, totalCount)} of{' '}
                {totalCount.toLocaleString('en-IN')} records
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                className="h-8 px-2.5 rounded-lg text-xs"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </Button>

              <span className="px-3 py-1 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                Page {currentPage} of {totalPages}
              </span>

              <Button
                variant="outline"
                size="sm"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                className="h-8 px-2.5 rounded-lg text-xs"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* 6. Audit Detail Drawer / Modal (Field-Level Diff & Payload) */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[var(--surface-1)] border border-slate-200 dark:border-[var(--color-border)] rounded-3xl max-w-3xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-[var(--color-border)]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 flex items-center justify-center shrink-0">
                  <ScrollText className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                      Audit Trace & Field-Level Diff
                    </h3>
                    {getResultBadge(selectedLog.result)}
                  </div>
                  <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                    Log ID: {selectedLog.id}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setSelectedLog(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Event Summary Banner */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[var(--surface-2)]/60 border border-slate-200/60 dark:border-[var(--color-border)] space-y-1">
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                Activity Summary
              </span>
              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                {selectedLog.summary}
              </p>
              {selectedLog.reason && (
                <p className="text-xs text-amber-800 dark:text-amber-300 italic pt-1 border-t border-slate-200/60 dark:border-[var(--color-border)]">
                  Mandatory Remarks: "{selectedLog.reason}"
                </p>
              )}
            </div>

            {/* Metadata Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50/70 dark:bg-[var(--surface-2)]/40 p-3.5 rounded-2xl border border-slate-200/60 dark:border-[var(--color-border)]">
              <div>
                <span className="text-slate-400 text-[10px] block font-semibold uppercase">Actor</span>
                <span className="font-semibold text-slate-900 dark:text-white block truncate">
                  {selectedLog.actor_name}
                </span>
                <span className="text-[10px] text-slate-400 block truncate">{selectedLog.actor_email}</span>
                <span className="inline-block px-1.5 py-0.2 rounded text-[9px] font-mono bg-slate-200 dark:bg-[var(--surface-3)] text-slate-700 dark:text-slate-300 mt-0.5">
                  {selectedLog.actor_role}
                </span>
              </div>

              <div>
                <span className="text-slate-400 text-[10px] block font-semibold uppercase">Category / Action</span>
                <span className="font-semibold text-slate-900 dark:text-white block capitalize">
                  {selectedLog.category}
                </span>
                <span className="font-mono text-[10px] text-slate-500 uppercase block">
                  {selectedLog.action}
                </span>
              </div>

              <div>
                <span className="text-slate-400 text-[10px] block font-semibold uppercase">Target Entity</span>
                <span className="font-semibold text-slate-900 dark:text-white block truncate">
                  {selectedLog.target_name || selectedLog.target_id || 'System'}
                </span>
                <span className="text-[10px] text-slate-400 font-mono uppercase block">
                  {selectedLog.target_type || 'system'}
                </span>
              </div>

              <div>
                <span className="text-slate-400 text-[10px] block font-semibold uppercase">Security Signature</span>
                <span className="font-mono text-[11px] text-slate-800 dark:text-slate-200 block truncate">
                  IP: {selectedLog.ip_address || '127.0.0.1'}
                </span>
                <span className="text-[10px] text-slate-400 font-mono block">
                  {new Date(selectedLog.created_at).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Field-Level Before and After Diff Table */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Field-Level Value Modifications</span>
                </span>
                <span className="text-[11px] text-slate-400 font-medium">
                  {selectedLog.diff ? `${selectedLog.diff.length} field(s) changed` : 'No direct field diff'}
                </span>
              </div>

              {detailLoading ? (
                <div className="p-6 text-center text-slate-400">
                  <SectionLoader minHeight={100} text="Fetching field-level diff trace..." />
                </div>
              ) : selectedLog.diff && selectedLog.diff.length > 0 ? (
                <div className="rounded-xl border border-slate-200 dark:border-[var(--color-border)] overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-[var(--surface-2)] text-[10px] font-semibold uppercase text-slate-500 border-b border-slate-200 dark:border-[var(--color-border)]">
                      <tr>
                        <th className="py-2.5 px-3">Field</th>
                        <th className="py-2.5 px-3">Previous Value</th>
                        <th className="py-2.5 px-3">New Value</th>
                        <th className="py-2.5 px-3 text-right">Change Type</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
                      {selectedLog.diff.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-[var(--surface-2)]/30">
                          <td className="py-2 px-3 font-semibold text-slate-900 dark:text-slate-100">
                            {item.label || item.field}
                            <span className="block font-mono text-[9px] text-slate-400 font-normal">
                              {item.field}
                            </span>
                          </td>
                          <td className="py-2 px-3 max-w-[200px] truncate text-slate-600 dark:text-slate-400">
                            {renderDiffValue(item.previousValue)}
                          </td>
                          <td className="py-2 px-3 max-w-[200px] truncate font-medium text-slate-900 dark:text-white">
                            {renderDiffValue(item.newValue)}
                          </td>
                          <td className="py-2 px-3 text-right">
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase ${
                                item.type === 'added'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                  : item.type === 'removed'
                                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                                  : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                              }`}
                            >
                              {item.type || 'changed'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] text-center text-slate-500 text-xs">
                  This activity was an action event (e.g. login, export, status query) with no direct database field diffs.
                </div>
              )}
            </div>

            {/* Toggleable Raw Metadata JSON */}
            <div>
              <button
                type="button"
                onClick={() => setShowRawPayload(!showRawPayload)}
                className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white cursor-pointer py-1"
              >
                <ChevronRight
                  className={`w-3.5 h-3.5 transition-transform ${showRawPayload ? 'rotate-90' : ''}`}
                />
                <span>Raw Event Metadata & Payload JSON</span>
              </button>

              {showRawPayload && (
                <pre className="mt-2 p-3.5 rounded-2xl bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto max-h-[220px] leading-relaxed border border-slate-800">
                  {JSON.stringify(selectedLog.metadata || selectedLog, null, 2)}
                </pre>
              )}
            </div>

            {/* Close Button */}
            <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-[var(--color-border)]">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedLog(null)}
                className="rounded-xl px-4 text-xs font-semibold cursor-pointer"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Leave Approval Audit Timeline Modal */}
      <LeaveTimelineModal
        isOpen={timelineModalOpen}
        onClose={() => {
          setTimelineModalOpen(false);
          setSelectedTimelineLeaveId(null);
        }}
        leaveId={selectedTimelineLeaveId}
      />
    </div>
  );
};
