import React, { useState, useEffect, useCallback } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  integrationService,
  IntegrationDeviceItem,
  SyncLogItem,
  SyncErrorItem,
} from '../../services/api';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';
import {
  Radio,
  Server,
  RefreshCw,
  Plus,
  Clock,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  Key,
  Database,
  Laptop,
  Activity,
  FileText,
  Trash2,
  RotateCw,
  Terminal,
} from 'lucide-react';

export const AttendanceSyncView: React.FC = () => {
  const { showToast, currentUser } = useHRMS();

  const [devices, setDevices] = useState<IntegrationDeviceItem[]>([]);
  const [syncLogs, setSyncLogs] = useState<SyncLogItem[]>([]);
  const [syncErrors, setSyncErrors] = useState<SyncErrorItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<'devices' | 'logs' | 'errors'>('devices');

  // Modal States
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [newDeviceId, setNewDeviceId] = useState('');
  const [newDeviceName, setNewDeviceName] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [generatedKeyInfo, setGeneratedKeyInfo] = useState<{ deviceId: string; key: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  // Sync Requesting State
  const [syncRequestingId, setSyncRequestingId] = useState<string | null>(null);

  // Fetch all integration data
  const loadData = useCallback(async (quiet = false) => {
    const token = localStorage.getItem('hrms_auth_token');
    if (!token) {
      setIsLoading(false);
      setIsRefreshing(false);
      return;
    }

    if (!quiet) setIsLoading(true);
    else setIsRefreshing(true);

    try {
      const [devicesRes, logsRes, errorsRes] = await Promise.all([
        integrationService.getDevices(),
        integrationService.getSyncLogs({ take: 50 }),
        integrationService.getSyncErrors({ resolved: false, take: 50 }),
      ]);

      if (devicesRes.success) setDevices(devicesRes.data || []);
      if (logsRes.success) setSyncLogs(logsRes.data?.logs || []);
      if (errorsRes.success) setSyncErrors(errorsRes.data?.errors || []);
    } catch (err: any) {
      if (err?.response?.status === 401 || err?.response?.status === 403) {
        return;
      }
      if (!quiet) {
        showToast(`Failed to load integration data: ${err.message || 'Server error'}`);
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    const token = localStorage.getItem('hrms_auth_token');
    if (!token) {
      setIsLoading(false);
      return;
    }

    loadData();
    // Auto-refresh status every 30 seconds only while authenticated
    const interval = setInterval(() => {
      const currentToken = localStorage.getItem('hrms_auth_token');
      if (currentToken) {
        loadData(true);
      } else {
        clearInterval(interval);
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [loadData]);

  // Handle register device
  const handleRegisterDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeviceId.trim() || !newDeviceName.trim()) {
      showToast('Please provide both Device ID and Device Name');
      return;
    }

    setIsRegistering(true);
    try {
      const res = await integrationService.registerDevice({
        deviceId: newDeviceId.trim().toUpperCase(),
        deviceName: newDeviceName.trim(),
      });

      if (res.success && res.data) {
        setGeneratedKeyInfo({
          deviceId: res.data.deviceId,
          key: res.data.apiKey,
        });
        showToast(`Device ${res.data.deviceId} registered successfully!`);
        loadData(true);
      }
    } catch (err: any) {
      showToast(`Registration failed: ${err.message || 'Server error'}`);
    } finally {
      setIsRegistering(false);
    }
  };

  // Handle manual sync request
  const handleTriggerSync = async (device: IntegrationDeviceItem) => {
    setSyncRequestingId(device.id);
    try {
      const res = await integrationService.requestSync(device.id);
      if (res.success) {
        showToast(`Manual sync signal dispatched to ${device.deviceName}. Sync will run on next heartbeat probe.`);
        setDevices((prev) =>
          prev.map((d) => (d.id === device.id ? { ...d, syncRequested: true } : d))
        );
      }
    } catch (err: any) {
      showToast(`Sync request failed: ${err.message || 'Server error'}`);
    } finally {
      setSyncRequestingId(null);
    }
  };

  // Handle key rotation / regeneration
  const handleRegenerateKey = async (device: IntegrationDeviceItem) => {
    if (
      !window.confirm(
        `Are you sure you want to regenerate the API token for "${device.deviceName}"? The existing agent will disconnect until updated with the new token.`
      )
    ) {
      return;
    }

    try {
      const res = await integrationService.regenerateKey(device.id);
      if (res.success && res.data) {
        setGeneratedKeyInfo({
          deviceId: device.deviceId,
          key: res.data.apiKey,
        });
        showToast('New token generated. Copy and update your local agent .env file.');
        loadData(true);
      }
    } catch (err: any) {
      showToast(`Key regeneration failed: ${err.message || 'Server error'}`);
    }
  };

  // Handle device deletion
  const handleDeleteDevice = async (device: IntegrationDeviceItem) => {
    if (
      !window.confirm(
        `Delete integration device registration for "${device.deviceName}" (${device.deviceId})? Synced logs will be preserved.`
      )
    ) {
      return;
    }

    try {
      const res = await integrationService.deleteDevice(device.id);
      if (res.success) {
        showToast('Device registration removed');
        loadData(true);
      }
    } catch (err: any) {
      showToast(`Delete failed: ${err.message || 'Server error'}`);
    }
  };

  // Handle resolving sync error
  const handleResolveError = async (errorItem: SyncErrorItem) => {
    try {
      const res = await integrationService.resolveSyncError(errorItem.id, 'Resolved via admin panel');
      if (res.success) {
        setSyncErrors((prev) => prev.filter((e) => e.id !== errorItem.id));
        showToast('Error marked as resolved');
      }
    } catch (err: any) {
      showToast(`Failed to resolve error: ${err.message || 'Server error'}`);
    }
  };

  // Copy token to clipboard
  const handleCopyToken = () => {
    if (!generatedKeyInfo?.key) return;
    navigator.clipboard.writeText(generatedKeyInfo.key);
    setCopiedKey(true);
    showToast('Integration token copied to clipboard');
    setTimeout(() => setCopiedKey(false), 3000);
  };

  const totalSyncedCount = devices.reduce((acc, d) => acc + (d.recordsSynced || 0), 0);
  const totalPendingCount = devices.reduce((acc, d) => acc + (d.pendingRecords || 0), 0);
  const onlineDevicesCount = devices.filter((d) => d.connectionState === 'online').length;

  const formatDate = (isoString?: string | null) => {
    if (!isoString) return 'Never';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* 1. Header & Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand-500/10 dark:bg-brand-500/20 text-brand-500 flex items-center justify-center">
              <Radio className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-primaryText dark:text-white flex items-center gap-2">
                Biometric Attendance SQL Sync
                <Badge variant="lime">SQL Server Express</Badge>
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#A1A1A6]">
                Secure outbound HTTPS synchronization agent connecting on-premise biometric database with HRMS
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            icon={RefreshCw}
            onClick={() => loadData(true)}
            disabled={isRefreshing}
          >
            {isRefreshing ? 'Refreshing...' : 'Refresh Status'}
          </Button>

          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={() => {
              setNewDeviceId(`OFFICE-PC-${(devices.length + 1).toString().padStart(2, '0')}`);
              setNewDeviceName('Main Office Attendance PC');
              setIsRegisterModalOpen(true);
            }}
          >
            Register Device
          </Button>
        </div>
      </div>

      {/* 2. KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Biometric Terminals"
          value={`${onlineDevicesCount}/${devices.length} Online`}
          subtitle="Heartbeat probe active (60s)"
          icon={Server}
          accentColor={onlineDevicesCount > 0 ? 'brand' : 'amber'}
        />
        <MetricCard
          title="Total Punches Synced"
          value={totalSyncedCount.toLocaleString()}
          subtitle="Idempotent database ingest"
          icon={CheckCircle2}
          accentColor="emerald"
        />
        <MetricCard
          title="Pending Source Records"
          value={totalPendingCount.toLocaleString()}
          subtitle="Awaiting next batch run"
          icon={Clock}
          accentColor="blue"
        />
        <MetricCard
          title="Unmapped Employee Errors"
          value={`${syncErrors.length} Unresolved`}
          subtitle="Biometric codes needing mapping"
          icon={AlertTriangle}
          accentColor={syncErrors.length > 0 ? 'rose' : 'purple'}
        />
      </div>

      {/* 3. Sub-Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-[#2C2C2E] pb-3">
        <button
          onClick={() => setActiveSubTab('devices')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeSubTab === 'devices'
              ? 'bg-slate-900 text-white dark:bg-white dark:text-[#111214] shadow-xs'
              : 'text-slate-500 hover:text-slate-900 dark:text-[#A1A1A6] dark:hover:text-white'
          }`}
        >
          <Laptop className="w-3.5 h-3.5" />
          <span>Registered Agent Terminals ({devices.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('logs')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeSubTab === 'logs'
              ? 'bg-slate-900 text-white dark:bg-white dark:text-[#111214] shadow-xs'
              : 'text-slate-500 hover:text-slate-900 dark:text-[#A1A1A6] dark:hover:text-white'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Server Batch Sync Logs ({syncLogs.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('errors')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeSubTab === 'errors'
              ? 'bg-slate-900 text-white dark:bg-white dark:text-[#111214] shadow-xs'
              : 'text-slate-500 hover:text-slate-900 dark:text-[#A1A1A6] dark:hover:text-white'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>Unmapped Employees & Errors ({syncErrors.length})</span>
        </button>
      </div>

      {/* 4. Tab Content: Registered Devices */}
      {activeSubTab === 'devices' && (
        <div className="space-y-4">
          {devices.length === 0 && !isLoading && (
            <Card className="text-center py-12">
              <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-[#2C2C2E] flex items-center justify-center mx-auto mb-3 text-slate-400">
                <Server className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-primaryText dark:text-white">No Sync Devices Registered</h3>
              <p className="text-xs text-slate-500 dark:text-[#A1A1A6] mt-1 max-w-sm mx-auto">
                Register your Windows laptop or office PC where SQL Server Express is installed to obtain a machine integration key.
              </p>
              <Button
                variant="primary"
                size="sm"
                className="mt-4"
                icon={Plus}
                onClick={() => {
                  setNewDeviceId('OFFICE-PC-01');
                  setNewDeviceName('Main Office Attendance PC');
                  setIsRegisterModalOpen(true);
                }}
              >
                Register First Sync Agent
              </Button>
            </Card>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {devices.map((device) => {
              const isOnline = device.connectionState === 'online';
              return (
                <Card
                  key={device.id}
                  className="relative overflow-hidden border border-slate-200 dark:border-[#2C2C2E] p-5 transition-all hover:border-brand-500/40"
                >
                  {/* Top Status Bar */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                          isOnline
                            ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                            : 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                        }`}
                      >
                        <Laptop className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-primaryText dark:text-white">
                            {device.deviceName}
                          </h3>
                          <Badge variant={isOnline ? 'emerald' : 'danger'}>
                            <span className="flex items-center gap-1.5">
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  isOnline ? 'bg-emerald-500 animate-ping' : 'bg-rose-500'
                                }`}
                              />
                              {isOnline ? 'Connected' : 'Offline'}
                            </span>
                          </Badge>
                        </div>
                        <p className="text-xs font-mono text-slate-500 dark:text-[#A1A1A6] mt-0.5">
                          ID: <span className="font-semibold text-slate-700 dark:text-slate-300">{device.deviceId}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleRegenerateKey(device)}
                        title="Rotate / Regenerate API Key"
                        className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-[#2C2C2E] transition-all"
                      >
                        <Key className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteDevice(device)}
                        title="Delete Device Registration"
                        className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-all"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Device Spec & Sync Metadata Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 my-4 p-3 bg-slate-50 dark:bg-[#151516] rounded-xl border border-slate-100 dark:border-[#222224] text-xs">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400">Last Seen</span>
                      <p className="font-medium text-slate-700 dark:text-slate-200 mt-0.5">
                        {formatDate(device.lastSeenAt)}
                      </p>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400">Last Successful Sync</span>
                      <p className="font-medium text-slate-700 dark:text-slate-200 mt-0.5">
                        {formatDate(device.lastSuccessfulSyncAt)}
                      </p>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400">Agent Version</span>
                      <p className="font-medium text-slate-700 dark:text-slate-200 mt-0.5">
                        v{device.agentVersion}
                      </p>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400">Records Synced</span>
                      <p className="font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                        {device.recordsSynced.toLocaleString()}
                      </p>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400">Pending In Local DB</span>
                      <p className="font-medium text-slate-700 dark:text-slate-200 mt-0.5">
                        {device.pendingRecords}
                      </p>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400">Host / IP</span>
                      <p className="font-mono text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate" title={device.hostname}>
                        {device.hostname || device.ipAddress || '--'}
                      </p>
                    </div>
                  </div>

                  {/* Action Toolbar */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#2C2C2E]">
                    <div className="flex items-center gap-1.5 text-xs text-slate-400 font-mono">
                      <span>Token:</span>
                      <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#2C2C2E] text-slate-600 dark:text-slate-300">
                        {device.apiKeyPrefix}...
                      </code>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={RotateCw}
                        disabled={syncRequestingId === device.id || device.syncRequested}
                        onClick={() => handleTriggerSync(device)}
                      >
                        {device.syncRequested
                          ? 'Sync Queued'
                          : syncRequestingId === device.id
                          ? 'Requesting...'
                          : 'Trigger Sync'}
                      </Button>

                      <Button
                        variant="dark"
                        size="sm"
                        icon={FileText}
                        onClick={() => setActiveSubTab('logs')}
                      >
                        View Logs
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. Tab Content: Server Batch Sync Logs */}
      {activeSubTab === 'logs' && (
        <Card className="p-0 overflow-hidden border border-slate-200 dark:border-[#2C2C2E]">
          <div className="p-4 border-b border-slate-200 dark:border-[#2C2C2E] flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-primaryText dark:text-white">
                Recent Synchronization Batch Runs
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#A1A1A6]">
                Server-side audit history of all batch sync transmissions from local agents
              </p>
            </div>
            <Button variant="outline" size="sm" icon={RefreshCw} onClick={() => loadData(true)}>
              Refresh Logs
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-[#1A1A1C] border-b border-slate-200 dark:border-[#2C2C2E] text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Device ID</th>
                  <th className="py-3 px-4">Request ID</th>
                  <th className="py-3 px-4">Started At</th>
                  <th className="py-3 px-4 text-center">Received</th>
                  <th className="py-3 px-4 text-center">Inserted</th>
                  <th className="py-3 px-4 text-center">Duplicates</th>
                  <th className="py-3 px-4 text-center">Rejected</th>
                  <th className="py-3 px-4">Cursor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#2C2C2E]">
                {syncLogs.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-400">
                      No sync runs recorded yet. Start your local agent to initiate synchronization.
                    </td>
                  </tr>
                ) : (
                  syncLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/50 dark:hover:bg-[#222224]/50">
                      <td className="py-3 px-4">
                        <Badge
                          variant={
                            log.status === 'SUCCESS'
                              ? 'emerald'
                              : log.status === 'PARTIAL'
                              ? 'amber'
                              : 'danger'
                          }
                        >
                          {log.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-700 dark:text-slate-300">
                        {log.deviceId}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                        {log.requestId}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {formatDate(log.startedAt)}
                      </td>
                      <td className="py-3 px-4 text-center font-semibold">{log.recordsReceived}</td>
                      <td className="py-3 px-4 text-center font-bold text-emerald-600 dark:text-emerald-400">
                        {log.recordsInserted}
                      </td>
                      <td className="py-3 px-4 text-center text-slate-400">{log.recordsDuplicate}</td>
                      <td className="py-3 px-4 text-center font-semibold text-rose-500">
                        {log.recordsRejected}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-400">
                        {log.cursorAfter || log.cursorBefore || '--'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* 6. Tab Content: Unmapped Employees & Errors */}
      {activeSubTab === 'errors' && (
        <Card className="p-0 overflow-hidden border border-slate-200 dark:border-[#2C2C2E]">
          <div className="p-4 border-b border-slate-200 dark:border-[#2C2C2E] flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-primaryText dark:text-white flex items-center gap-2">
                Unmapped Biometric Employee Codes & Failed Punches
                {syncErrors.length > 0 && <Badge variant="danger">{syncErrors.length}</Badge>}
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#A1A1A6]">
                Punches logged by biometric terminal with employee codes that do not match existing employee records in HRMS
              </p>
            </div>
            <Button variant="outline" size="sm" icon={RefreshCw} onClick={() => loadData(true)}>
              Refresh Errors
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-[#1A1A1C] border-b border-slate-200 dark:border-[#2C2C2E] text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Received At</th>
                  <th className="py-3 px-4">Employee Code</th>
                  <th className="py-3 px-4">Device</th>
                  <th className="py-3 px-4">Error Code</th>
                  <th className="py-3 px-4">Error Message</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#2C2C2E]">
                {syncErrors.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-2" />
                      All biometric employee codes successfully matched! Zero unmapped punch errors.
                    </td>
                  </tr>
                ) : (
                  syncErrors.map((err) => (
                    <tr key={err.id} className="hover:bg-slate-50/50 dark:hover:bg-[#222224]/50">
                      <td className="py-3 px-4 text-slate-500">{formatDate(err.receivedAt)}</td>
                      <td className="py-3 px-4 font-mono font-bold text-rose-600 dark:text-rose-400">
                        {err.employeeCode || 'N/A'}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                        {err.deviceId}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant="danger">{err.errorCode}</Badge>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-xs truncate" title={err.errorMessage}>
                        {err.errorMessage}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleResolveError(err)}
                        >
                          Mark Resolved
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* 7. Register Device Modal */}
      {isRegisterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#1C1C1E] border border-slate-200 dark:border-[#2C2C2E] rounded-3xl w-full max-w-md shadow-2xl overflow-hidden p-6 space-y-4">
            {!generatedKeyInfo ? (
              <form onSubmit={handleRegisterDevice} className="space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#2C2C2E]">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-brand-500/10 text-brand-500 flex items-center justify-center">
                      <Laptop className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-primaryText dark:text-white">Register Sync Device</h3>
                      <p className="text-[11px] text-slate-400">Generate secure credentials for local sync agent</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsRegisterModalOpen(false)}
                    className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
                  >
                    <XCircle className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Device ID (Unique Identifier)
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. OFFICE-PC-01"
                      value={newDeviceId}
                      onChange={(e) => setNewDeviceId(e.target.value.toUpperCase())}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#151516] border border-slate-200 dark:border-[#2C2C2E] font-mono text-xs focus:outline-hidden focus:border-brand-500 text-slate-800 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Device / Terminal Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Main Office Attendance PC"
                      value={newDeviceName}
                      onChange={(e) => setNewDeviceName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#151516] border border-slate-200 dark:border-[#2C2C2E] text-xs focus:outline-hidden focus:border-brand-500 text-slate-800 dark:text-white"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-[#2C2C2E]">
                  <Button variant="ghost" size="sm" type="button" onClick={() => setIsRegisterModalOpen(false)}>
                    Cancel
                  </Button>
                  <Button variant="primary" size="sm" type="submit" disabled={isRegistering}>
                    {isRegistering ? 'Generating Credentials...' : 'Create & Generate Key'}
                  </Button>
                </div>
              </form>
            ) : (
              /* Success & Key Reveal View */
              <div className="space-y-4 text-center">
                <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center mx-auto">
                  <Key className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-primaryText dark:text-white">Device Registered!</h3>
                  <p className="text-xs text-slate-500 dark:text-[#A1A1A6] mt-1">
                    Copy this secret integration key into the <code className="bg-slate-100 dark:bg-[#2C2C2E] px-1 py-0.5 rounded">.env</code> file of your local sync agent.
                  </p>
                </div>

                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-left text-xs space-y-2">
                  <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-bold">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Important: Save this key now</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    This token is stored using cryptographic SHA-256 hashing and cannot be viewed again.
                  </p>
                </div>

                <div className="p-3 bg-slate-50 dark:bg-[#151516] border border-slate-200 dark:border-[#2C2C2E] rounded-2xl flex items-center justify-between gap-2">
                  <code className="text-xs font-mono text-brand-600 dark:text-brand-400 break-all select-all text-left">
                    {generatedKeyInfo.key}
                  </code>
                  <button
                    onClick={handleCopyToken}
                    className="p-2 bg-slate-200 dark:bg-[#2C2C2E] hover:bg-brand-500 hover:text-white rounded-xl transition-all shrink-0"
                    title="Copy token"
                  >
                    {copiedKey ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>

                <div className="pt-2">
                  <Button
                    variant="primary"
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      setIsRegisterModalOpen(false);
                      setGeneratedKeyInfo(null);
                    }}
                  >
                    Done & Close
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
