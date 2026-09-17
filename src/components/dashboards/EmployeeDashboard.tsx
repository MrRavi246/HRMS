import React, { useState } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  Clock,
  CalendarCheck,
  CreditCard,
  CheckSquare,
  Laptop,
  Receipt,
  FileText,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Sparkles,
  ArrowRight,
  Download,
  Plus,
  Play,
  Square,
  Building,
  User,
  Search,
  Filter,
  Mail,
  Phone,
  MapPin,
  Palmtree,
  Gift,
  Users,
  ShieldCheck,
  XCircle,
  GitFork,
} from 'lucide-react';
import { MetricCard } from '../common/MetricCard';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { normalizeDeptName } from '../../utils/employeeScoping';

export const EmployeeDashboard: React.FC = () => {
  const {
    currentUser,
    isCheckedIn,
    workingSeconds,
    handleToggleCheckIn,
    leaveBalances,
    leaveRequests,
    attendanceRecords,
    payslips,
    assets,
    tasks,
    expenseClaims,
    employees,
    toggleSubtask,
    setModalState,
    showToast,
    setActiveTab,
  } = useHRMS();

  const [dirSearch, setDirSearch] = useState('');
  const [dirDept, setDirDept] = useState('all');
  const [colleagueScope, setColleagueScope] = useState<'my_department' | 'all'>('my_department');

  const myLeaves = leaveRequests.filter(
    (r) => r.employeeId === currentUser.employeeCode || r.employeeName === currentUser.name
  );
  const totalAvailableLeaves = leaveBalances.reduce((sum, b) => sum + b.remaining, 0);
  const myExpenses = expenseClaims.filter((e) => e.submittedBy === currentUser.name);
  const myTasks = tasks.filter((t) => t.assignedTo === currentUser.name);
  const latestPayslip = payslips[0];

  // Dynamic Colleagues Directory for Employee ESS View
  const todayStr = new Date().toISOString().split('T')[0];
  const dynamicColleagues = employees.map((emp, idx) => {
    const onLeave = leaveRequests.some(
      (l) =>
        (l.employeeId === emp.employee_code || l.employeeName === emp.name) &&
        l.status === 'approved' &&
        ((l.startDate <= todayStr && l.endDate >= todayStr) || l.appliedOn === todayStr)
    );
    const isSelf = emp.employee_code === currentUser.employeeCode || emp.name === currentUser.name;
    const status = onLeave ? 'On Leave' : idx % 7 === 5 ? 'Work From Home' : 'In Office';
    return {
      id: emp.id,
      name: isSelf ? `${emp.name} (You)` : emp.name,
      rawName: emp.name,
      employeeCode: emp.employee_code,
      designation: emp.designation,
      department: emp.department,
      email: emp.email,
      phone: emp.phone || '+91 98765 43210',
      location: `${emp.branch || 'Head Office'}${emp.branch === 'Head Office' ? ' (Floor 2)' : ' Branch'}`,
      avatar: emp.avatar,
      status,
      isSelf,
    };
  });

  const uniqueDepts = Array.from(new Set(employees.map((e) => e.department).filter(Boolean))).sort();

  const myDeptCount = dynamicColleagues.filter(
    (c) => normalizeDeptName(c.department) === normalizeDeptName(currentUser.department)
  ).length;

  const filteredColleagues = dynamicColleagues.filter((c) => {
    if (colleagueScope === 'my_department' && currentUser.department) {
      if (normalizeDeptName(c.department) !== normalizeDeptName(currentUser.department)) {
        return false;
      }
    }
    const s = dirSearch.toLowerCase().trim();
    const matchesSearch =
      !s ||
      c.name.toLowerCase().includes(s) ||
      c.designation.toLowerCase().includes(s) ||
      c.email.toLowerCase().includes(s) ||
      c.phone.toLowerCase().includes(s) ||
      c.department.toLowerCase().includes(s) ||
      c.employeeCode.toLowerCase().includes(s);
    const matchesDept = dirDept === 'all' || normalizeDeptName(c.department) === normalizeDeptName(dirDept);
    return matchesSearch && matchesDept;
  });

  const formatTimer = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${hours.toString().padStart(2, '0')}h ${minutes
      .toString()
      .padStart(2, '0')}m ${seconds.toString().padStart(2, '0')}s`;
  };

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* 1. Employee Welcome & Quick Status Banner */}
      <div className="bg-white rounded-3xl border border-border p-6 shadow-soft flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="flex items-center gap-4 z-10">
          <img
            src={currentUser.avatar}
            alt={currentUser.name}
            className="w-16 h-16 rounded-3xl object-cover ring-4 ring-slate-100 border border-slate-200"
          />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-extrabold text-primaryText">{currentUser.name}</h2>
              <Badge variant="purple" className="text-[11px] font-mono">{currentUser.employeeCode}</Badge>
            </div>
            <p className="text-xs text-secondaryText font-medium mt-0.5">
              {currentUser.designation} • {currentUser.department}
            </p>
            <div className="flex items-center gap-3 text-xs text-slate-500 mt-2">
              <span>Manager: <strong className="text-primaryText">{currentUser.reportingManager}</strong></span>
              <span>•</span>
              <span>Shift: <strong className="text-primaryText">09:30 AM - 06:30 PM</strong></span>
            </div>
          </div>
        </div>

        {/* Live Attendance Action Box */}
        <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl flex items-center gap-4 z-10">
          <div>
            <p className="text-[11px] font-bold text-secondaryText uppercase tracking-wider">
              Today's Working Session
            </p>
            <p className="text-xl font-bold text-primaryText font-mono mt-0.5">
              {isCheckedIn ? formatTimer(workingSeconds) : 'Clocked Out'}
            </p>
            <p className="text-[11px] text-brandGreen-600 font-medium">
              {isCheckedIn ? '● Geofence Verified: Bangalore HQ' : 'Ready to begin shift'}
            </p>
          </div>

          <button
            onClick={handleToggleCheckIn}
            className="px-4 py-2 rounded-full font-black text-xs transition-all shadow-xs"
            style={
              isCheckedIn
                ? { backgroundColor: '#DC2626', color: '#FFFFFF' }
                : { backgroundColor: '#A3E635', color: '#111214' }
            }
          >
            {isCheckedIn ? 'Clock Out' : 'Clock In'}
          </button>
        </div>
      </div>

      {/* 2. Personal KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Available Leave Quota"
          value={`${totalAvailableLeaves} Days Left`}
          subtitle="+1.5/mo earned • Cumulative rollover active"
          icon={CalendarCheck}
          accentColor="brand"
        />
        <MetricCard
          title="August Net Pay"
          value="₹1,23,600"
          subtitle="Disbursed on 30 Aug"
          icon={CreditCard}
          accentColor="purple"
        />
        <MetricCard
          title="Active Deliverables"
          value={`${myTasks.length} Tasks`}
          subtitle="Sprint ends in 4 days"
          icon={CheckSquare}
          accentColor="blue"
        />
        <MetricCard
          title="Company Staff On-Duty"
          value="394 Active"
          subtitle="428 Total workforce"
          icon={Users}
          accentColor="amber"
        />
      </div>

      {/* 3. COMPANY-WIDE COLLEAGUES & EMPLOYEE DIRECTORY */}
      <Card>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-[#65A30D]" />
              <h3 className="text-base font-extrabold text-primaryText">
                {colleagueScope === 'my_department' ? 'My Department Colleagues' : 'Company Colleagues & Directory'}
              </h3>
              <span className="text-[10px] font-black bg-[#A3E635] text-[#111214] px-2.5 py-0.5 rounded-full uppercase">
                {filteredColleagues.length} Teammates
              </span>
            </div>
            <p className="text-xs text-secondaryText mt-0.5">
              {colleagueScope === 'my_department'
                ? `Direct teammates in ${currentUser.department || 'your department'} • Check in-office status and desk contacts`
                : 'Browse colleagues across all 107 enterprise personnel and company branches'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Scope Switcher: My Department vs All Colleagues */}
            <div className="flex items-center p-1 bg-slate-100 rounded-2xl shrink-0">
              <button
                type="button"
                onClick={() => {
                  setColleagueScope('my_department');
                  setDirDept('all');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  colleagueScope === 'my_department'
                    ? 'bg-white text-[#111214] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                My Department ({myDeptCount})
              </button>
              <button
                type="button"
                onClick={() => setColleagueScope('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  colleagueScope === 'all'
                    ? 'bg-white text-[#111214] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                All Company ({dynamicColleagues.length})
              </button>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('hierarchy')}
              className="px-3 py-1.5 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 text-[#111214] text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs shrink-0"
              title="View your reporting chain and team hierarchy"
            >
              <GitFork className="w-3.5 h-3.5 text-[#65A30D]" />
              <span>Team Hierarchy Tree ↗</span>
            </button>

            <div className="relative w-52">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search name, code, role..."
                value={dirSearch}
                onChange={(e) => setDirSearch(e.target.value)}
                className="w-full bg-slate-50 text-xs pl-8 pr-3 py-1.5 rounded-full border border-slate-200 focus:bg-white focus:border-[#111214] outline-none"
              />
            </div>

            {colleagueScope === 'all' && (
              <select
                value={dirDept}
                onChange={(e) => setDirDept(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-xs px-3 py-1.5 rounded-full text-primaryText outline-none focus:bg-white"
              >
                <option value="all">All Departments</option>
                {uniqueDepts.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Directory Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredColleagues.map((colleague) => (
            <div
              key={colleague.id}
              className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col justify-between hover:bg-slate-100/70 transition-all group"
            >
              <div className="flex items-start gap-3">
                <img
                  src={colleague.avatar}
                  alt={colleague.name}
                  className="w-11 h-11 rounded-2xl object-cover ring-2 ring-white shadow-2xs"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black text-primaryText truncate">{colleague.name}</h4>
                    <span
                      className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full ${
                        colleague.status === 'In Office'
                          ? 'bg-emerald-50 text-brandGreen-700 border border-emerald-200/60'
                          : colleague.status === 'Work From Home'
                          ? 'bg-blue-50 text-brandBlue-700 border border-blue-200/60'
                          : 'bg-amber-50 text-amber-700 border border-amber-200/60'
                      }`}
                    >
                      ● {colleague.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-secondaryText font-medium truncate mt-0.5">
                    {colleague.designation}
                  </p>
                  <p className="text-[10px] text-slate-400 font-mono">
                    {colleague.employeeCode} • {colleague.department}
                  </p>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-200/60 space-y-1 text-xs text-secondaryText">
                <div className="flex items-center gap-1.5 text-[11px] truncate">
                  <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="truncate">{colleague.email}</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] truncate">
                  <MapPin className="w-3 h-3 text-[#65A30D] shrink-0" />
                  <span className="truncate">{colleague.location}</span>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <button
                  onClick={() => showToast(`Initiating direct chat message with ${colleague.name}`)}
                  className="flex-1 py-1.5 px-3 rounded-full bg-white hover:bg-slate-200 text-primaryText font-bold text-[11px] border border-slate-200 text-center transition-colors"
                >
                  Message
                </button>
                <button
                  onClick={() => showToast(`Dialing corporate extension for ${colleague.name}`)}
                  className="py-1.5 px-3 rounded-full bg-slate-200/80 hover:bg-slate-300 text-primaryText font-bold text-[11px] text-center transition-colors"
                >
                  Call
                </button>
              </div>
            </div>
          ))}

          {filteredColleagues.length === 0 && (
            <div className="col-span-full py-12 text-center text-xs text-slate-400 bg-slate-50 rounded-3xl border border-slate-100">
              <Users className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              <p className="font-bold text-slate-600">No colleagues match your search.</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Try searching by partial name or employee code, or switch to All Company.
              </p>
            </div>
          )}
        </div>
      </Card>

      {/* 4. Tasks & My Assigned Hardware */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sprint Task Board */}
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-extrabold text-primaryText">My Sprint Deliverables</h3>
              <p className="text-xs text-secondaryText">Active sprint checklist and project deliverables</p>
            </div>
            <button
              onClick={() => setModalState((prev) => ({ ...prev, createTask: true }))}
              className="px-3 py-1.5 rounded-full text-white font-bold text-xs flex items-center gap-1 hover:bg-slate-800"
              style={{ backgroundColor: '#111214' }}
            >
              <Plus className="w-3.5 h-3.5 text-[#A3E635]" />
              <span>New Task</span>
            </button>
          </div>

          <div className="space-y-3">
            {myTasks.map((task) => (
              <div
                key={task.id}
                className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-3 hover:bg-slate-100/50 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-bold text-primaryText">{task.title}</h4>
                      <Badge
                        variant={
                          task.priority === 'urgent'
                            ? 'error'
                            : task.priority === 'high'
                            ? 'warning'
                            : 'neutral'
                        }
                        className="text-[10px] py-0 uppercase"
                      >
                        {task.priority}
                      </Badge>
                    </div>
                    <p className="text-xs text-secondaryText mt-1 leading-relaxed">
                      {task.description}
                    </p>
                  </div>
                  <span className="text-[11px] font-mono text-secondaryText shrink-0 bg-white px-2 py-0.5 rounded border border-slate-200">
                    Due: {task.dueDate}
                  </span>
                </div>

                {/* Subtask Checkboxes */}
                <div className="space-y-1.5 pt-2 border-t border-slate-200/60">
                  {task.subtasks.map((st) => (
                    <label
                      key={st.id}
                      className="flex items-center gap-2 text-xs text-primaryText cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={st.done}
                        onChange={() => toggleSubtask(task.id, st.id)}
                        className="w-4 h-4 rounded-md border-slate-300 text-[#111214] focus:ring-[#111214] cursor-pointer"
                      />
                      <span className={st.done ? 'line-through text-slate-400' : ''}>
                        {st.title}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Company Assets Assigned to Me */}
        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Laptop className="w-5 h-5 text-[#65A30D]" />
                <h3 className="text-base font-extrabold text-primaryText">My Allocated Hardware</h3>
              </div>
              <Badge variant="neutral">{assets.length} Devices</Badge>
            </div>
            <p className="text-xs text-secondaryText mb-4">
              Corporate equipment currently in your custody
            </p>

            <div className="space-y-3">
              {assets.map((asset) => (
                <div
                  key={asset.id}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-1 text-xs"
                >
                  <div className="flex justify-between items-center">
                    <p className="font-bold text-primaryText truncate">{asset.name}</p>
                    <Badge variant="success" className="text-[10px] py-0">Active</Badge>
                  </div>
                  <p className="text-[11px] font-mono text-secondaryText">
                    Tag: {asset.assetCode} • S/N: {asset.serialNumber}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Handover: {asset.assignedDate} • Warranty: {asset.warrantyExpiry}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs text-secondaryText mt-4">
            <p className="font-semibold text-primaryText">Need Hardware Service?</p>
            <p className="text-[11px] mt-0.5">Contact IT Helpdesk or raise an asset repair ticket.</p>
          </div>
        </Card>
      </div>

      {/* 5. My Leave Applications & Two-Stage Approval Pipeline */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-lime-50 text-[#65A30D] flex items-center justify-center">
              <CalendarCheck className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-primaryText">My Leave Applications & Accrual</h3>
                <span className="text-[10px] font-black uppercase tracking-wider bg-[#A3E635]/20 text-[#65A30D] px-2 py-0.5 rounded-full">
                  +1.5 Days/Mo Accrual
                </span>
              </div>
              <p className="text-xs text-secondaryText">
                Unused quota rolls over monthly • Approval: Dept Manager → HR Authorization
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('leaves')}
              className="px-3 py-1.5 rounded-full text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              View Full Leave Matrix →
            </button>
            <button
              onClick={() => setModalState((prev) => ({ ...prev, applyLeave: true }))}
              className="px-3.5 py-1.5 rounded-full bg-[#111214] hover:bg-slate-800 text-[#A3E635] font-black text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>+ Apply Leave</span>
            </button>
          </div>
        </div>

        {myLeaves.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-secondaryText uppercase text-[10px] font-extrabold tracking-wider">
                  <th className="pb-2.5">Leave Type</th>
                  <th className="pb-2.5">Duration</th>
                  <th className="pb-2.5">Days</th>
                  <th className="pb-2.5">Reason</th>
                  <th className="pb-2.5">Stage 1 (Dept Mgr)</th>
                  <th className="pb-2.5">Stage 2 (HR)</th>
                  <th className="pb-2.5 text-right">Overall Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myLeaves.map((leave) => (
                  <tr key={leave.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 font-bold text-primaryText">{leave.type}</td>
                    <td className="py-3 font-mono text-secondaryText">{leave.startDate} to {leave.endDate}</td>
                    <td className="py-3 font-bold font-mono text-primaryText">{leave.days} d</td>
                    <td className="py-3 text-secondaryText italic max-w-xs truncate">"{leave.reason}"</td>
                    <td className="py-3">
                      {leave.status === 'approved' || leave.status === 'pending_hr' || leave.managerApprovalStatus === 'approved' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Approved
                        </span>
                      ) : leave.status === 'rejected' && leave.managerApprovalStatus === 'rejected' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                          <XCircle className="w-3 h-3 text-rose-600" /> Declined
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                          <Clock className="w-3 h-3 text-amber-600" /> In Review
                        </span>
                      )}
                    </td>
                    <td className="py-3">
                      {leave.status === 'approved' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                          <ShieldCheck className="w-3 h-3 text-emerald-600" /> Authorized
                        </span>
                      ) : leave.status === 'pending_hr' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md border border-sky-200">
                          <Clock className="w-3 h-3 text-sky-600" /> Pending Sign-off
                        </span>
                      ) : leave.status === 'rejected' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                          <XCircle className="w-3 h-3 text-rose-600" /> Declined
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 bg-slate-50 px-2 py-0.5 rounded-md">
                          Waiting for Mgr
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      <Badge
                        variant={
                          leave.status === 'approved'
                            ? 'success'
                            : leave.status === 'pending_hr'
                            ? 'info'
                            : leave.status === 'pending_manager' || leave.status === 'pending'
                            ? 'warning'
                            : 'error'
                        }
                        dot
                      >
                        {leave.status === 'pending_manager'
                          ? 'PENDING MGR'
                          : leave.status === 'pending_hr'
                          ? 'PENDING HR'
                          : leave.status.toUpperCase()}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#65A30D]" />
              <p className="text-xs text-secondaryText">
                You have not submitted any active leave applications yet. Your balance is accumulating 1.5 days every month.
              </p>
            </div>
            <button
              onClick={() => setModalState((prev) => ({ ...prev, applyLeave: true }))}
              className="text-xs font-bold text-[#65A30D] hover:underline cursor-pointer"
            >
              Apply now →
            </button>
          </div>
        )}
      </Card>

      {/* 6. Expense Claims & Recent Attendance Log */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Attendance Recent History Table */}
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-extrabold text-primaryText">My Recent Punch History</h3>
              <p className="text-xs text-secondaryText">Last 5 recorded check-ins and regularization status</p>
            </div>
            <button
              onClick={() => setModalState((prev) => ({ ...prev, regularize: attendanceRecords[4] }))}
              className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-primaryText font-bold text-xs transition-colors"
            >
              Request Regularization
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-secondaryText uppercase text-[10px] font-extrabold tracking-wider">
                  <th className="pb-2.5">Date</th>
                  <th className="pb-2.5">Clock In</th>
                  <th className="pb-2.5">Clock Out</th>
                  <th className="pb-2.5">Hours</th>
                  <th className="pb-2.5">Status</th>
                  <th className="pb-2.5 text-right">Regularization</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attendanceRecords.slice(0, 5).map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 font-semibold text-primaryText">{rec.date}</td>
                    <td className="py-3 font-mono font-bold text-primaryText">{rec.punchIn}</td>
                    <td className="py-3 font-mono text-secondaryText">{rec.punchOut}</td>
                    <td className="py-3 font-bold text-primaryText">{rec.workingHours}</td>
                    <td className="py-3">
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
                        {rec.status.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="py-3 text-right">
                      {rec.regularizationStatus === 'pending' ? (
                        <Badge variant="pending">Pending Review</Badge>
                      ) : rec.regularizationStatus === 'approved' ? (
                        <Badge variant="success">Regularized</Badge>
                      ) : rec.status === 'absent' || rec.status === 'late' ? (
                        <button
                          onClick={() => setModalState((prev) => ({ ...prev, regularize: rec }))}
                          className="text-[#65A30D] hover:underline font-bold text-[11px]"
                        >
                          Fix Punch
                        </button>
                      ) : (
                        <span className="text-slate-400 text-[11px]">Valid</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* My Expense Claims Tracker */}
        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-[#65A30D]" />
                <h3 className="text-base font-extrabold text-primaryText">My Expenses</h3>
              </div>
              <button
                onClick={() => setModalState((prev) => ({ ...prev, claimExpense: true }))}
                className="px-3 py-1 rounded-full text-white font-bold text-xs hover:bg-slate-800"
                style={{ backgroundColor: '#111214' }}
              >
                + Claim
              </button>
            </div>
            <p className="text-xs text-secondaryText mb-4">
              Track business reimbursements and settlements
            </p>

            <div className="space-y-3">
              {myExpenses.map((exp) => (
                <div
                  key={exp.id}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-bold text-primaryText">{exp.title}</p>
                    <p className="text-[11px] text-secondaryText">{exp.category} • {exp.date}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-primaryText">₹{exp.amount.toLocaleString()}</p>
                    <Badge
                      variant={
                        exp.status === 'paid'
                          ? 'success'
                          : exp.status === 'approved'
                          ? 'info'
                          : 'pending'
                      }
                      className="text-[10px] mt-0.5"
                    >
                      {exp.status.toUpperCase()}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 text-xs text-secondaryText flex justify-between items-center">
            <span>Total Claimed This Month:</span>
            <span className="font-bold text-primaryText">₹7,589</span>
          </div>
        </Card>
      </div>
    </div>
  );
};
