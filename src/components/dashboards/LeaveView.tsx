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
    rejectLeaveRequest,
    setModalState,
    activeRole,
    showToast,
  } = useHRMS();

  const isHRorAdmin = activeRole !== 'employee';
  const [activeSubTab, setActiveSubTab] = useState<'applications' | 'roster' | 'matrix' | 'holidays'>('applications');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');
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
    const matchesStatus = selectedStatus === 'all' || req.status === selectedStatus;
    return matchesSearch && matchesDept && matchesStatus;
  });

  const pendingLeaves = leaveRequests.filter((r) => r.status === 'pending');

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
            value="22 Employees"
            subtitle="5.1% total workforce"
            icon={Palmtree}
            accentColor="amber"
          />
          <MetricCard
            title="Pending Approvals"
            value={`${pendingLeaves.length} Requests`}
            subtitle="Requires manager action"
            icon={Clock}
            accentColor="brand"
          />
          <MetricCard
            title="Avg Monthly Leave Rate"
            value="1.4 Days / emp"
            subtitle="Within healthy threshold"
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
        /* Employee Personal Leave Balances */
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {leaveBalances.map((bal) => (
              <div
                key={bal.type}
                className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col justify-between"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      {bal.name}
                    </span>
                    <h3 className="text-2xl font-black text-[#111318] mt-1 font-mono">
                      {bal.remaining} <span className="text-xs text-slate-400 font-sans font-normal">/ {bal.allocated} Days</span>
                    </h3>
                  </div>
                  <span className="w-8 h-8 rounded-2xl bg-[#A3E635]/20 text-[#3F6212] font-black text-xs flex items-center justify-center">
                    {bal.type}
                  </span>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-medium">
                  <span>Used: {bal.used} days</span>
                  <span>Pending: {bal.pending} days</span>
                </div>
              </div>
            ))}
          </div>

          {/* Quick Apply Banner */}
          <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-2xl bg-[#111214] text-white flex items-center justify-center font-black">
                <CalendarCheck className="w-5 h-5 text-[#A3E635]" />
              </div>
              <div>
                <h4 className="text-sm font-black text-[#111318]">Need time off work?</h4>
                <p className="text-xs text-slate-500">Apply for casual, sick, or planned vacation leaves with 1-click</p>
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
              {isHRorAdmin ? 'Leave Management & Approval Queue' : 'My Leave Applications & Status'}
            </h3>
            <p className="text-xs text-secondaryText mt-0.5">
              {isHRorAdmin
                ? 'Review employee time-off requests, authorize leaves, and monitor department availability'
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
                  className="bg-slate-50 border border-slate-200 text-xs px-3 py-1.5 rounded-full text-primaryText outline-none"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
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
                <th className="pb-3">Start Date</th>
                <th className="pb-3">End Date</th>
                <th className="pb-3">Days</th>
                <th className="pb-3">Reason</th>
                <th className="pb-3">Applied On</th>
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
                          <p className="text-[10px] text-slate-400 font-mono">{req.employeeId}</p>
                        </div>
                      </div>
                    </td>
                  )}
                  <td className={`py-3.5 font-bold text-primaryText ${!isHRorAdmin ? 'pl-2' : ''}`}>
                    {req.type}
                  </td>
                  <td className="py-3.5 font-mono text-primaryText">{req.startDate}</td>
                  <td className="py-3.5 font-mono text-primaryText">{req.endDate}</td>
                  <td className="py-3.5 font-bold font-mono text-primaryText">{req.days} d</td>
                  <td className="py-3.5 text-slate-600 max-w-xs truncate italic">"{req.reason}"</td>
                  <td className="py-3.5 font-mono text-secondaryText">{req.appliedOn}</td>
                  <td className="py-3.5">
                    <Badge
                      variant={
                        req.status === 'approved'
                          ? 'success'
                          : req.status === 'pending'
                          ? 'warning'
                          : 'error'
                      }
                      dot
                    >
                      {req.status.toUpperCase()}
                    </Badge>
                  </td>
                  {isHRorAdmin && (
                    <td className="py-3.5 text-right pr-2">
                      {req.status === 'pending' ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => approveLeaveRequest(req.id)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[11px] border border-emerald-200 transition-colors"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => rejectLeaveRequest(req.id)}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] border border-rose-200 transition-colors"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 font-semibold">Processed</span>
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
