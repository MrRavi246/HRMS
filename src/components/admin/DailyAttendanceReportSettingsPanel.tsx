import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Mail,
  Clock,
  Send,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Plus,
  X,
  FileSpreadsheet,
  Calendar,
  ShieldAlert,
  HelpCircle,
  Play,
  RotateCcw,
  Server,
  Key,
  Terminal,
  AlertOctagon,
  Info,
  Check,
} from 'lucide-react';
import {
  reportScheduleService,
  ReportScheduleItem,
  ReportRunLogItem,
  ReportDiagnosticsItem,
} from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';
import { ButtonLoader } from '../common/Loader';

const DEFAULT_RECIPIENTS = ['info@cmkindia.com', 'hr@cmkindia.com', 'rahul.maru@cmkindia.com'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const DailyAttendanceReportSettingsPanel: React.FC = () => {
  const { showToast, currentUser } = useHRMS();
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  // Active Sub-Tab: 'settings' | 'history' | 'diagnostics'
  const [activeTab, setActiveTab] = useState<'settings' | 'history' | 'diagnostics'>('settings');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [runningManual, setRunningManual] = useState(false);
  const [refreshingHistory, setRefreshingHistory] = useState(false);
  const [verifyingSmtp, setVerifyingSmtp] = useState(false);

  // Form State
  const [enabled, setEnabled] = useState(false);
  const [sendTime, setSendTime] = useState('10:30');
  const [toEmails, setToEmails] = useState<string[]>(DEFAULT_RECIPIENTS);
  const [ccEmails, setCcEmails] = useState<string[]>([]);
  const [sendOnHolidays, setSendOnHolidays] = useState(true);

  // Email Input Field States
  const [newToInput, setNewToInput] = useState('');
  const [newCcInput, setNewCcInput] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);

  // History State
  const [history, setHistory] = useState<ReportRunLogItem[]>([]);

  // Diagnostics State
  const [diagnostics, setDiagnostics] = useState<ReportDiagnosticsItem | null>(null);
  const [smtpVerificationResult, setSmtpVerificationResult] = useState<{
    verified: boolean;
    message?: string;
    fault?: string;
    code?: string;
    details?: any;
    dryRun?: boolean;
  } | null>(null);

  // Last Test Failure State
  const [lastTestFault, setLastTestFault] = useState<{
    timestamp: string;
    recipient: string;
    fault: string;
  } | null>(null);

  // Confirmation Modal State
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [forceResend, setForceResend] = useState(false);

  // Load Schedule, History & Diagnostics
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [scheduleRes, historyRes, diagRes] = await Promise.all([
        reportScheduleService.getDailyAttendanceSchedule(),
        reportScheduleService.getDailyAttendanceHistory(),
        reportScheduleService.getDailyAttendanceDiagnostics().catch(() => ({ success: false, data: null })),
      ]);

      if (scheduleRes.success && scheduleRes.data) {
        const s = scheduleRes.data;
        setEnabled(s.enabled ?? false);
        setSendTime(s.sendTime || '10:30');
        setToEmails(Array.isArray(s.toEmails) ? s.toEmails : DEFAULT_RECIPIENTS);
        setCcEmails(Array.isArray(s.ccEmails) ? s.ccEmails : []);
        setSendOnHolidays(s.sendOnHolidays ?? true);
      }

      if (historyRes.success && Array.isArray(historyRes.data)) {
        setHistory(historyRes.data);
      }

      if (diagRes.success && diagRes.data) {
        setDiagnostics(diagRes.data);
      }
    } catch (err: any) {
      showToastRef.current(err.message || 'Failed to load report schedule');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefreshHistory = async () => {
    setRefreshingHistory(true);
    try {
      const [historyRes, diagRes] = await Promise.all([
        reportScheduleService.getDailyAttendanceHistory(),
        reportScheduleService.getDailyAttendanceDiagnostics().catch(() => ({ success: false, data: null })),
      ]);

      if (historyRes.success && Array.isArray(historyRes.data)) {
        setHistory(historyRes.data);
      }
      if (diagRes.success && diagRes.data) {
        setDiagnostics(diagRes.data);
      }
      showToast('History and diagnostics refreshed');
    } catch {
      showToast('Failed to refresh data');
    } finally {
      setRefreshingHistory(false);
    }
  };

  // Add Email Tag
  const handleAddToEmail = () => {
    const trimmed = newToInput.trim().toLowerCase();
    setEmailError(null);

    if (!trimmed) return;
    if (!EMAIL_REGEX.test(trimmed)) {
      setEmailError(`"${trimmed}" is not a valid email address.`);
      return;
    }
    if (toEmails.includes(trimmed)) {
      setEmailError(`"${trimmed}" is already added.`);
      return;
    }
    if (toEmails.length >= 20) {
      setEmailError('Maximum 20 recipient emails allowed.');
      return;
    }

    setToEmails([...toEmails, trimmed]);
    setNewToInput('');
  };

  const handleRemoveToEmail = (emailToRemove: string) => {
    setToEmails(toEmails.filter((e) => e !== emailToRemove));
  };

  const handleAddCcEmail = () => {
    const trimmed = newCcInput.trim().toLowerCase();
    setEmailError(null);

    if (!trimmed) return;
    if (!EMAIL_REGEX.test(trimmed)) {
      setEmailError(`"${trimmed}" is not a valid email address.`);
      return;
    }
    if (ccEmails.includes(trimmed)) {
      setEmailError(`"${trimmed}" is already in CC list.`);
      return;
    }

    setCcEmails([...ccEmails, trimmed]);
    setNewCcInput('');
  };

  const handleRemoveCcEmail = (emailToRemove: string) => {
    setCcEmails(ccEmails.filter((e) => e !== emailToRemove));
  };

  const handleResetDefaultRecipients = () => {
    setToEmails(DEFAULT_RECIPIENTS);
    showToast('Recipients reset to default');
  };

  // Save Schedule
  const handleSaveSchedule = async () => {
    if (enabled && toEmails.length === 0) {
      showToast('Please specify at least one recipient email address when enabling the schedule');
      return;
    }

    setSaving(true);
    try {
      const res = await reportScheduleService.updateDailyAttendanceSchedule({
        enabled,
        sendTime,
        toEmails,
        ccEmails,
        sendOnHolidays,
      });

      if (res.success) {
        showToast('Daily attendance report schedule saved successfully');
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to save report schedule');
    } finally {
      setSaving(false);
    }
  };

  // Send Test Email
  const handleSendTest = async () => {
    setTesting(true);
    setLastTestFault(null);
    const recipient = currentUser?.email || 'your email';

    try {
      const res = await reportScheduleService.sendDailyAttendanceTest();
      if (res.success) {
        showToast(`Test attendance report sent successfully to ${res.data?.recipient || recipient}`);
        setSmtpVerificationResult({
          verified: true,
          message: `Test email successfully sent to ${res.data?.recipient || recipient} (MessageId: ${res.data?.messageId || 'delivered'})`,
        });
      }
    } catch (err: any) {
      const faultMsg = err.response?.data?.message || err.message || 'Unknown SMTP error';
      setLastTestFault({
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        recipient,
        fault: faultMsg,
      });
      // Switch tab to diagnostics so the user sees the exact failure details immediately
      setActiveTab('diagnostics');
      showToast(`Test send failed: ${faultMsg}`);
    } finally {
      setTesting(false);
      // Refresh diagnostics in background
      reportScheduleService.getDailyAttendanceDiagnostics().then((r) => {
        if (r.success && r.data) setDiagnostics(r.data);
      }).catch(() => {});
    }
  };

  // Verify SMTP Connection Directly
  const handleVerifySmtp = async () => {
    setVerifyingSmtp(true);
    setSmtpVerificationResult(null);
    try {
      const res = await reportScheduleService.verifyDailyAttendanceSmtp();
      if (res.success && res.data) {
        setSmtpVerificationResult({
          verified: res.data.verified,
          message: res.data.message,
          dryRun: (res.data as any).dryRun,
        });
        showToast('SMTP connection verified successfully!');
      }
    } catch (err: any) {
      const errData = err.response?.data?.error || {};
      const fault = err.response?.data?.message || err.message || 'SMTP Handshake Failed';
      setSmtpVerificationResult({
        verified: false,
        fault,
        code: typeof errData === 'object' ? errData.code : undefined,
        details: typeof errData === 'object' ? errData.details : undefined,
      });
      showToast(`SMTP verification failed: ${fault}`);
    } finally {
      setVerifyingSmtp(false);
    }
  };

  // Execute Manual Run
  const handleConfirmManualRun = async () => {
    setShowConfirmModal(false);
    setRunningManual(true);
    try {
      const res = await reportScheduleService.runDailyAttendanceManual({
        confirm: true,
        force: forceResend,
      });

      if (res.success) {
        if (res.data?.status === 'skipped') {
          showToast(`Report run skipped: ${res.data?.reason || 'already sent today'}`);
        } else {
          showToast('Daily attendance report sent successfully to configured recipients');
        }
        await handleRefreshHistory();
      }
    } catch (err: any) {
      showToast(err.response?.data?.message || err.message || 'Failed to execute manual run');
      setActiveTab('diagnostics');
    } finally {
      setRunningManual(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-[var(--color-text-muted)]">
        <RefreshCw className="w-8 h-8 animate-spin mb-3 text-[var(--accent)]" />
        <p className="text-sm">Loading report schedule and diagnostics...</p>
      </div>
    );
  }

  const failedRunsCount = history.filter((h) => h.status === 'failed').length;
  const hasEnvIssue = diagnostics ? (!diagnostics.mailEnabled || !diagnostics.smtpUserConfigured || !diagnostics.smtpPassConfigured) : false;

  return (
    <div className="space-y-6">
      {/* ── Sub-Navigation Tabs ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-[var(--accent)] text-white shadow-xs'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--surface-2)]'
            }`}
          >
            <Clock className="w-4 h-4" />
            Schedule Settings
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'history'
                ? 'bg-[var(--accent)] text-white shadow-xs'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--surface-2)]'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            Run History
            {history.length > 0 && (
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                activeTab === 'history' ? 'bg-white/20 text-white' : 'bg-[var(--surface-3)] text-[var(--color-text)]'
              }`}>
                {history.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('diagnostics')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'diagnostics'
                ? 'bg-red-600 text-white shadow-xs'
                : hasEnvIssue || failedRunsCount > 0 || lastTestFault
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--surface-2)]'
            }`}
          >
            <AlertOctagon className="w-4 h-4" />
            Error Logs & Diagnostics
            {(hasEnvIssue || failedRunsCount > 0 || lastTestFault) && (
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={handleRefreshHistory}
          disabled={refreshingHistory}
          className="p-2 rounded-xl text-xs font-medium border border-[var(--color-border)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--color-text)] transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          title="Refresh schedule, history & diagnostics"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshingHistory ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      </div>

      {/* ── Environment Configuration Warning Banner ── */}
      {hasEnvIssue && (
        <div className="p-4 rounded-xl border border-red-500/30 bg-red-500/10 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
            <div className="text-sm">
              <span className="font-semibold text-red-600 dark:text-red-400">SMTP Not Configured / Disabled: </span>
              {!diagnostics?.mailEnabled ? (
                <>
                  <code>MAIL_ENABLED=false</code> in server environment. Emails will <strong>not be sent</strong> over the network until enabled in <code>backend/.env</code>.
                </>
              ) : (
                <>
                  Hostinger SMTP credentials (<code>SMTP_USER</code> or <code>SMTP_PASS</code>) are missing in <code>backend/.env</code>.
                </>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('diagnostics')}
            className="text-xs font-semibold text-red-600 dark:text-red-400 underline hover:no-underline shrink-0 cursor-pointer"
          >
            View Fault Details →
          </button>
        </div>
      )}

      {/* ========================================================
          TAB 1: SCHEDULE SETTINGS
          ======================================================== */}
      {activeTab === 'settings' && (
        <div className="space-y-6">
          {/* Status Banner */}
          {enabled ? (
            <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
              <div className="text-sm">
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">Schedule Active: </span>
                The system will automatically generate and email the daily attendance snapshot with Excel attachment every morning at{' '}
                <strong className="underline">{sendTime} AM IST</strong>.
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div className="text-sm">
                <span className="font-semibold text-amber-600 dark:text-amber-400">Schedule Paused: </span>
                Automated daily attendance report emails are currently disabled. Toggle the switch below and click "Save Schedule" to enable automatic morning delivery.
              </div>
            </div>
          )}

          {/* Schedule Settings Card */}
          <div
            className="rounded-2xl border p-5 sm:p-6 space-y-6"
            style={{ backgroundColor: 'var(--surface-1)', borderColor: 'var(--color-border)' }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--color-border)]">
              <div>
                <h3 className="text-lg font-semibold text-[var(--color-text)] flex items-center gap-2">
                  <Mail className="w-5 h-5 text-[var(--accent)]" />
                  Daily Attendance Report Email Schedule
                </h3>
                <p className="text-xs text-[var(--color-text-muted)] mt-1">
                  Automated read-only executive summary and 7-sheet Excel attendance register sent from Hostinger SMTP (<code className="text-xs">attendance@cmkhr.com</code>).
                </p>
              </div>

              {/* Active Toggle Switch */}
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-[var(--color-text)]">
                  {enabled ? 'Active' : 'Disabled'}
                </span>
                <button
                  type="button"
                  onClick={() => setEnabled(!enabled)}
                  className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                    enabled ? 'bg-[var(--accent)]' : 'bg-slate-300 dark:bg-[var(--surface-4)]'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform shadow-xs ${
                      enabled ? 'left-7' : 'left-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* ── Configuration Fields ── */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Send Time */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[var(--accent)]" />
                  Delivery Time (24h IST)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={sendTime}
                    onChange={(e) => setSendTime(e.target.value)}
                    placeholder="10:30"
                    className="w-32 px-3 py-2 rounded-xl text-sm border font-mono bg-[var(--surface-2)] text-[var(--color-text)] border-[var(--color-border)] focus:outline-hidden focus:border-[var(--accent)]"
                  />
                  <span className="text-xs text-[var(--color-text-muted)] font-medium">Asia/Kolkata (IST, UTC+05:30)</span>
                </div>
                <p className="text-xs text-[var(--color-text-muted)]">
                  Default is 10:30 AM IST (after 10:00 AM shift start + late grace period).
                </p>
              </div>

              {/* Holiday Dispatch */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[var(--accent)]" />
                  Holiday Delivery Policy
                </label>
                <label className="flex items-center gap-2 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={sendOnHolidays}
                    onChange={(e) => setSendOnHolidays(e.target.checked)}
                    className="w-4 h-4 rounded accent-[var(--accent)]"
                  />
                  <span className="text-sm text-[var(--color-text)]">Send report even on public / company holidays</span>
                </label>
                <p className="text-xs text-[var(--color-text-muted)]">
                  If unchecked, report execution will be skipped on company-wide holidays.
                </p>
              </div>
            </div>

            {/* ── Recipient Emails (TO) ── */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider flex items-center gap-1.5">
                  <Send className="w-4 h-4 text-[var(--accent)]" />
                  Primary Recipients (TO) - Max 20
                </label>
                <button
                  type="button"
                  onClick={handleResetDefaultRecipients}
                  className="text-xs text-[var(--accent)] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset Defaults
                </button>
              </div>

              {/* Chip List */}
              <div className="flex flex-wrap gap-2 min-h-[38px] p-2 rounded-xl bg-[var(--surface-2)] border border-[var(--color-border)]">
                {toEmails.map((email) => (
                  <span
                    key={email}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-mono font-medium bg-[var(--surface-1)] text-[var(--color-text)] border border-[var(--color-border)] shadow-xs"
                  >
                    {email}
                    <button
                      type="button"
                      onClick={() => handleRemoveToEmail(email)}
                      className="hover:text-red-500 transition-colors cursor-pointer"
                      title="Remove recipient"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
                {toEmails.length === 0 && (
                  <span className="text-xs text-amber-500 italic p-1">No recipients specified.</span>
                )}
              </div>

              {/* Add Input */}
              <div className="flex gap-2">
                <input
                  type="email"
                  value={newToInput}
                  onChange={(e) => {
                    setNewToInput(e.target.value);
                    setEmailError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddToEmail();
                    }
                  }}
                  placeholder="Add recipient email (e.g. director@cmkindia.com)"
                  className="flex-1 px-3 py-2 rounded-xl text-sm border bg-[var(--surface-2)] text-[var(--color-text)] border-[var(--color-border)] focus:outline-hidden focus:border-[var(--accent)]"
                />
                <button
                  type="button"
                  onClick={handleAddToEmail}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--surface-3)] hover:bg-[var(--surface-4)] text-[var(--color-text)] transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
              </div>
              {emailError && <p className="text-xs text-red-500 font-medium">{emailError}</p>}
            </div>

            {/* ── Carbon Copy (CC) ── */}
            <div className="space-y-3 pt-2">
              <label className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-[var(--color-text-muted)]" />
                Carbon Copy (CC) - Optional
              </label>

              <div className="flex flex-wrap gap-2 min-h-[38px] p-2 rounded-xl bg-[var(--surface-2)] border border-[var(--color-border)]">
                {ccEmails.map((email) => (
                  <span
                    key={email}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-mono font-medium bg-[var(--surface-1)] text-[var(--color-text)] border border-[var(--color-border)] shadow-xs"
                  >
                    {email}
                    <button
                      type="button"
                      onClick={() => handleRemoveCcEmail(email)}
                      className="hover:text-red-500 transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
                {ccEmails.length === 0 && (
                  <span className="text-xs text-[var(--color-text-muted)] italic p-1">No CC recipients specified.</span>
                )}
              </div>

              <div className="flex gap-2">
                <input
                  type="email"
                  value={newCcInput}
                  onChange={(e) => setNewCcInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCcEmail();
                    }
                  }}
                  placeholder="Add CC email"
                  className="flex-1 px-3 py-2 rounded-xl text-sm border bg-[var(--surface-2)] text-[var(--color-text)] border-[var(--color-border)] focus:outline-hidden focus:border-[var(--accent)]"
                />
                <button
                  type="button"
                  onClick={handleAddCcEmail}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--surface-3)] hover:bg-[var(--surface-4)] text-[var(--color-text)] transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add CC
                </button>
              </div>
            </div>

            {/* ── Action Buttons ── */}
            <div className="pt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)]">
              <div className="flex items-center gap-2">
                {/* Send Test to Me */}
                <button
                  type="button"
                  disabled={testing || saving || runningManual}
                  onClick={handleSendTest}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold border border-[var(--color-border)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--color-text)] transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  title={`Sends today's snapshot exclusively to ${currentUser?.email || 'your email'}`}
                >
                  {testing ? <ButtonLoader /> : <Send className="w-4 h-4 text-[var(--accent)]" />}
                  Send Test to Me
                </button>

                {/* Send Now for Today */}
                <button
                  type="button"
                  disabled={testing || saving || runningManual}
                  onClick={() => {
                    setForceResend(false);
                    setShowConfirmModal(true);
                  }}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold border border-blue-500/30 bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {runningManual ? <ButtonLoader /> : <Play className="w-4 h-4" />}
                  Send Now (Today's Report)
                </button>
              </div>

              {/* Save Schedule */}
              <button
                type="button"
                disabled={saving || testing || runningManual}
                onClick={handleSaveSchedule}
                className="px-6 py-2.5 rounded-xl text-xs font-semibold bg-[var(--accent)] hover:opacity-90 text-white transition-opacity flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
              >
                {saving ? <ButtonLoader /> : <CheckCircle2 className="w-4 h-4" />}
                Save Schedule
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 2: RUN HISTORY
          ======================================================== */}
      {activeTab === 'history' && (
        <div
          className="rounded-2xl border p-5 sm:p-6 space-y-4"
          style={{ backgroundColor: 'var(--surface-1)', borderColor: 'var(--color-border)' }}
        >
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-base font-semibold text-[var(--color-text)] flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-500" />
                Report Execution History
              </h4>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                Audit log of automated and manual attendance report transmissions (last 60 runs).
              </p>
            </div>
          </div>

          {/* History Table */}
          <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--surface-2)] text-[var(--color-text-muted)] uppercase tracking-wider font-semibold border-b border-[var(--color-border)]">
                <tr>
                  <th className="py-3 px-4">Report Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Trigger</th>
                  <th className="py-3 px-4">Attempts</th>
                  <th className="py-3 px-4">Delivered Recipients</th>
                  <th className="py-3 px-4">Sent At / Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {history.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[var(--color-text-muted)]">
                      No attendance report runs recorded yet.
                    </td>
                  </tr>
                ) : (
                  history.map((log) => {
                    const dateStr = log.reportDate ? new Date(log.reportDate).toLocaleDateString('en-GB') : '--';
                    const sentAtStr = log.sentAt ? new Date(log.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--';

                    return (
                      <tr key={log.id} className="hover:bg-[var(--surface-2)] transition-colors">
                        <td className="py-3 px-4 font-mono font-medium text-[var(--color-text)]">
                          {dateStr}
                        </td>
                        <td className="py-3 px-4">
                          {log.status === 'sent' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="w-3 h-3" /> Sent
                            </span>
                          )}
                          {log.status === 'failed' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-500/15 text-red-600 dark:text-red-400">
                              <XCircle className="w-3 h-3" /> Failed
                            </span>
                          )}
                          {log.status === 'skipped' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-500/15 text-slate-600 dark:text-slate-400">
                              Skipped
                            </span>
                          )}
                          {log.status === 'sending' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-500/15 text-blue-600 dark:text-blue-400">
                              <RefreshCw className="w-3 h-3 animate-spin" /> In Progress
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-md font-mono text-[11px] bg-[var(--surface-3)] text-[var(--color-text)]">
                            {log.triggeredBy}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-[var(--color-text)]">
                          {log.attempts}
                        </td>
                        <td className="py-3 px-4 text-[var(--color-text)] max-w-xs truncate" title={Array.isArray(log.recipients) ? log.recipients.join(', ') : ''}>
                          {Array.isArray(log.recipients) && log.recipients.length > 0
                            ? log.recipients.join(', ')
                            : '--'}
                        </td>
                        <td className="py-3 px-4 text-[var(--color-text-muted)]">
                          {log.error ? (
                            <span className="text-red-500 truncate block max-w-xs font-mono text-[11px]" title={log.error}>
                              {log.error}
                            </span>
                          ) : (
                            <span>{sentAtStr}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 3: ERROR LOGS & DIAGNOSTICS (NEW)
          ======================================================== */}
      {activeTab === 'diagnostics' && (
        <div className="space-y-6">
          {/* 1. Last Test Send Fault Alert (if present) */}
          {lastTestFault && (
            <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-5 sm:p-6 space-y-3">
              <div className="flex items-start gap-3">
                <AlertOctagon className="w-6 h-6 text-red-500 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h4 className="text-base font-bold text-red-600 dark:text-red-400">
                      Recent Test Email Delivery Fault Detected
                    </h4>
                    <span className="text-xs font-mono text-red-500">{lastTestFault.timestamp}</span>
                  </div>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                    Target Recipient: <code className="font-mono text-xs">{lastTestFault.recipient}</code>
                  </p>
                </div>
              </div>

              {/* Error Box */}
              <div className="p-4 rounded-xl bg-slate-900 text-red-400 font-mono text-xs border border-red-500/30 overflow-x-auto whitespace-pre-wrap leading-relaxed">
                {lastTestFault.fault}
              </div>

              <div className="text-xs text-[var(--color-text)] bg-white/50 dark:bg-black/20 p-3 rounded-xl border border-[var(--color-border)]">
                <strong className="text-red-600 dark:text-red-400">How to resolve this fault:</strong>
                <ul className="list-disc pl-5 mt-1 space-y-1 text-[var(--color-text-muted)]">
                  <li>Check if <code>MAIL_ENABLED=true</code> is set in <code>backend/.env</code>.</li>
                  <li>Check that <code>SMTP_USER</code> is your valid Hostinger email address (e.g. <code>attendance@cmkhr.com</code>).</li>
                  <li>Check that <code>SMTP_PASS</code> contains the correct password for that email account.</li>
                  <li>Use the <strong>"Test SMTP Connection"</strong> button below to test the connection directly.</li>
                </ul>
              </div>
            </div>
          )}

          {/* 2. System & SMTP Environment Status */}
          <div
            className="rounded-2xl border p-5 sm:p-6 space-y-5"
            style={{ backgroundColor: 'var(--surface-1)', borderColor: 'var(--color-border)' }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--color-border)]">
              <div>
                <h4 className="text-base font-semibold text-[var(--color-text)] flex items-center gap-2">
                  <Server className="w-5 h-5 text-blue-500" />
                  SMTP & Server Environment Diagnostics
                </h4>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  Live status of backend environment variables required for daily attendance report delivery.
                </p>
              </div>

              {/* Verify SMTP Button */}
              <button
                type="button"
                onClick={handleVerifySmtp}
                disabled={verifyingSmtp}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {verifyingSmtp ? <ButtonLoader /> : <Terminal className="w-4 h-4" />}
                Test SMTP Connection
              </button>
            </div>

            {/* SMTP Verification Live Output */}
            {smtpVerificationResult && (
              <div
                className={`p-4 rounded-xl border flex items-start gap-3 ${
                  smtpVerificationResult.verified
                    ? 'border-emerald-500/30 bg-emerald-500/10'
                    : 'border-red-500/30 bg-red-500/10'
                }`}
              >
                {smtpVerificationResult.verified ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                )}
                <div className="text-xs space-y-1">
                  <div className={`font-semibold ${smtpVerificationResult.verified ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                    {smtpVerificationResult.verified ? 'SMTP Connection Succeeded' : 'SMTP Connection Failed'}
                  </div>
                  <div className="text-[var(--color-text)] font-mono">
                    {smtpVerificationResult.message || smtpVerificationResult.fault}
                  </div>
                  {smtpVerificationResult.code && (
                    <div className="text-[var(--color-text-muted)] font-mono text-[11px]">
                      Error Code: {smtpVerificationResult.code}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Diagnostic Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* MAIL_ENABLED */}
              <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--color-border)] space-y-1.5">
                <div className="text-xs text-[var(--color-text-muted)] font-medium flex items-center justify-between">
                  <span>MAIL_ENABLED</span>
                  {diagnostics?.mailEnabled ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                      TRUE
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/20 text-red-600 dark:text-red-400">
                      FALSE
                    </span>
                  )}
                </div>
                <div className="text-sm font-semibold text-[var(--color-text)]">
                  {diagnostics?.mailEnabled ? 'Enabled for Live Dispatch' : 'Disabled in .env'}
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  Controls whether emails are sent over the network.
                </p>
              </div>

              {/* SMTP_USER */}
              <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--color-border)] space-y-1.5">
                <div className="text-xs text-[var(--color-text-muted)] font-medium flex items-center justify-between">
                  <span>SMTP_USER</span>
                  {diagnostics?.smtpUserConfigured ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                      CONFIGURED
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/20 text-red-600 dark:text-red-400">
                      MISSING
                    </span>
                  )}
                </div>
                <div className="text-sm font-mono text-[var(--color-text)] truncate">
                  {diagnostics?.smtpUserMasked || 'Not set'}
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  Hostinger mailbox (e.g. attendance@cmkhr.com).
                </p>
              </div>

              {/* SMTP_PASS */}
              <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--color-border)] space-y-1.5">
                <div className="text-xs text-[var(--color-text-muted)] font-medium flex items-center justify-between">
                  <span>SMTP_PASS</span>
                  {diagnostics?.smtpPassConfigured ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                      CONFIGURED
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/20 text-red-600 dark:text-red-400">
                      MISSING
                    </span>
                  )}
                </div>
                <div className="text-sm font-mono text-[var(--color-text)]">
                  {diagnostics?.smtpPassConfigured ? '••••••••••••' : 'Not configured'}
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  Hostinger mailbox account password.
                </p>
              </div>

              {/* SMTP Server & Port */}
              <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--color-border)] space-y-1.5">
                <div className="text-xs text-[var(--color-text-muted)] font-medium">SMTP Server Host & Port</div>
                <div className="text-sm font-mono text-[var(--color-text)]">
                  {diagnostics?.smtpHost || 'smtp.hostinger.com'}:{diagnostics?.smtpPort || 465}
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  Port 465 with SSL/TLS encryption.
                </p>
              </div>

              {/* MAIL_DRY_RUN */}
              <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--color-border)] space-y-1.5">
                <div className="text-xs text-[var(--color-text-muted)] font-medium flex items-center justify-between">
                  <span>MAIL_DRY_RUN</span>
                  {diagnostics?.mailDryRun ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-600 dark:text-amber-400">
                      ACTIVE (DRY RUN)
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                      OFF (LIVE)
                    </span>
                  )}
                </div>
                <div className="text-sm font-semibold text-[var(--color-text)]">
                  {diagnostics?.mailDryRun ? 'Saving locally to /tmp' : 'Dispatching live emails'}
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  Should be false in production.
                </p>
              </div>

              {/* CRON_SECRET */}
              <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--color-border)] space-y-1.5">
                <div className="text-xs text-[var(--color-text-muted)] font-medium flex items-center justify-between">
                  <span>CRON_SECRET</span>
                  {diagnostics?.cronSecretConfigured ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                      SET
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/20 text-red-600 dark:text-red-400">
                      MISSING
                    </span>
                  )}
                </div>
                <div className="text-sm font-mono text-[var(--color-text)]">
                  {diagnostics?.cronSecretConfigured ? '••••••••••••' : 'Missing'}
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  Guards the Hostinger hPanel cron HTTP endpoint.
                </p>
              </div>
            </div>
          </div>

          {/* 3. Detailed Failed / Skipped Execution Error Trail */}
          <div
            className="rounded-2xl border p-5 sm:p-6 space-y-4"
            style={{ backgroundColor: 'var(--surface-1)', borderColor: 'var(--color-border)' }}
          >
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-base font-semibold text-[var(--color-text)] flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-500" />
                  Recent Execution Failure & Skip Logs
                </h4>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  Detailed fault explanations captured from automated or manual report attempts.
                </p>
              </div>
            </div>

            {diagnostics?.recentErrors && diagnostics.recentErrors.length > 0 ? (
              <div className="space-y-3">
                {diagnostics.recentErrors.map((errLog) => (
                  <div
                    key={errLog.id}
                    className="p-4 rounded-xl border border-[var(--color-border)] bg-[var(--surface-2)] space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-[var(--color-text)]">
                          {errLog.reportDate ? new Date(errLog.reportDate).toLocaleDateString('en-GB') : 'Unknown Date'}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                          errLog.status === 'failed' ? 'bg-red-500/20 text-red-600 dark:text-red-400' : 'bg-slate-500/20 text-slate-600 dark:text-slate-400'
                        }`}>
                          {errLog.status.toUpperCase()}
                        </span>
                        <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                          Trigger: {errLog.triggeredBy} (Attempt #{errLog.attempts})
                        </span>
                      </div>
                      <span className="text-[var(--color-text-muted)] text-[11px]">
                        {new Date(errLog.createdAt).toLocaleString()}
                      </span>
                    </div>

                    <div className="p-3 rounded-lg bg-black/20 text-red-500 dark:text-red-400 font-mono text-xs whitespace-pre-wrap">
                      {errLog.error || 'No specific error message was captured.'}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-[var(--color-text-muted)]">
                No recent failed or skipped runs found in database.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Confirmation Modal ── */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div
            className="w-full max-w-md rounded-2xl border p-6 space-y-4 shadow-xl"
            style={{ backgroundColor: 'var(--surface-1)', borderColor: 'var(--color-border)' }}
          >
            <div className="flex items-center gap-3 text-blue-600 dark:text-blue-400">
              <Send className="w-6 h-6" />
              <h3 className="text-base font-semibold text-[var(--color-text)]">
                Confirm Manual Attendance Report Send
              </h3>
            </div>

            <p className="text-sm text-[var(--color-text-muted)]">
              This will immediately generate today's live attendance snapshot, build the 7-sheet Excel workbook, and email it to all configured recipients:
            </p>

            <div className="p-3 rounded-xl bg-[var(--surface-2)] border border-[var(--color-border)] space-y-1">
              <div className="text-xs font-semibold text-[var(--color-text-muted)]">Recipients:</div>
              <div className="text-xs font-mono text-[var(--color-text)] break-all">
                {toEmails.join(', ')}
              </div>
              {ccEmails.length > 0 && (
                <>
                  <div className="text-xs font-semibold text-[var(--color-text-muted)] pt-1">CC:</div>
                  <div className="text-xs font-mono text-[var(--color-text)] break-all">
                    {ccEmails.join(', ')}
                  </div>
                </>
              )}
            </div>

            <label className="flex items-center gap-2 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={forceResend}
                onChange={(e) => setForceResend(e.target.checked)}
                className="w-4 h-4 rounded accent-[var(--accent)]"
              />
              <span className="text-xs text-[var(--color-text)] font-medium">
                Force send even if already sent today
              </span>
            </label>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-medium border border-[var(--color-border)] hover:bg-[var(--surface-2)] text-[var(--color-text)] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmManualRun}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                Send Immediately
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
