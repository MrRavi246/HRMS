import React, { useState, useEffect, useMemo } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  Users,
  UserCheck,
  UserX,
  Clock,
  CalendarCheck,
  CreditCard,
  Briefcase,
  TrendingUp,
  ArrowUpRight,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  XCircle,
  FileText,
  Sparkles,
  Search,
  Filter,
  Mail,
  Phone,
  MapPin,
  Building,
  ShieldCheck,
  UserPlus,
  RefreshCw,
  GitFork,
  Lock,
  Key,
  Smartphone,
} from 'lucide-react';
import { MetricCard } from '../common/MetricCard';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { employeeService, BackendEmployee } from '../../services/api';
import { MASTER_EMPLOYEES } from '../../data/masterEmployees';
import { ManageUserRoleModal } from '../modals/ManageUserRoleModal';

import { getEmployeesUnderManager, getColleaguesForEmployee, normalizeDeptName, canViewEmployeeProfile } from '../../utils/employeeScoping';

export const AdminDashboard: React.FC = () => {
  const {
    currentUser,
    activeRole,
    leaveRequests,
    approveLeaveRequest,
    rejectLeaveRequest,
    attendanceRecords,
    candidates,
    setActiveTab,
    setModalState,
    showToast,
    viewEmployeeDetail,
  } = useHRMS();

  const [activeSubTab, setActiveSubTab] = useState<'directory' | 'overview'>('directory');
  const [employees, setEmployees] = useState<BackendEmployee[]>(MASTER_EMPLOYEES);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [selectedUserForRole, setSelectedUserForRole] = useState<any | null>(null);
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);

  // Role-based scope filter
  // Dept Manager defaults to 'my_team' (employees under manager)
  // Employee defaults to 'my_colleagues' (department colleagues)
  // HR/Super Admin defaults to 'all' (all 107 enterprise employees)
  const [viewScope, setViewScope] = useState<'my_team' | 'my_colleagues' | 'all'>(
    activeRole === 'department_manager'
      ? 'my_team'
      : activeRole === 'employee'
      ? 'my_colleagues'
      : 'all'
  );

  const fetchEmployees = async () => {
    setIsLoading(true);
    try {
      const res = await employeeService.getEmployees({
        department: selectedDept !== 'all' ? selectedDept : undefined,
        status: selectedStatus !== 'all' ? selectedStatus : undefined,
        search: searchQuery || undefined,
      });
      if (res.success && Array.isArray(res.data) && res.data.length > 0) {
        setEmployees(res.data);
      } else {
        setEmployees(MASTER_EMPLOYEES);
      }
    } catch (err) {
      console.warn('Backend API error or offline, fallback to master employee dataset', err);
      setEmployees(MASTER_EMPLOYEES);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, [selectedDept, selectedStatus]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchEmployees();
  };

  const pendingLeaves = leaveRequests.filter(
    (r) => r.status === 'pending_manager' || r.status === 'pending_hr' || r.status === 'pending'
  );

  const departments = [
    'all',
    'ACCOUNT',
    'DISPATCH',
    'HR _ADMIN',
    'IT',
    'MANAGEMENT',
    'NPD',
    'PRODUCTION',
    'PURCHASE',
    'QC_QA',
    'SALES_MARKETING',
    'STORE',
  ];

  // Derive scoped employees based on active role
  const teamEmployees = getEmployeesUnderManager(employees, currentUser);
  const colleagueEmployees = getColleaguesForEmployee(employees, currentUser, true);

  const baseEmployees = useMemo(() => {
    if (activeRole === 'department_manager' && viewScope === 'my_team') {
      return teamEmployees.length > 0 ? teamEmployees : employees;
    }
    if (activeRole === 'employee' && viewScope === 'my_colleagues') {
      return colleagueEmployees.length > 0 ? colleagueEmployees : employees;
    }
    return employees;
  }, [activeRole, viewScope, employees, teamEmployees, colleagueEmployees]);

  const filteredEmployees = baseEmployees.filter((emp) => {
    const matchesDept = selectedDept === 'all' || emp.department === selectedDept;
    const matchesStatus = selectedStatus === 'all' || emp.status === selectedStatus;
    const s = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !s ||
      emp.name.toLowerCase().includes(s) ||
      emp.employee_code.toLowerCase().includes(s) ||
      emp.designation.toLowerCase().includes(s) ||
      emp.department.toLowerCase().includes(s) ||
      emp.email.toLowerCase().includes(s) ||
      emp.branch.toLowerCase().includes(s);
    return matchesDept && matchesStatus && matchesSearch;
  });

  const presentCount =
    attendanceRecords.filter((r) => r.status === 'present').length ||
    Math.round((baseEmployees.length || 107) * 0.95);
  const totalStaff = baseEmployees.length || 107;
  const attendancePercent = Math.round((presentCount / Math.max(totalStaff, 1)) * 100);
  const activeDeptCount = departments.filter((d) => d !== 'all').length;

  const headerMeta = useMemo(() => {
    if (activeRole === 'super_admin' || activeRole === 'hr_manager') {
      return {
        title: 'Enterprise Workforce & HR Operations',
        badge: `${employees.length} Active Employees`,
        subtitle: 'Centralized directory, company departments, live attendance tracking, and HR approvals',
      };
    }
    if (activeRole === 'department_manager') {
      return {
        title:
          viewScope === 'my_team'
            ? `${currentUser.department || 'Department'} Squad Roster`
            : 'Enterprise Staff Directory',
        badge:
          viewScope === 'my_team'
            ? `${teamEmployees.length} Direct Reports`
            : `${employees.length} Personnel`,
        subtitle:
          viewScope === 'my_team'
            ? `Direct reports and employees managed under ${currentUser.name} in ${currentUser.department || 'department'}`
            : 'Company-wide staff directory and contact details',
      };
    }
    return {
      title:
        viewScope === 'my_colleagues'
          ? `My Department Colleagues`
          : 'Company Colleagues & Directory',
      badge:
        viewScope === 'my_colleagues'
          ? `${colleagueEmployees.length} Teammates`
          : `${employees.length} Personnel`,
      subtitle:
        viewScope === 'my_colleagues'
          ? `Teammates in ${currentUser.department || 'your department'} • View colleagues, desk contacts, and roles`
          : 'Company contacts and peer directory across all branches',
    };
  }, [activeRole, viewScope, employees.length, teamEmployees.length, colleagueEmployees.length, currentUser]);

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* 1. Header & Page Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-black text-primaryText tracking-tight">
              {headerMeta.title}
            </h2>
            <span
              className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              {headerMeta.badge}
            </span>
          </div>
          <p className="text-xs text-secondaryText mt-0.5">{headerMeta.subtitle}</p>
        </div>

        {/* View Switcher Tabs / Scope Switcher */}
        <div className="flex items-center p-1 bg-slate-100 rounded-2xl shrink-0">
          {activeRole === 'department_manager' ? (
            <>
              <button
                onClick={() => {
                  setViewScope('my_team');
                  setActiveSubTab('directory');
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  viewScope === 'my_team'
                    ? 'bg-white text-[#111214] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                My Department Team ({teamEmployees.length})
              </button>
              <button
                onClick={() => {
                  setViewScope('all');
                  setActiveSubTab('directory');
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  viewScope === 'all'
                    ? 'bg-white text-[#111214] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                All Company ({employees.length})
              </button>
            </>
          ) : activeRole === 'employee' ? (
            <>
              <button
                onClick={() => {
                  setViewScope('my_colleagues');
                  setActiveSubTab('directory');
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  viewScope === 'my_colleagues'
                    ? 'bg-white text-[#111214] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                My Department ({colleagueEmployees.length})
              </button>
              <button
                onClick={() => {
                  setViewScope('all');
                  setActiveSubTab('directory');
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  viewScope === 'all'
                    ? 'bg-white text-[#111214] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                All Colleagues ({employees.length})
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setActiveSubTab('directory')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  activeSubTab === 'directory'
                    ? 'bg-white text-[#111214] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                All Employees Directory
              </button>
              <button
                onClick={() => setActiveSubTab('overview')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  activeSubTab === 'overview'
                    ? 'bg-white text-[#111214] shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Operations & Approvals
              </button>
              <button
                onClick={() => setActiveTab('hierarchy')}
                className="px-4 py-2 rounded-xl text-xs font-bold transition-all text-slate-500 hover:text-slate-900 flex items-center gap-1.5"
                title="View full organization hierarchy tree"
              >
                <GitFork className="w-3.5 h-3.5 text-[#65A30D]" />
                <span>Hierarchy Tree ↗</span>
              </button>
              {(activeRole === 'super_admin' || activeRole === 'hr_manager') && (
                <button
                  onClick={() => setModalState((prev) => ({ ...prev, addEmployee: true }))}
                  className="px-3.5 py-2 rounded-xl text-xs font-black bg-[#111214] text-[#A3E635] hover:bg-slate-800 flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95"
                  title="Add employee via UI form or bulk Excel upload"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>+ Add Employee</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* 2. Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Total Workforce"
          value={`${totalStaff} Staff`}
          subtitle="100% active contracts"
          icon={Users}
          trend={{ value: '100%', isPositive: true }}
          accentColor="brand"
        />
        <MetricCard
          title="Present Today"
          value={`${presentCount} / ${totalStaff}`}
          subtitle={`${attendancePercent}% attendance rate`}
          icon={UserCheck}
          badge="Verified"
          accentColor="brand"
        />
        <MetricCard
          title="Pending Approvals"
          value={`${pendingLeaves.length} Requests`}
          subtitle="Leave & Regularizations"
          icon={CalendarCheck}
          accentColor="amber"
        />
        <MetricCard
          title="Active Departments"
          value={`${activeDeptCount} Units`}
          subtitle="HQ & 5 Regional Branches"
          icon={Building}
          accentColor="purple"
        />
      </div>

      {/* 3. Main Body */}
      {activeSubTab === 'directory' ? (
        <div className="space-y-5">
          {/* Filter & Search Bar */}
          <div className="bg-white p-4 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <form onSubmit={handleSearch} className="flex-1 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search employees by name, code (e.g. 12, 8, 2002), department or designation..."
                className="w-full bg-slate-50 text-xs pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 focus:bg-white focus:border-[#111214] outline-none font-medium transition-all"
              />
            </form>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="bg-slate-50 text-xs py-2.5 px-3 rounded-2xl border border-slate-200 text-[#111214] font-semibold outline-none cursor-pointer"
              >
                <option value="all">All Departments ({departments.length - 1})</option>
                {departments.filter(d => d !== 'all').map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <Button
                variant="outline"
                size="sm"
                onClick={fetchEmployees}
                className="text-xs shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 mr-1 ${isLoading ? 'animate-spin' : ''}`} /> Refresh
              </Button>

              {(activeRole === 'super_admin' || activeRole === 'hr_manager') && (
                <button
                  onClick={() => setModalState((prev) => ({ ...prev, addEmployee: true }))}
                  className="py-2 px-3.5 rounded-2xl bg-[#111214] hover:bg-slate-800 text-white font-extrabold text-xs flex items-center gap-1.5 shadow-sm transition-all active:scale-[0.98] shrink-0 cursor-pointer"
                  title="Add employee via UI form or bulk Excel upload"
                >
                  <UserPlus className="w-3.5 h-3.5 text-[#A3E635]" />
                  <span>+ Add Employee</span>
                </button>
              )}
            </div>
          </div>

          {/* Employee Directory Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredEmployees.map((emp) => (
              <div
                key={emp.id}
                className="p-5 rounded-3xl bg-white border border-slate-200/80 hover:border-slate-300 hover:shadow-md transition-all flex flex-col justify-between group"
              >
                <div>
                  {/* Top Avatar & Status Badge */}
                  <div className="flex items-start justify-between mb-3.5">
                    <div className="relative">
                      <img
                        src={emp.avatar}
                        alt={emp.name}
                        className="w-13 h-13 rounded-2xl object-cover ring-2 ring-slate-100 shadow-xs"
                      />
                      <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-2 ring-white" title="Active Account" />
                    </div>
                    <span className="text-[10px] font-mono font-black bg-slate-100 text-slate-700 px-2.5 py-1 rounded-xl">
                      {emp.employee_code}
                    </span>
                  </div>

                  {/* Name & Title */}
                  <div>
                    <h4 className="text-sm font-black text-[#111318] group-hover:text-brand-600 transition-colors">
                      {emp.name}
                    </h4>
                    <p className="text-xs font-semibold text-slate-500 mt-0.5 truncate">
                      {emp.designation}
                    </p>
                  </div>

                  {/* Department Pill */}
                    <span
                      className="text-[10px] font-bold px-2.5 py-1 rounded-full border"
                      style={{
                        backgroundColor: 'var(--accent-light)',
                        borderColor: 'var(--accent-muted)',
                        color: 'var(--accent)',
                      }}
                    >
                      {emp.department}
                    </span>

                  {/* Key Metadata Details */}
                  <div className="mt-4 pt-3.5 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                    <div className="flex items-center gap-2 text-[11px]">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{emp.email}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px]">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{emp.branch}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px]">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{emp.shift}</span>
                    </div>
                  </div>
                </div>

                {/* Card Footer with View Detail & Rights Buttons */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-400 font-medium">Joined {emp.joining_date}</span>
                  <div className="flex items-center gap-1.5">
                    {(activeRole === 'super_admin' || activeRole === 'hr_manager') && (
                      <button
                        onClick={() => {
                          setSelectedUserForRole({
                            id: (emp as any).userId || (emp as any).user_id || emp.id,
                            name: emp.name,
                            email: emp.email,
                            role: emp.role || 'employee',
                            role_name: emp.role || 'employee',
                            status: emp.status || 'active',
                            avatar: emp.avatar,
                            department: emp.department,
                            designation: emp.designation,
                            employee_code: emp.employee_code,
                          });
                          setIsRoleModalOpen(true);
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-xs font-bold flex items-center gap-1 transition-all shadow-xs cursor-pointer active:scale-95"
                        title={`Manage roles & permissions for ${emp.name}`}
                      >
                        <Key className="w-3.5 h-3.5" />
                        <span>Rights</span>
                      </button>
                    )}
                    {(activeRole === 'super_admin' || activeRole === 'hr_manager') && (
                      <button
                        onClick={async () => {
                          try {
                            const newStatus = !emp.allowMobilePunch;
                            setEmployees((prev) =>
                              prev.map((e) => (e.id === emp.id ? { ...e, allowMobilePunch: newStatus } : e))
                            );
                            await employeeService.updateEmployee(emp.id, { allowMobilePunch: newStatus });
                            showToast(
                              newStatus
                                ? `TopCrane mobile check-in authorized for ${emp.name}`
                                : `TopCrane mobile check-in revoked for ${emp.name}`
                            );
                          } catch (err: any) {
                            showToast(err.message || 'Failed to update mobile permission');
                            fetchEmployees();
                          }
                        }}
                        className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition-all shadow-xs cursor-pointer active:scale-95 ${
                          emp.allowMobilePunch
                            ? 'bg-emerald-50 hover:bg-rose-50 text-emerald-700 hover:text-rose-700 border-emerald-200 hover:border-rose-200'
                            : 'bg-slate-100 hover:bg-emerald-50 text-slate-500 hover:text-emerald-700 border-slate-200 hover:border-emerald-200'
                        }`}
                        title={
                          emp.allowMobilePunch
                            ? `TopCrane mobile check-in is ACTIVE for ${emp.name}. Click to revoke.`
                            : `TopCrane mobile check-in is LOCKED for ${emp.name}. Click to authorize.`
                        }
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        <span>{emp.allowMobilePunch ? 'Mobile: On' : 'Mobile: Off'}</span>
                      </button>
                    )}
                    {canViewEmployeeProfile(currentUser, emp) ? (
                      <button
                        onClick={() => viewEmployeeDetail(emp)}
                        className="px-3 py-1.5 rounded-xl bg-[#111214] text-white hover:bg-brand-600 text-xs font-bold flex items-center gap-1 transition-all shadow-xs group/btn cursor-pointer"
                        title={`View full details of ${emp.name}`}
                      >
                        <span>View Detail</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover/btn:translate-x-0.5 transition-transform" />
                      </button>
                    ) : (
                      <span className="text-[10px] font-bold text-slate-400 bg-slate-50 px-2 py-1 rounded-md border border-slate-100 flex items-center gap-1">
                        <Lock className="w-3 h-3 text-slate-400" />
                        <span>Confidential</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {filteredEmployees.length === 0 && !isLoading && (
            <div className="text-center py-12 bg-white rounded-3xl border border-slate-200 p-8">
              <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h4 className="text-sm font-bold text-[#111318]">No employees found</h4>
              <p className="text-xs text-slate-500 mt-1">Try adjusting your search query or department filter.</p>
            </div>
          )}
        </div>
      ) : (
        /* Operations & Approvals View */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Pending Leave Requests */}
          <Card className="lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-primaryText">Pending Leave Approval Queue</h3>
                <p className="text-xs text-secondaryText">Employee time-off requests requiring authorization</p>
              </div>
              <Badge variant="pending" dot>{pendingLeaves.length} Pending</Badge>
            </div>

            {pendingLeaves.length === 0 ? (
              <div className="text-center py-10 text-secondaryText text-xs">
                <CheckCircle2 className="w-8 h-8 text-brand-500 mx-auto mb-2 opacity-80" />
                All pending leave and regularization requests have been cleared!
              </div>
            ) : (
              <div className="space-y-3">
                {pendingLeaves.map((req) => (
                  <div
                    key={req.id}
                    className="p-4 rounded-2xl bg-slate-50/80 border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={req.avatar}
                        alt={req.employeeName}
                        className="w-10 h-10 rounded-2xl object-cover ring-2 ring-white"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-bold text-primaryText">{req.employeeName}</p>
                          <Badge variant="info" className="text-[10px] py-0">{req.department}</Badge>
                        </div>
                        <p className="text-[11px] text-secondaryText mt-0.5">
                          {req.type} ({req.days} days: {req.startDate} to {req.endDate})
                        </p>
                        <p className="text-[11px] text-slate-500 italic mt-0.5">"{req.reason}"</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => approveLeaveRequest(req.id)}
                        className="text-xs py-1 px-3 bg-brand-600"
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => rejectLeaveRequest(req.id)}
                        className="text-xs py-1 px-3"
                      >
                        Reject
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Quick HR Fast Actions */}
          <Card className="flex flex-col justify-between">
            <div>
              <h3 className="text-base font-bold text-primaryText mb-1">HR Fast Actions</h3>
              <p className="text-xs text-secondaryText mb-4">Administrative controls</p>

              <div className="space-y-2.5">
                <button
                  onClick={() => setModalState((prev) => ({ ...prev, applyLeave: true }))}
                  className="w-full p-3 rounded-2xl bg-slate-50 hover:bg-slate-100/80 border border-slate-100 flex items-center justify-between text-xs font-semibold text-primaryText transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <CalendarCheck className="w-4 h-4 text-brand-600" />
                    <span>Record Employee Leave</span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-secondaryText" />
                </button>

                <button
                  onClick={() => setModalState((prev) => ({ ...prev, createTask: true }))}
                  className="w-full p-3 rounded-2xl bg-slate-50 hover:bg-slate-100/80 border border-slate-100 flex items-center justify-between text-xs font-semibold text-primaryText transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <Briefcase className="w-4 h-4 text-accent-700" />
                    <span>Assign Team Deliverable</span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-secondaryText" />
                </button>

                <button
                  onClick={() => setActiveTab('payroll')}
                  className="w-full p-3 rounded-2xl bg-slate-50 hover:bg-slate-100/80 border border-slate-100 flex items-center justify-between text-xs font-semibold text-primaryText transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <CreditCard className="w-4 h-4 text-amber-600" />
                    <span>Run Monthly Payroll Cycle</span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-secondaryText" />
                </button>

                <button
                  onClick={() => setActiveTab('ai_insights')}
                  className="w-full p-3 rounded-2xl bg-accent-50/60 hover:bg-accent-100/80 border border-accent-200/50 flex items-center justify-between text-xs font-semibold text-accent-800 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="w-4 h-4 text-accent-600" />
                    <span>Run AI Attrition Risk Scan</span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-accent-600" />
                </button>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs text-secondaryText mt-4">
              <p className="font-semibold text-primaryText">Statutory Compliance Status</p>
              <p className="text-[11px] mt-0.5">PF & ESIC Challan filing for August 2026 completed • TDS reports ready.</p>
            </div>
          </Card>
        </div>
      )}

      {/* Role & Permissions Assignment Modal */}
      <ManageUserRoleModal
        isOpen={isRoleModalOpen}
        onClose={() => {
          setIsRoleModalOpen(false);
          setSelectedUserForRole(null);
        }}
        user={selectedUserForRole}
        onSuccess={(updatedUser) => {
          setEmployees((prev) =>
            prev.map((e) => {
              const matches = (e as any).userId === updatedUser.id || (e as any).user_id === updatedUser.id || e.id === updatedUser.id || e.email === updatedUser.email;
              if (matches) {
                return {
                  ...e,
                  role: updatedUser.role_name,
                };
              }
              return e;
            })
          );
        }}
      />
    </div>
  );
};
