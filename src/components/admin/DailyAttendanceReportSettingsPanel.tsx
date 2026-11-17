import React, { useState, useEffect, useCallback } from 'react';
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
} from 'lucide-react';
import { reportScheduleService, ReportScheduleItem, ReportRunLogItem } from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';
import { ButtonLoader } from '../common/Loader';

const DEFAULT_RECIPIENTS = ['info@cmkindia.com', 'hr@cmkindia.com', 'rahul.maru@cmkindia.com'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const DailyAttendanceReportSettingsPanel: React.FC = () => {
  const { showToast, currentUser } = useHRMS();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [runningManual, setRunningManual] = useState(false);
  const [refreshingHistory, setRefreshingHistory] = useState(false);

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

  // Confirmation Modal State
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [forceResend, setForceResend] = useState(false);

  // Load Schedule & History
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [scheduleRes, historyRes] = await Promise.all([
        reportScheduleService.getDailyAttendanceSchedule(),
        reportScheduleService.getDailyAttendanceHistory(),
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
    } catch (err: any) {
      showToast(err.message || 'Failed to load report schedule');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefreshHistory = async () => {
    setRefreshingHistory(true);
    try {
      const historyRes = await reportScheduleService.getDailyAttendanceHistory();
      if (historyRes.success && Array.isArray(historyRes.data)) {
        setHistory(historyRes.data);
        showToast('Run history refreshed');
      }
    } catch (err: any) {
      showToast('Failed to refresh run history');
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
    try {
      const res = await reportScheduleService.sendDailyAttendanceTest();
      if (res.success) {
        showToast(`Test attendance report sent to ${res.data?.recipient || currentUser?.email || 'your email'}`);
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to send test email');
    } finally {
      setTesting(false);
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
      showToast(err.message || 'Failed to execute manual run');
    } finally {
      setRunningManual(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-[var(--color-text-muted)]">
        <RefreshCw className="w-8 h-8 animate-spin mb-3 text-[var(--accent)]" />
        <p className="text-sm">Loading report schedule and execution logs...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ── Status Banner ── */}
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

      {/* ── Schedule Settings Card ── */}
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

      {/* ── Execution History Card ── */}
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

          <button
            type="button"
            onClick={handleRefreshHistory}
            disabled={refreshingHistory}
            className="p-2 rounded-xl text-xs font-medium border border-[var(--color-border)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-[var(--color-text)] transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
            title="Refresh history"
          >
            <RefreshCw className={`w-4 h-4 ${refreshingHistory ? 'animate-spin' : ''}`} />
          </button>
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
                          <span className="text-red-500 truncate block max-w-xs" title={log.error}>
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
