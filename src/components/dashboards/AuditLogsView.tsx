import React, { useState, useEffect, useMemo } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { auditService } from '../../services/api';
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
  CheckSquare,
  Building2,
  FileText,
  AlertCircle,
  Eye,
  ChevronDown,
  ChevronRight,
  Activity,
  Layers,
  ArrowRight,
  Sparkles,
  Info,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';

export interface AuditLogItem {
  id: string;
  event: string;
  user_name: string;
  user_email: string;
  user_avatar?: string | null;
  user_role?: string;
  ip_address?: string;
  user_agent?: string | null;
  payload?: any;
  created_at: string;
}

export interface AuditStats {
  totalLogs: number;
  todayLogs: number;
  attendanceModifications: number;
  leaveActions: number;
  payrollActions: number;
  securityEvents: number;
}

const MODULE_FILTERS = [
  { id: 'all', label: 'All Modules', icon: Layers },
  { id: 'attendance', label: 'Attendance & Punches', icon: Clock },
  { id: 'leaves', label: 'Leaves & Permissions', icon: CalendarCheck },
  { id: 'payroll', label: 'Payroll & CTC', icon: CreditCard },
  { id: 'staff', label: 'Staff & Dossiers', icon: User },
  { id: 'tasks', label: 'Sprint Tasks', icon: CheckSquare },
  { id: 'security', label: 'Security & Access', icon: ShieldCheck },
  { id: 'system', label: 'System & Branches', icon: Building2 },
];

export const AuditLogsView: React.FC = () => {
  const { showToast, activeRole } = useHRMS();

  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [stats, setStats] = useState<AuditStats | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  // Filters
  const [selectedModule, setSelectedModule] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

  // Fetch telemetry and logs
  const fetchLogs = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const [logsRes, statsRes] = await Promise.all([
        auditService.getAuditLogs({
          module: selectedModule !== 'all' ? selectedModule : undefined,
          search: searchTerm.trim() || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          limit: 150,
        }),
        auditService.getAuditStats(),
      ]);

      if (logsRes && logsRes.data) {
        setLogs(Array.isArray(logsRes.data) ? logsRes.data : logsRes.data.logs || []);
      }
      if (statsRes && statsRes.data) {
        setStats(statsRes.data);
      }
    } catch (err: any) {
      console.error('Failed to load enterprise audit logs:', err);
      showToast('Failed to load audit logs.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [selectedModule, startDate, endDate]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLogs();
  };

  const handleResetFilters = () => {
    setSelectedModule('all');
    setSearchTerm('');
    setStartDate('');
    setEndDate('');
  };

  // Helper for human-friendly event label & styling
  const getEventBadge = (event: string) => {
    const ev = (event || '').toUpperCase();

    if (ev.includes('ATTENDANCE_MODIFIED')) {
      return {
        label: 'Attendance Modified',
        color: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60',
        icon: Clock,
      };
    }
    if (ev.includes('ATTENDANCE')) {
      return {
        label: 'Attendance & Clock',
        color: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60',
        icon: Clock,
      };
    }
    if (ev.includes('LEAVE')) {
      return {
        label: 'Leave Action',
        color: 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/60',
        icon: CalendarCheck,
      };
    }
    if (ev.includes('SALARY') || ev.includes('CTC') || ev.includes('PAYROLL')) {
      return {
        label: 'Compensation & CTC',
        color: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60',
        icon: CreditCard,
      };
    }
    if (ev.includes('EMPLOYEE')) {
      return {
        label: 'Employee Dossier',
        color: 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800/60',
        icon: User,
      };
    }
    if (ev.includes('TASK')) {
      return {
        label: 'Sprint Task',
        color: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60',
        icon: CheckSquare,
      };
    }
    if (ev.includes('USER_ROLE') || ev.includes('USER_STATUS') || ev.includes('AUTH') || ev.includes('LOGIN')) {
      return {
        label: 'Security & Auth',
        color: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/60',
        icon: ShieldCheck,
      };
    }
    return {
      label: event.replace(/_/g, ' '),
      color: 'bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[var(--color-border)]',
      icon: Activity,
    };
  };

  // Human-friendly description summary
  const renderLogSummary = (log: AuditLogItem) => {
    const payload = log.payload || {};
    const ev = (log.event || '').toUpperCase();

    if (ev === 'ATTENDANCE_MODIFIED') {
      return (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
            <span>Modified attendance for</span>
            <span className="font-bold text-slate-950 dark:text-slate-100 underline decoration-slate-300 underline-offset-2">
              {payload.employeeName || payload.employeeCode || 'Employee'}
            </span>
            <span className="text-slate-400">({payload.employeeCode})</span>
            <span>on date</span>
            <span className="font-mono bg-slate-100 dark:bg-[var(--surface-2)] px-1.5 py-0.5 rounded text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              {payload.date}
            </span>
          </p>

          <div className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400 flex-wrap">
            <span>Status:</span>
            <span className="line-through text-slate-400 capitalize">{payload.previousStatus || 'none'}</span>
            <ArrowRight className="w-3 h-3 text-amber-500 inline" />
            <span className="font-semibold text-amber-700 dark:text-amber-400 capitalize bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-800/60">
              {payload.newStatus}
            </span>
            {payload.newPunchIn && (
              <span className="font-mono text-slate-500 dark:text-slate-400">
                (In: {payload.newPunchIn} - Out: {payload.newPunchOut || '--'})
              </span>
            )}
          </div>

          {/* Mandatory Remarks Display */}
          {payload.remarks && (
            <div className="mt-1.5 p-2 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/40 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-1.5">
              <span className="font-bold shrink-0 text-amber-800 dark:text-amber-300">Mandatory Remarks:</span>
              <span className="italic font-medium">"{payload.remarks}"</span>
            </div>
          )}
        </div>
      );
    }

    if (ev.includes('LEAVE')) {
      return (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-slate-900 dark:text-white">
            {payload.action || 'Leave workflow update'}{' '}
            {payload.employeeName ? `for ${payload.employeeName}` : ''}
          </p>
          {payload.reason && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
              Reason: "{payload.reason}"
            </p>
          )}
        </div>
      );
    }

    if (ev.includes('SALARY') || ev.includes('CTC')) {
      return (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-slate-900 dark:text-white">
            Salary compensation revised {payload.employeeName ? `for ${payload.employeeName}` : ''}
          </p>
          {payload.newCtc && (
            <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-mono font-semibold">
              New CTC: ₹{Number(payload.newCtc).toLocaleString('en-IN')}/mo
            </p>
          )}
        </div>
      );
    }

    // Default fallback formatter
    return (
      <div>
        <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
          {typeof payload === 'object' && payload?.message
            ? payload.message
            : typeof payload === 'string'
            ? payload
            : log.event.replace(/_/g, ' ')}
        </p>
        {payload?.remarks && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 italic mt-0.5">
            Remarks: "{payload.remarks}"
          </p>
        )}
      </div>
    );
  };

  // Export filtered logs to CSV
  const handleExportCSV = () => {
    if (logs.length === 0) {
      showToast('No logs available to export.');
      return;
    }

    const headers = ['Log ID', 'Timestamp', 'Actor Name', 'Actor Email', 'Actor Role', 'Event', 'IP Address', 'Remarks', 'Details'];
    const rows = logs.map((l) => [
      l.id,
      new Date(l.created_at).toLocaleString('en-IN'),
      `"${l.user_name || 'System'}"`,
      `"${l.user_email || ''}"`,
      `"${l.user_role || 'Admin'}"`,
      `"${l.event}"`,
      `"${l.ip_address || ''}"`,
      `"${(l.payload?.remarks || '').replace(/"/g, '""')}"`,
      `"${JSON.stringify(l.payload || {}).replace(/"/g, '""')}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `hrms_audit_logs_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Audit logs exported to CSV.');
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-in fade-in duration-200">
      {/* 1. Header & Quick Controls */}
      <div className="bg-white dark:bg-[var(--surface-1)] rounded-3xl p-6 border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 flex items-center justify-center shadow-xs">
              <ScrollText className="w-6 h-6 stroke-[2]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Enterprise Audit & Activity Logs
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Live Audit Trail
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Comprehensive, tamper-proof record of all HRMS modifications, attendance adjustments, approvals, and security events.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              onClick={() => fetchLogs(true)}
              variant="outline"
              size="sm"
              disabled={refreshing}
              className="rounded-xl px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-2xs border-slate-200 dark:border-[var(--color-border)] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[var(--surface-2)]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </Button>

            <Button
              onClick={handleExportCSV}
              variant="outline"
              size="sm"
              className="rounded-xl px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-2xs border-slate-200 dark:border-[var(--color-border)] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[var(--surface-2)]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </Button>
          </div>
        </div>

        {/* Telemetry Metric Cards */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-6 pt-5 border-t border-slate-100 dark:border-[var(--color-border)]">
            <div className="bg-slate-50/70 dark:bg-[var(--surface-2)]/60 rounded-xl p-3 border border-slate-200/60 dark:border-[var(--color-border)]">
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Total Logs</span>
              <span className="text-base font-bold text-slate-900 dark:text-white font-mono mt-0.5 block tabular-nums">
                {stats.totalLogs}
              </span>
            </div>

            <div className="bg-slate-50/70 dark:bg-[var(--surface-2)]/60 rounded-xl p-3 border border-slate-200/60 dark:border-[var(--color-border)]">
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Today's Events</span>
              <span className="text-base font-bold text-brand-600 dark:text-brand-400 font-mono mt-0.5 block tabular-nums">
                {stats.todayLogs}
              </span>
            </div>

            <div className="bg-amber-50/50 dark:bg-amber-950/20 rounded-xl p-3 border border-amber-200/60 dark:border-amber-800/40">
              <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 uppercase tracking-wider block">Attendance Mod</span>
              <span className="text-base font-bold text-amber-900 dark:text-amber-200 font-mono mt-0.5 block tabular-nums">
                {stats.attendanceModifications}
              </span>
            </div>

            <div className="bg-blue-50/50 dark:bg-blue-950/20 rounded-xl p-3 border border-blue-200/60 dark:border-blue-800/40">
              <span className="text-[10px] font-semibold text-blue-700 dark:text-blue-300 uppercase tracking-wider block">Leave Actions</span>
              <span className="text-base font-bold text-blue-900 dark:text-blue-200 font-mono mt-0.5 block tabular-nums">
                {stats.leaveActions}
              </span>
            </div>

            <div className="bg-emerald-50/50 dark:bg-emerald-950/20 rounded-xl p-3 border border-emerald-200/60 dark:border-emerald-800/40">
              <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider block">Payroll / CTC</span>
              <span className="text-base font-bold text-emerald-900 dark:text-emerald-200 font-mono mt-0.5 block tabular-nums">
                {stats.payrollActions}
              </span>
            </div>

            <div className="bg-indigo-50/50 dark:bg-indigo-950/20 rounded-xl p-3 border border-indigo-200/60 dark:border-indigo-800/40">
              <span className="text-[10px] font-semibold text-indigo-700 dark:text-indigo-300 uppercase tracking-wider block">Security & RBAC</span>
              <span className="text-base font-bold text-indigo-900 dark:text-indigo-200 font-mono mt-0.5 block tabular-nums">
                {stats.securityEvents}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* 2. Module Pills & Filters Bar */}
      <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl p-4 border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs space-y-3.5">
        {/* Module Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {MODULE_FILTERS.map((mod) => {
            const Icon = mod.icon;
            const isSelected = selectedModule === mod.id;
            return (
              <button
                key={mod.id}
                onClick={() => setSelectedModule(mod.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                    : 'bg-slate-50 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] border border-slate-200/60 dark:border-[var(--color-border)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{mod.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search & Date Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-[var(--color-border)]">
          <form onSubmit={handleSearchSubmit} className="relative flex-1 w-full sm:w-auto">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by actor name, email, employee code, remarks, or event..."
              className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500 font-medium"
            />
          </form>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-500">From:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-9 px-2 rounded-xl border border-slate-200 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-xs text-slate-800 dark:text-slate-100 focus:outline-none font-medium"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-500">To:</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-9 px-2 rounded-xl border border-slate-200 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-xs text-slate-800 dark:text-slate-100 focus:outline-none font-medium"
              />
            </div>

            {(searchTerm || startDate || endDate || selectedModule !== 'all') && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs text-rose-600 dark:text-rose-400 font-semibold hover:underline cursor-pointer ml-1"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3. Audit Logs Data Table */}
      <Card className="p-0 overflow-hidden border border-slate-200/80 dark:border-[var(--color-border)] shadow-xs rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 text-[11px] font-semibold border-b border-slate-200 dark:border-[var(--color-border)]">
              <tr>
                <th className="py-3 px-4 font-semibold min-w-[140px]">Timestamp (IST)</th>
                <th className="py-3 px-4 font-semibold min-w-[200px]">Actor / Performed By</th>
                <th className="py-3 px-4 font-semibold min-w-[160px]">Module & Event</th>
                <th className="py-3 px-4 font-semibold min-w-[320px]">Event Action & Remarks</th>
                <th className="py-3 px-4 font-semibold min-w-[120px]">IP Address</th>
                <th className="py-3 px-4 font-semibold text-right min-w-[80px]">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
                      <p className="text-xs font-medium">Loading HRMS enterprise audit trail...</p>
                    </div>
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <ScrollText className="w-8 h-8 opacity-40 text-slate-400" />
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        No audit logs recorded matching this criteria.
                      </p>
                      <button
                        onClick={handleResetFilters}
                        className="text-xs text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
                      >
                        Reset filters
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const badge = getEventBadge(log.event);
                  const Icon = badge.icon;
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
                          {log.user_avatar ? (
                            <img
                              src={log.user_avatar}
                              alt={log.user_name}
                              className="w-7 h-7 rounded-full object-cover ring-1 ring-slate-200 dark:ring-[var(--color-border)] shrink-0"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-slate-100 dark:bg-[var(--surface-3)] text-slate-700 dark:text-slate-300 flex items-center justify-center text-xs font-bold shrink-0">
                              {(log.user_name || 'S').charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="truncate max-w-[160px]">
                            <p className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                              {log.user_name || 'System'}
                            </p>
                            <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate">
                              {log.user_role || 'Super Admin'}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Event Badge */}
                      <td className="py-3 px-4 align-top">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border ${badge.color}`}
                        >
                          <Icon className="w-3 h-3 shrink-0" />
                          <span className="truncate">{badge.label}</span>
                        </span>
                        <div className="text-[9px] font-mono text-slate-400 dark:text-slate-500 mt-1 uppercase truncate max-w-[150px]">
                          {log.event}
                        </div>
                      </td>

                      {/* Event Summary & Mandatory Remarks */}
                      <td className="py-3 px-4 align-top">
                        {renderLogSummary(log)}
                      </td>

                      {/* IP Address */}
                      <td className="py-3 px-4 align-top">
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-[var(--surface-2)] px-2 py-0.5 rounded border border-slate-200/60 dark:border-[var(--color-border)]">
                          {log.ip_address || '127.0.0.1'}
                        </span>
                      </td>

                      {/* Action */}
                      <td className="py-3 px-4 align-top text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedLog(log)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[var(--surface-2)] hover:bg-slate-200 dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-300 text-[11px] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 border border-slate-200/60 dark:border-[var(--color-border)]"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Inspect</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* 4. Inspection Modal (Detailed Raw JSON Diff & Payload) */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[var(--surface-1)] border border-slate-200 dark:border-[var(--color-border)] rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[var(--color-border)]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 flex items-center justify-center">
                  <ScrollText className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    Audit Log Inspection Trace
                  </h3>
                  <p className="text-[11px] font-mono text-slate-400">ID: {selectedLog.id}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedLog(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-semibold px-2 py-1"
              >
                ✕ Close
              </button>
            </div>

            {/* Actor & Metadata Details */}
            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 dark:bg-[var(--surface-2)] p-3.5 rounded-xl border border-slate-200/60 dark:border-[var(--color-border)]">
              <div>
                <span className="text-slate-400 text-[10px] block font-semibold uppercase">Actor</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {selectedLog.user_name} ({selectedLog.user_role || 'Admin'})
                </span>
                <span className="text-[11px] text-slate-500 block">{selectedLog.user_email}</span>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] block font-semibold uppercase">Timestamp</span>
                <span className="font-mono text-slate-800 dark:text-slate-200">
                  {new Date(selectedLog.created_at).toLocaleString('en-IN')}
                </span>
                <span className="text-[11px] text-slate-500 font-mono block">IP: {selectedLog.ip_address}</span>
              </div>
            </div>

            {/* Event Name */}
            <div>
              <span className="text-slate-400 text-[10px] block font-semibold uppercase mb-1">Event Type</span>
              <span className="font-mono text-xs font-bold bg-slate-100 dark:bg-[var(--surface-2)] px-2.5 py-1 rounded-md border border-slate-200/80 dark:border-[var(--color-border)] text-slate-800 dark:text-slate-200">
                {selectedLog.event}
              </span>
            </div>

            {/* Mandatory Remarks (if any) */}
            {selectedLog.payload?.remarks && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
                <span className="font-bold block mb-0.5">Mandatory Remarks:</span>
                <p className="italic font-medium leading-relaxed">"{selectedLog.payload.remarks}"</p>
              </div>
            )}

            {/* Raw JSON Payload */}
            <div>
              <span className="text-slate-400 text-[10px] block font-semibold uppercase mb-1">Event Payload</span>
              <pre className="p-3 rounded-xl bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto max-h-[240px] leading-relaxed">
                {JSON.stringify(selectedLog.payload || {}, null, 2)}
              </pre>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedLog(null)}
                className="rounded-xl px-4 text-xs font-semibold"
              >
                Done
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
