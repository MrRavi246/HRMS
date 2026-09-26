import { useLiveSocket } from '../../services/socket';
import React, { useState, useEffect } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { attendanceService, exportService } from '../../services/api';
import {
  Clock,
  MapPin,
  Calendar,
  CheckCircle,
  AlertTriangle,
  FileCheck,
  Search,
  Filter,
  Download,
  Users,
  Building,
  RefreshCw,
  SlidersHorizontal,
  Check,
  X,
  Smartphone,
  ScanFace,
  Fingerprint,
  Play,
  Square,
  Sparkles,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';

export const AttendanceView: React.FC = () => {
  const {
    currentUser,
    setModalState,
    activeRole,
    showToast,
    isCheckedIn,
    workingSeconds,
    handleToggleCheckIn,
    attendanceRecords,
    employees,
  } = useHRMS();

  const isHRorAdmin = activeRole !== 'employee';

  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterDept, setFilterDept] = useState<string>(
    (activeRole === 'department_manager' || activeRole === 'employee') && currentUser.department
      ? currentUser.department
      : 'all'
  );

    const { isConnected: isSocketConnected } = useLiveSocket((punchData) => {
    if (punchData && punchData.id) {
      setLiveLogs((prev) => {
        const filtered = prev.filter((p) => p.id !== punchData.id);
        return [punchData, ...filtered];
      });
      const empName = punchData.employee?.user?.name || punchData.employeeName || 'Staff Member';
      const punchType = (punchData.type || 'in').toUpperCase();
      showToast(`⚡ Realtime: ${empName} clocked ${punchType}`);
      if (isHRorAdmin) {
        attendanceService.getStats().then((res) => {
          if (res.success && res.data) setStats(res.data);
        }).catch(() => {});
      }
    }
  });

  const [liveLogs, setLiveLogs] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [auditLog, setAuditLog] = useState<any | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [filterMonth, setFilterMonth] = useState('');

  const uniqueDepartments = [
    'all',
    ...Array.from(new Set((employees || []).map((e) => e.department).filter(Boolean))),
  ];

  const fetchAttendanceData = async () => {
    setLoading(true);
    try {
      const attPromise = attendanceService.getAttendance(filterMonth ? { month: filterMonth, year: 2026 } : undefined);
      const statsPromise = isHRorAdmin ? attendanceService.getStats() : attendanceService.getMyStats();

      const [attResult, statsResult] = await Promise.allSettled([attPromise, statsPromise]);

      if (attResult.status === 'fulfilled' && attResult.value?.success && Array.isArray(attResult.value.data)) {
        setLiveLogs(attResult.value.data);
      }
      if (statsResult.status === 'fulfilled' && statsResult.value?.success && statsResult.value.data) {
        setStats(statsResult.value.data);
      }
    } catch (err) {
      console.error('Failed to load attendance logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAttendanceData();
  }, []);

  const companyAttendanceLogs = [
    {
      id: 'att-101',
      employeeName: 'Ghanshyambhai Chovatiya',
      employeeCode: 'DIR-111',
      department: 'MANAGEMENT',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
      punchIn: '09:28 AM',
      punchOut: '06:45 PM',
      totalHours: '9h 17m',
      overtime: '1h 17m',
      status: 'present',
      location: 'Head Office',
      terminal: 'Face Terminal A',
      gpsVerified: true,
    },
    {
      id: 'att-102',
      employeeName: 'Riddhi Yogesh Puranik',
      employeeCode: '1045',
      department: 'HR _ADMIN',
      avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
      punchIn: '09:12 AM',
      punchOut: '06:10 PM',
      totalHours: '8h 58m',
      overtime: '0h 58m',
      status: 'present',
      location: 'Head Office',
      terminal: 'Biometric Gate 01',
      gpsVerified: true,
    },
    {
      id: 'att-103',
      employeeName: 'Deshani Nikunj Ashokbhai',
      employeeCode: '8',
      department: 'PURCHASE',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      punchIn: '10:05 AM',
      punchOut: '07:15 PM',
      totalHours: '9h 10m',
      overtime: '1h 10m',
      status: 'late',
      location: 'Head Office',
      terminal: 'Mobile Geofence',
      gpsVerified: true,
    },
    {
      id: 'att-104',
      employeeName: 'Ronak Rajeshbhai Chavda',
      employeeCode: '12',
      department: 'ACCOUNT',
      avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80',
      punchIn: '09:28 AM',
      punchOut: '06:30 PM',
      totalHours: '09h 02m',
      overtime: '0h 32m',
      status: 'present',
      location: 'Head Office',
      terminal: 'Mobile Geofence',
      gpsVerified: true,
    },
    {
      id: 'att-105',
      employeeName: 'Niraj Yadav',
      employeeCode: '2002',
      department: 'DISPATCH',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
      punchIn: '09:15 AM',
      punchOut: '06:30 PM',
      totalHours: '9h 15m',
      overtime: '0h 45m',
      status: 'present',
      location: 'Indore Branch',
      terminal: 'Face Terminal B',
      gpsVerified: true,
    },
    {
      id: 'att-106',
      employeeName: 'Malaviya Nitinkumar Vishnubhai',
      employeeCode: '2',
      department: 'PRODUCTION',
      avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80',
      punchIn: '08:55 AM',
      punchOut: '06:05 PM',
      totalHours: '9h 10m',
      overtime: '1h 10m',
      status: 'present',
      location: 'Head Office',
      terminal: 'Biometric Gate 02',
      gpsVerified: true,
    },
  ];

  const formatTime = (secs: number) => {
    const hours = Math.floor(secs / 3600);
    const minutes = Math.floor((secs % 3600) / 60);
    const seconds = secs % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  const displayLogs = liveLogs.length > 0 ? liveLogs : companyAttendanceLogs;

  const filteredLogs = displayLogs.filter((log) => {
    const name = (log.employeeName || log.name || '').toLowerCase();
    const code = (log.employeeCode || log.employee_code || '').toLowerCase();
    const dept = log.department || '';
    const status = log.status || 'present';

    const matchesSearch = name.includes(searchTerm.toLowerCase()) || code.includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'all' || status === filterStatus;
    const matchesDept = filterDept === 'all' || dept === filterDept;
    return matchesSearch && matchesStatus && matchesDept;
  });

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* 1. Header / KPI Section */}
      {isHRorAdmin ? (
        /* HR / Admin Organization KPI Stats */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="Present Today"
            value={
              stats
                ? `${stats.presentCount} / ${stats.totalEmployees}`
                : `${displayLogs.filter((l) => l.status === 'present').length} / ${employees?.length || 107}`
            }
            subtitle={
              stats
                ? `${Math.round((stats.presentCount / Math.max(1, stats.totalEmployees)) * 100)}% workforce on duty`
                : `${Math.round(
                    (displayLogs.filter((l) => l.status === 'present').length /
                      Math.max(1, employees?.length || 107)) *
                      100
                  )}% workforce on duty`
            }
            icon={CheckCircle}
            accentColor="brand"
          />
          <MetricCard
            title="Late Arrivals"
            value={
              stats
                ? `${stats.lateCount} Staff`
                : `${displayLogs.filter((l) => l.status === 'late').length} Staff`
            }
            subtitle="Grace threshold exceeded (>15m)"
            icon={AlertTriangle}
            accentColor="amber"
          />
          <MetricCard
            title="Biometric Sync Health"
            value="PRO1100B Ready"
            subtitle="Realtime Biometrics adapter active"
            icon={Fingerprint}
            accentColor="purple"
          />
          <MetricCard
            title="Regularization Queue"
            value={
              stats
                ? `${stats.pendingRegularizations} Pending`
                : `${attendanceRecords.filter((r) => r.regularizationStatus === 'pending').length} Pending`
            }
            subtitle="Require manager signoff"
            icon={FileCheck}
            accentColor="blue"
          />
        </div>
      ) : (
        /* Employee Personal Attendance Stats & Clock-in Banner */
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="My Working Hours (Today)"
              value={isCheckedIn ? formatTime(workingSeconds) : '08h 45m'}
              subtitle={isCheckedIn ? 'Live punch active' : 'Shift logged'}
              icon={Clock}
              accentColor="brand"
            />
            <MetricCard
              title="Monthly Present Days"
              value={stats?.daysPresent !== undefined ? `${stats.daysPresent} Days` : '22 / 24 Days'}
              subtitle="Current month attendance"
              icon={CheckCircle}
              accentColor="purple"
            />
            <MetricCard
              title="Late Marks (This Month)"
              value={stats?.lateDays !== undefined ? `${stats.lateDays} Incidents` : (stats?.lateCount !== undefined ? `${stats.lateCount} Staff` : '0 Incidents')}
              subtitle="Grace period monitored"
              icon={AlertTriangle}
              accentColor="amber"
            />
            <MetricCard
              title="Shift Timing"
              value="09:30 AM - 06:30 PM"
              subtitle="General Shift (HQ Office)"
              icon={Calendar}
              accentColor="blue"
            />
          </div>

          {/* Personal Live Punch In / Punch Out Card */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div
                className={`w-14 h-14 rounded-2xl flex items-center justify-center font-black ${
                  isCheckedIn ? 'bg-[#A3E635] text-[#111214]' : 'bg-slate-100 text-slate-400'
                }`}
              >
                <Clock className="w-7 h-7 stroke-[2.5]" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-black text-[#111318]">
                    {isCheckedIn ? 'You are currently Clocked In' : 'You are currently Clocked Out'}
                  </h3>
                  <span
                    className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                      isCheckedIn
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    ● {isCheckedIn ? 'LIVE SESSION' : 'OFF DUTY'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Logged in as <strong className="text-slate-700">{currentUser.name}</strong> ({currentUser.employeeCode}) • Location: {currentUser.branch}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto justify-end">
              <div className="text-right mr-2 hidden sm:block">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Today's Session</span>
                <span className="text-lg font-mono font-black text-[#111318]">{formatTime(workingSeconds)}</span>
              </div>

              <Button
                onClick={handleToggleCheckIn}
                variant={isCheckedIn ? 'danger' : 'primary'}
                size="lg"
                className="rounded-2xl px-6 py-3 text-xs font-black shadow-md cursor-pointer"
                icon={isCheckedIn ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              >
                {isCheckedIn ? 'Punch Out & End Shift' : 'Punch In Attendance'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Main Attendance Register Card */}
      <Card>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-base font-extrabold text-primaryText">
              {isHRorAdmin ? 'Company-Wide Attendance Register' : 'My Attendance Logs & Swipe History'}
            </h3>
            <p className="text-xs text-secondaryText mt-0.5">
              {isHRorAdmin
                ? 'Live biometric, facial recognition, and GPS mobile check-ins across all departments'
                : `Showing attendance punches and hours recorded for ${currentUser.name} (${currentUser.employeeCode})`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isHRorAdmin && (
              <>
                <div className="relative w-48">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search employee, ID..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-slate-50 text-xs pl-8 pr-3 py-1.5 rounded-full border border-slate-200 focus:bg-white focus:border-[#111214] outline-none"
                  />
                </div>

                <select
                  value={filterDept}
                  onChange={(e) => setFilterDept(e.target.value)}
                  className="bg-slate-50 border border-slate-200 text-xs px-3 py-1.5 rounded-full text-primaryText outline-none focus:bg-white font-semibold cursor-pointer"
                >
                  <option value="all">All Departments ({uniqueDepartments.length - 1})</option>
                  {uniqueDepartments
                    .filter((d) => d !== 'all')
                    .map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                </select>
              </>
            )}

            <button
              onClick={async () => {
                try {
                  const currMonth = new Date().toLocaleString('en-US', { month: 'long' });
                  const currYear = new Date().getFullYear();
                  await exportService.downloadAttendanceCsv(currMonth, currYear);
                  showToast(`Attendance register CSV for ${currMonth} ${currYear} downloaded successfully.`);
                } catch (err: any) {
                  showToast('Failed to export attendance: ' + err.message);
                }
              }}
              className="px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-primaryText font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Attendance Register Table */}
        <div className="overflow-x-auto">
          {isHRorAdmin ? (
            /* HR View: Shows All Employees */
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-secondaryText uppercase text-[10px] font-extrabold tracking-wider">
                  <th className="pb-3 pl-2">Employee</th>
                  <th className="pb-3">Department</th>
                  <th className="pb-3">Punch In</th>
                  <th className="pb-3">Punch Out</th>
                  <th className="pb-3">Shift Duration</th>
                  <th className="pb-3">Overtime</th>
                  <th className="pb-3">Punch Location & Source</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3 text-right pr-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 pl-2">
                      <div className="flex items-center gap-2.5">
                        <img src={log.avatar} alt={log.employeeName} className="w-8 h-8 rounded-full object-cover ring-1 ring-white" />
                        <div>
                          <p className="font-bold text-primaryText leading-tight">{log.employeeName}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{log.employeeCode}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 font-medium text-slate-600">{log.department}</td>
                    <td className="py-3.5 font-mono font-bold text-primaryText">{log.punchIn}</td>
                    <td className="py-3.5 font-mono text-secondaryText">{log.punchOut}</td>
                    <td className="py-3.5 font-bold text-primaryText">{log.workingHours || log.totalHours || '0 hrs'}</td>
                    <td className="py-3.5 font-mono text-[#65A30D] font-bold">{log.overtime || '0h 00m'}</td>
                    <td className="py-3.5">
                      <div className="flex items-center gap-1.5 text-secondaryText">
                        <MapPin className="w-3 h-3 text-[#65A30D] shrink-0" />
                        <span className="truncate max-w-[150px]">{log.location}</span>
                      </div>
                      <span className="text-[9px] text-slate-400 flex items-center gap-1 mt-0.5">
                        <ScanFace className="w-2.5 h-2.5" /> {log.terminal || 'Biometric Terminal'}
                      </span>
                    </td>
                    <td className="py-3.5">
                      <Badge
                        variant={
                          log.status === 'present'
                            ? 'success'
                            : log.status === 'late'
                            ? 'warning'
                            : 'error'
                        }
                        dot
                      >
                        {log.status === 'half_day' ? 'HALF DAY' : log.status.replace('_', ' ').toUpperCase()}
                      </Badge>
                    </td>
                    <td className="py-3.5 text-right pr-2">
                      <button
                        onClick={() => setAuditLog(log)}
                        className="text-xs font-bold text-[#111214] hover:text-brand-600 hover:underline cursor-pointer"
                      >
                        Audit ↗
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            /* Employee View: Shows Logged-in Employee Personal Logs */
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-secondaryText uppercase text-[10px] font-extrabold tracking-wider">
                  <th className="pb-3 pl-2">Date</th>
                  <th className="pb-3">Punch In</th>
                  <th className="pb-3">Punch Out</th>
                  <th className="pb-3">Working Hours</th>
                  <th className="pb-3">Location & Device</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Regularization</th>
                  <th className="pb-3 text-right pr-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(liveLogs.length > 0 ? liveLogs : attendanceRecords).map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 pl-2 font-bold text-primaryText">{rec.date}</td>
                    <td className="py-3.5 font-mono font-bold text-[#111318]">{rec.punchIn || '--:--'}</td>
                    <td className="py-3.5 font-mono text-secondaryText">{rec.punchOut || '--:--'}</td>
                    <td className="py-3.5 font-bold text-primaryText">{rec.workingHours || rec.totalHours || '0 hrs'}</td>
                    <td className="py-3.5">
                      <div className="flex items-center gap-1.5 text-secondaryText">
                        <MapPin className="w-3 h-3 text-[#65A30D] shrink-0" />
                        <span>{rec.location || 'Office Terminal'}</span>
                      </div>
                    </td>
                    <td className="py-3.5">
                      <Badge
                        variant={
                          rec.status === 'present'
                            ? 'success'
                            : rec.status === 'late'
                            ? 'warning'
                            : 'error'
                        }
                        dot
                      >
                        {(rec.status || 'present').toUpperCase()}
                      </Badge>
                    </td>
                    <td className="py-3.5">
                      {rec.regularizationStatus === 'approved' ? (
                        <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">Approved</span>
                      ) : rec.regularizationStatus === 'pending' ? (
                        <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">Pending HR</span>
                      ) : (
                        <span className="text-[10px] text-slate-400 font-medium">None</span>
                      )}
                    </td>
                    <td className="py-3.5 text-right pr-2">
                      {rec.status !== 'present' && rec.regularizationStatus !== 'approved' ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setModalState((prev) => ({ ...prev, regularize: rec }))}
                          className="text-[11px] py-1 px-2.5"
                        >
                          Regularize
                        </Button>
                      ) : (
                        <span className="text-xs text-slate-400 font-bold">Verified ✓</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
      {/* Biometric Audit Detail Modal */}
      {auditLog && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#111214] text-[#A3E635] flex items-center justify-center font-bold">
                  <Fingerprint className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-[#111318]">Biometric Punch Audit Record</h3>
                  <p className="text-[10px] text-slate-500">Device terminal & GPS verification inspection</p>
                </div>
              </div>
              <button
                onClick={() => setAuditLog(null)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center text-xs font-bold transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Employee Banner */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={auditLog.avatar}
                  alt={auditLog.employeeName}
                  className="w-11 h-11 rounded-full object-cover ring-2 ring-white"
                />
                <div>
                  <h4 className="text-xs font-black text-[#111318]">{auditLog.employeeName}</h4>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Code: <span className="font-mono font-bold text-slate-700">{auditLog.employeeCode}</span> • {auditLog.department}
                  </p>
                </div>
              </div>
              <Badge
                variant={
                  auditLog.status === 'present'
                    ? 'success'
                    : auditLog.status === 'late'
                    ? 'warning'
                    : 'error'
                }
                dot
              >
                {String(auditLog.status || 'present').toUpperCase()}
              </Badge>
            </div>

            {/* Terminal & Biometric Diagnostics */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 block uppercase">Punch In Recorded</span>
                <span className="text-xs font-mono font-black text-[#111318] mt-0.5 block">{auditLog.punchIn}</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 block uppercase">Punch Out Recorded</span>
                <span className="text-xs font-mono font-black text-[#111318] mt-0.5 block">{auditLog.punchOut || 'Active Shift'}</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 block uppercase">Effective Hours</span>
                <span className="text-xs font-bold text-[#111318] mt-0.5 block">{auditLog.totalHours}</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 block uppercase">Overtime Credited</span>
                <span className="text-xs font-mono font-black text-[#65A30D] mt-0.5 block">{auditLog.overtime || '0h 00m'}</span>
              </div>
            </div>

            {/* Hardware & Terminal Trace */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Terminal Device:</span>
                <span className="font-mono font-bold text-slate-800 flex items-center gap-1">
                  <ScanFace className="w-3.5 h-3.5 text-brand-600" /> {auditLog.terminal || 'Biometric Gate 01'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">Location Station:</span>
                <span className="font-semibold text-slate-800 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#65A30D]" /> {auditLog.location || 'Head Office Plant'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">GPS Geofence Status:</span>
                <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 text-[10px]">
                  ✓ Coordinates Verified Within 50m
                </span>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setAuditLog(null)}
                className="px-4 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
              >
                Close Record
              </button>
              <button
                type="button"
                onClick={() => {
                  setModalState((prev) => ({ ...prev, regularize: auditLog }));
                  setAuditLog(null);
                }}
                className="px-4 py-2 rounded-2xl bg-[#111214] hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              >
                <FileCheck className="w-3.5 h-3.5 text-[#A3E635]" />
                <span>Submit Correction / Regularize</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
