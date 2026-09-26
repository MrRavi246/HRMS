import React, { useState } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  CalendarCheck,
  Plus,
  CheckCircle2,
  XCircle,
  Calendar,
  Clock,
  Search,
  Filter,
  Check,
  X,
  Users,
  AlertTriangle,
  FileText,
  BarChart2,
  ChevronDown,
  Building,
  UserCheck,
  Palmtree,
  ShieldCheck,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';

export const LeaveView: React.FC = () => {
  const {
    currentUser,
    leaveBalances,
    leaveRequests,
    approveLeaveRequest,
    managerApproveLeave,
    hrApproveLeave,
    rejectLeaveRequest,
    setModalState,
    activeRole,
    employees,
    showToast,
  } = useHRMS();

  const isHRorAdmin = activeRole !== 'employee';
  const [activeSubTab, setActiveSubTab] = useState<'applications' | 'roster' | 'matrix' | 'holidays'>('applications');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState(
    activeRole === 'department_manager' && currentUser.department ? currentUser.department : 'all'
  );
  const [selectedStatus, setSelectedStatus] = useState('all');

  // Filter requests: if employee, ONLY show requests for current user!
  const filteredRequests = leaveRequests.filter((req) => {
    if (!isHRorAdmin) {
      return req.employeeId === currentUser.employeeCode || req.employeeName === currentUser.name;
    }
    const matchesSearch =
      req.employeeName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      req.employeeId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      req.type.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDept = selectedDept === 'all' || req.department === selectedDept;
    const matchesStatus =
      selectedStatus === 'all' ||
      req.status === selectedStatus ||
      (selectedStatus === 'pending' && (req.status === 'pending_manager' || req.status === 'pending_hr' || req.status === 'pending'));
    return matchesSearch && matchesDept && matchesStatus;
  });

  const pendingLeaves = leaveRequests.filter(
    (r) => r.status === 'pending_manager' || r.status === 'pending_hr' || r.status === 'pending'
  );

  // Active leaves count per department for conflict warning
  const deptActiveCounts = leaveRequests.reduce((acc: Record<string, number>, r) => {
    if (r.status === 'approved' || r.status === 'pending_manager' || r.status === 'pending_hr') {
      const dept = r.department || 'General';
      acc[dept] = (acc[dept] || 0) + 1;
    }
    return acc;
  }, {});

  const todayStr = new Date().toISOString().split('T')[0];
  const onLeaveTodayList = leaveRequests.filter((r) => {
    if (r.status !== 'approved') return false;
    return (r.startDate <= todayStr && r.endDate >= todayStr) || r.appliedOn === todayStr;
  });
  const onLeaveCount = onLeaveTodayList.length;
  const totalStaffCount = employees?.length || 107;
  const onLeavePercent = ((onLeaveCount / totalStaffCount) * 100).toFixed(1);

  const upcomingHolidays = [
    { date: '02 Oct 2026', name: 'Gandhi Jayanti', type: 'National Holiday', day: 'Friday' },
    { date: '20 Oct 2026', name: 'Dussehra (Vijayadashami)', type: 'Gazetted Holiday', day: 'Tuesday' },
    { date: '08 Nov 2026', name: 'Diwali (Deepavali)', type: 'National Holiday', day: 'Sunday' },
    { date: '25 Dec 2026', name: 'Christmas Day', type: 'Gazetted Holiday', day: 'Friday' },
  ];

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* 1. Top KPI Summary */}
      {isHRorAdmin ? (
        /* HR Organization Summary */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            title="On Leave Today"
            value={`${onLeaveCount} ${onLeaveCount === 1 ? 'Staff' : 'Staff'}`}
            subtitle={`${onLeavePercent}% of active workforce (${totalStaffCount} total)`}
            icon={Palmtree}
            accentColor="amber"
          />
          <MetricCard
            title="Pending Approvals"
            value={`${pendingLeaves.length} Requests`}
            subtitle="Manager & HR Queue"
            icon={Clock}
            accentColor="brand"
          />
          <MetricCard
            title="Monthly Accrual Rate"
            value="1.5 Days / mo"
            subtitle="Cumulative rollover rule"
            icon={CheckCircle2}
            accentColor="purple"
          />
          <MetricCard
            title="Upcoming Public Holiday"
            value="02 Oct 2026"
            subtitle="Gandhi Jayanti (Friday)"
            icon={Calendar}
            accentColor="blue"
          />
        </div>
      ) : (
        /* Employee Personal Leave Balances (Single 1.5 Leave Rule) */
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="Available Leave"
              value={`${leaveBalances[0]?.remaining ?? 10.5} Days`}
              subtitle={`Of ${leaveBalances[0]?.accruedYTD ?? 13.5} accrued days YTD`}
              icon={CalendarCheck}
              accentColor="brand"
            />
            <MetricCard
              title="Monthly Accrual"
              value="1.5 Days / mo"
              subtitle="Unused quota rolls over & accumulates"
              icon={CheckCircle2}
              accentColor="purple"
            />
            <MetricCard
              title="Leaves Taken"
              value={`${leaveBalances[0]?.used ?? 3} Days`}
              subtitle="Approved time-off this year"
              icon={Palmtree}
              accentColor="blue"
            />
            <MetricCard
              title="Pending Approvals"
              value={`${leaveBalances[0]?.pending ?? 0} Days`}
              subtitle="In manager & HR review pipeline"
              icon={Clock}
              accentColor="amber"
            />
          </div>

          {/* Quick Apply Banner */}
          <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-2xl bg-[#111214] text-white flex items-center justify-center font-black">
                <CalendarCheck className="w-5 h-5 text-[#A3E635]" />
              </div>
              <div>
                <h4 className="text-sm font-black text-[#111318]">Need time off work?</h4>
                <p className="text-xs text-slate-500">Apply for leave (Max 3 days per application • 1.5 days/mo accrual) • Reviewed by Dept Manager then authorized by HR</p>
              </div>
            </div>
            <Button
              onClick={() => setModalState((prev) => ({ ...prev, applyLeave: true }))}
              variant="primary"
              size="sm"
              icon={<Plus className="w-4 h-4" />}
              className="rounded-2xl px-5 py-2.5 text-xs font-black shadow-sm shrink-0 cursor-pointer"
            >
              Apply For Leave
            </Button>
          </div>
        </div>
      )}

      {/* 2. Main Leave Content */}
      <Card>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-base font-extrabold text-primaryText">
              {isHRorAdmin ? 'Leave Applications & Approval Pipeline' : 'My Leave Applications & Status'}
            </h3>
            <p className="text-xs text-secondaryText mt-0.5">
              {isHRorAdmin
                ? 'Review employee time-off requests across Department Manager and HR approval stages'
                : `Showing leave applications and balance history for ${currentUser.name} (${currentUser.employeeCode})`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isHRorAdmin ? (
              <>
                <div className="relative w-48">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search employee..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-slate-50 text-xs pl-8 pr-3 py-1.5 rounded-full border border-slate-200 focus:bg-white focus:border-[#111214] outline-none"
                  />
                </div>

                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="bg-slate-50 border border-slate-200 text-xs px-3 py-1.5 rounded-full text-primaryText outline-none font-medium"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">All Pending</option>
                  <option value="pending_manager">Stage 1: Pending Dept Manager</option>
                  <option value="pending_hr">Stage 2: Pending HR Sign-Off</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </>
            ) : (
              <Button
                size="sm"
                variant="primary"
                onClick={() => setModalState((prev) => ({ ...prev, applyLeave: true }))}
                icon={<Plus className="w-3.5 h-3.5" />}
                className="text-xs"
              >
                New Leave Application
              </Button>
            )}
          </div>
        </div>

        {/* Requests Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-secondaryText uppercase text-[10px] font-extrabold tracking-wider">
                {isHRorAdmin && <th className="pb-3 pl-2">Employee</th>}
                <th className={`pb-3 ${!isHRorAdmin ? 'pl-2' : ''}`}>Leave Type</th>
                <th className="pb-3">Duration</th>
                <th className="pb-3">Days</th>
                <th className="pb-3">Reason</th>
                <th className="pb-3">Applied On</th>
                <th className="pb-3">Approval Stage</th>
                <th className="pb-3">Status</th>
                {isHRorAdmin && <th className="pb-3 text-right pr-2">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRequests.map((req) => (
                <tr key={req.id} className="hover:bg-slate-50/70 transition-colors">
                  {isHRorAdmin && (
                    <td className="py-3.5 pl-2">
                      <div className="flex items-center gap-2.5">
                        <img src={req.avatar} alt={req.employeeName} className="w-8 h-8 rounded-full object-cover ring-1 ring-white" />
                        <div>
                          <p className="font-bold text-primaryText leading-tight">{req.employeeName}</p>
                          <div className="flex items-center gap-1.5">
                            <p className="text-[10px] text-slate-400 font-mono">{req.employeeId} • {req.department}</p>
                            {req.phone && <span className="text-[10px] text-emerald-600 font-medium">📞 {req.phone}</span>}
                            {deptActiveCounts[req.department] > 1 && (
                              <span className="px-1.5 py-0.2 text-[9px] font-bold text-amber-700 bg-amber-50 rounded border border-amber-200" title={`${deptActiveCounts[req.department]} active leaves in ${req.department}`}>
                                ⚠️ ${deptActiveCounts[req.department]} in dept
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                  )}
                  <td className={`py-3.5 font-bold text-primaryText ${!isHRorAdmin ? 'pl-2' : ''}`}>
                    {req.type}
                  </td>
                  <td className="py-3.5 font-mono text-primaryText">{req.startDate} to {req.endDate}</td>
                  <td className="py-3.5 font-bold font-mono text-primaryText">{req.days} d</td>
                  <td className="py-3.5 text-slate-600 max-w-xs truncate italic">"{req.reason}"</td>
                  <td className="py-3.5 font-mono text-secondaryText">{req.appliedOn}</td>
                  
                  {/* Approval Stage Column */}
                  <td className="py-3.5">
                    {req.status === 'pending_manager' || req.status === 'pending' ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200/60">
                        <Clock className="w-3 h-3" /> Stage 1: Dept Manager Review
                      </span>
                    ) : req.status === 'pending_hr' ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md border border-sky-200/60">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Stage 2: Forwarded to HR
                      </span>
                    ) : req.status === 'approved' ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/60">
                        <ShieldCheck className="w-3 h-3 text-emerald-600" /> Complete (HR Approved)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200/60">
                        <XCircle className="w-3 h-3 text-rose-600" /> Declined
                      </span>
                    )}
                  </td>

                  {/* Status Badge */}
                  <td className="py-3.5">
                    <Badge
                      variant={
                        req.status === 'approved'
                          ? 'success'
                          : req.status === 'pending_hr'
                          ? 'info'
                          : req.status === 'pending_manager' || req.status === 'pending'
                          ? 'warning'
                          : 'error'
                      }
                      dot
                    >
                      {req.status === 'pending_manager'
                        ? 'PENDING MGR'
                        : req.status === 'pending_hr'
                        ? 'PENDING HR'
                        : req.status.toUpperCase()}
                    </Badge>
                  </td>

                  {/* Multi-Stage Action Column */}
                  {isHRorAdmin && (
                    <td className="py-3.5 text-right pr-2">
                      {req.status === 'pending_manager' || req.status === 'pending' ? (
                        activeRole === 'super_admin' ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => hrApproveLeave(req.id)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition-colors flex items-center gap-1 cursor-pointer shadow-xs"
                              title="Direct Approve (Super Admin One-Click Override)"
                            >
                              <Check className="w-3 h-3 stroke-[3]" />
                              <span>Direct Approve</span>
                            </button>
                            <button
                              onClick={() => managerApproveLeave(req.id)}
                              className="px-2.5 py-1 rounded-lg bg-[#111214] hover:bg-slate-800 text-[#A3E635] font-bold text-[11px] transition-colors flex items-center gap-1 cursor-pointer shadow-xs"
                              title="Approve as Manager and forward to HR"
                            >
                              <Check className="w-3 h-3" />
                              <span>Pass to HR</span>
                            </button>
                            <button
                              onClick={() => rejectLeaveRequest(req.id)}
                              className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] border border-rose-200 transition-colors flex items-center gap-1 cursor-pointer"
                              title="Reject leave application"
                            >
                              <X className="w-3 h-3" />
                              <span>Reject</span>
                            </button>
                          </div>
                        ) : activeRole === 'department_manager' ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => managerApproveLeave(req.id)}
                              className="px-2.5 py-1 rounded-lg bg-[#111214] hover:bg-slate-800 text-[#A3E635] font-bold text-[11px] transition-colors flex items-center gap-1 cursor-pointer shadow-xs"
                              title="Department Manager Approve and forward to HR"
                            >
                              <Check className="w-3 h-3 stroke-[3]" />
                              <span>Forward to HR</span>
                            </button>
                            <button
                              onClick={() => rejectLeaveRequest(req.id)}
                              className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] border border-rose-200 transition-colors flex items-center gap-1 cursor-pointer"
                              title="Reject leave application"
                            >
                              <X className="w-3 h-3" />
                              <span>Reject</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] font-medium text-slate-400 italic">
                            Awaiting Dept Mgr
                          </span>
                        )
                      ) : req.status === 'pending_hr' ? (
                        activeRole === 'hr_manager' || activeRole === 'super_admin' ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => hrApproveLeave(req.id)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition-colors flex items-center gap-1 cursor-pointer shadow-xs"
                              title="HR Final Approval"
                            >
                              <Check className="w-3 h-3 stroke-[3]" />
                              <span>HR Approve</span>
                            </button>
                            <button
                              onClick={() => rejectLeaveRequest(req.id)}
                              className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] border border-rose-200 transition-colors flex items-center gap-1 cursor-pointer"
                              title="Reject leave application"
                            >
                              <X className="w-3 h-3" />
                              <span>Reject</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md border border-sky-200/60 flex items-center justify-end gap-1">
                            <Check className="w-3 h-3 text-sky-600" />
                            <span>Approved by You (With HR)</span>
                          </span>
                        )
                      ) : req.status === 'approved' ? (
                        <div className="flex items-center justify-end gap-2">
                          <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Approved</span>
                          </span>
                          {activeRole === 'super_admin' && (
                            <button
                              onClick={() => {
                                if (window.confirm('Revoke this approved leave? Quota will be refunded back to the employee.')) {
                                  rejectLeaveRequest(req.id, 'Revoked by Super Admin');
                                }
                              }}
                              className="px-2 py-0.5 rounded text-[10px] font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 cursor-pointer transition-colors"
                              title="Revoke and refund leave days"
                            >
                              Revoke
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] font-semibold text-rose-600">
                          Rejected
                        </span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>

          {filteredRequests.length === 0 && (
            <div className="text-center py-10 text-slate-400 text-xs">
              <CalendarCheck className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              No leave requests found.
            </div>
          )}
        </div>
      </Card>

      {/* 3. Official Company Holidays Schedule */}
      <Card>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-black text-primaryText">2026 Company Holiday Calendar</h3>
            <p className="text-xs text-secondaryText">Mandatory statutory and gazetted enterprise holidays</p>
          </div>
          <Badge variant="purple">4 Upcoming</Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {upcomingHolidays.map((h) => (
            <div key={h.name} className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase">{h.type}</span>
                <h4 className="text-xs font-bold text-[#111318] mt-0.5">{h.name}</h4>
              </div>
              <div className="mt-3 pt-2 border-t border-slate-200/60 flex items-center justify-between text-xs font-mono font-bold text-slate-700">
                <span>{h.date}</span>
                <span className="text-[11px] text-[#65A30D]">{h.day}</span>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
