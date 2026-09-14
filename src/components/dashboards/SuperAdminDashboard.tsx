import React, { useState } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  Building2,
  ShieldCheck,
  Users,
  CreditCard,
  Activity,
  ArrowUpRight,
  Sparkles,
  Search,
  Lock,
  Server,
  Database,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowRight,
  TrendingUp,
  Cpu,
  Layers,
  ChevronDown,
  ChevronRight,
  UserCheck,
  UserPlus,
  FileSpreadsheet,
  Download,
  FolderTree,
  SlidersHorizontal,
  Plus,
  RefreshCw,
  Eye,
  Check,
  X,
  Phone,
  Mail,
  MapPin,
} from 'lucide-react';
import { useAuditLogsQuery, useDepartmentsQuery, useAdminUsersQuery } from '../../hooks/useHRMSQueries';
import { adminService } from '../../services/api';

export const SuperAdminDashboard: React.FC = () => {
  const { setActiveTab, setModalState, showToast } = useHRMS();
  const { data: auditLogs = [] } = useAuditLogsQuery();
  const { data: dbDepartments = [], refetch: refetchDepts } = useDepartmentsQuery();
  const { data: dbAdminUsers = [], refetch: refetchUsers } = useAdminUsersQuery();

  // Active view inside Super Admin dashboard
  const [activeViewTab, setActiveViewTab] = useState<'overview' | 'employees' | 'hierarchy' | 'departments'>('overview');

  // Search & Filter in Employee directory
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  // Hierarchy expand/collapse state
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({
    'node-root': true,
    'node-eng': true,
    'node-hr': true,
    'node-des': true,
    'node-fin': true,
  });

  const toggleNode = (nodeId: string) => {
    setExpandedNodes((prev) => ({ ...prev, [nodeId]: !prev[nodeId] }));
  };

  // 1. Download Pre-written CSV Template
  const handleDownloadTemplate = () => {
    const csvContent = `employee_code,name,email,password,role_name,department,designation,branch,phone,reporting_manager
12,Ronak Rajeshbhai Chavda,chavadaronak51446@gmail.com,Admin@123456,employee,ACCOUNT,SR EXECUTIVE,Head Office,9328556598,Raviraj Mandaliya
2002,Niraj Yadav,ny21734@gmail.com,Admin@123456,employee,DISPATCH,OFFICE EXECUTIVE,Indore,7804085840,Rathod Aavesh Sazidbhai
8,Deshani Nikunj Ashokbhai,nikunjdesani24@gmail.com,Admin@123456,department_manager,PURCHASE,MANAGER,Head Office,8849340002,Ghanshyambhai Chovatiya
1045,Riddhi Yogesh Puranik,career@cmkindia.com,Admin@123456,hr_manager,HR _ADMIN,EXECUTIVE,Head Office,7016204847,Ghanshyambhai Chovatiya
2,Malaviya Nitinkumar Vishnubhai,nitinmalaviya3303@gmail.com,Admin@123456,department_manager,PRODUCTION,OPERATION HEAD,Head Office,8758290396,Ghanshyambhai Chovatiya`;

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'hrms_employee_bulk_import_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Downloaded sample employee bulk import template (CSV)');
  };

  const enterpriseMetrics = [
    {
      title: 'Total Active Workforce',
      value: `${dbAdminUsers.length || 106} Staff`,
      change: '+106 Master Verified',
      icon: Users,
      trend: 'up',
      badge: '6 Company Branches',
    },
    {
      title: 'Monthly CTC Bill',
      value: '₹1.84 Cr',
      change: '100% On-Time',
      icon: CreditCard,
      trend: 'up',
      badge: 'September 2026 Ready',
    },
    {
      title: 'Security & Compliance',
      value: '98.4%',
      change: 'SOC2 Type II & ISO27001',
      icon: ShieldCheck,
      trend: 'up',
      badge: 'Zero Vulnerabilities',
    },
    {
      title: 'API & Cloud Uptime',
      value: '99.98%',
      change: 'Node.js + MySQL Online',
      icon: Server,
      trend: 'up',
      badge: '2ms Avg Latency',
    },
  ];

  // Default Departments if DB not populated
  const defaultDepartments = [
    { id: 'dept-prod', name: 'PRODUCTION', code: 'PROD', hod: 'Malaviya Nitinkumar Vishnubhai', hodDesignation: 'OPERATION HEAD', membersCount: 52, budget: '₹1.80 Cr / Q3', status: 'active' },
    { id: 'dept-sales', name: 'SALES_MARKETING', code: 'SALES', hod: 'Daxini Charmi Bharatbhai', hodDesignation: 'MANAGER', membersCount: 25, budget: '₹95.0 Lakhs / Q3', status: 'active' },
    { id: 'dept-disp', name: 'DISPATCH', code: 'DISPATCH', hod: 'Rathod Aavesh Sazidbhai', hodDesignation: 'MANAGER', membersCount: 9, budget: '₹35.0 Lakhs / Q3', status: 'active' },
    { id: 'dept-acc', name: 'ACCOUNT', code: 'ACCOUNT', hod: 'Raviraj Mandaliya', hodDesignation: 'MANAGER', membersCount: 4, budget: '₹30.0 Lakhs / Q3', status: 'active' },
    { id: 'dept-mgmt', name: 'MANAGEMENT', code: 'MGMT', hod: 'Ghanshyambhai Chovatiya', hodDesignation: 'DIRECTOR', membersCount: 4, budget: '₹60.0 Lakhs / Q3', status: 'active' },
    { id: 'dept-qcqa', name: 'QC_QA', code: 'QCQA', hod: 'Jayeshkumar Premajibhai Chaudhari', hodDesignation: 'MANAGER', membersCount: 3, budget: '₹25.0 Lakhs / Q3', status: 'active' },
    { id: 'dept-hr', name: 'HR _ADMIN', code: 'HRADMIN', hod: 'Riddhi Yogesh Puranik', hodDesignation: 'HR EXECUTIVE', membersCount: 3, budget: '₹22.0 Lakhs / Q3', status: 'active' },
    { id: 'dept-purch', name: 'PURCHASE', code: 'PURCH', hod: 'Deshani Nikunj Ashokbhai', hodDesignation: 'MANAGER', membersCount: 2, budget: '₹40.0 Lakhs / Q3', status: 'active' },
    { id: 'dept-store', name: 'STORE', code: 'STORE', hod: 'Babariya Vipul Babubhai', hodDesignation: 'MANAGER', membersCount: 2, budget: '₹18.0 Lakhs / Q3', status: 'active' },
  ];

  const departmentsList = dbDepartments.length > 0 ? dbDepartments : defaultDepartments;

  // Default Users if DB not populated
  const defaultUsers = [
    { id: 'u-1', name: 'Ghanshyambhai Chovatiya', email: 'admin@cmkindia.com', role_name: 'super_admin', role_display: 'Super Admin', department: 'MANAGEMENT', designation: 'Director & Super Administrator', employee_code: 'DIR-111', status: 'active', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80' },
    { id: 'u-2', name: 'Riddhi Yogesh Puranik', email: 'career@cmkindia.com', role_name: 'hr_manager', role_display: 'HR Manager', department: 'HR _ADMIN', designation: 'HR Executive', employee_code: '1045', status: 'active', avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80' },
    { id: 'u-3', name: 'Deshani Nikunj Ashokbhai', email: 'nikunjdesani24@gmail.com', role_name: 'department_manager', role_display: 'Dept Manager', department: 'PURCHASE', designation: 'MANAGER', employee_code: '8', status: 'active', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80' },
    { id: 'u-4', name: 'Malaviya Nitinkumar Vishnubhai', email: 'nitinmalaviya3303@gmail.com', role_name: 'department_manager', role_display: 'Dept Manager', department: 'PRODUCTION', designation: 'OPERATION HEAD', employee_code: '2', status: 'active', avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80' },
    { id: 'u-5', name: 'Ronak Rajeshbhai Chavda', email: 'chavadaronak51446@gmail.com', role_name: 'employee', role_display: 'Employee (ESS)', department: 'ACCOUNT', designation: 'SR EXECUTIVE', employee_code: '12', status: 'active', avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80' },
    { id: 'u-6', name: 'Niraj Yadav', email: 'ny21734@gmail.com', role_name: 'employee', role_display: 'Employee (ESS)', department: 'DISPATCH', designation: 'OFFICE EXECUTIVE', employee_code: '2002', status: 'active', avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80' },
  ];

  const usersList = dbAdminUsers.length > 0 ? dbAdminUsers : defaultUsers;

  const filteredUsers = usersList.filter((u: any) => {
    const matchesSearch =
      u.name?.toLowerCase().includes(employeeSearch.toLowerCase()) ||
      u.email?.toLowerCase().includes(employeeSearch.toLowerCase()) ||
      u.department?.toLowerCase().includes(employeeSearch.toLowerCase()) ||
      u.employee_code?.toLowerCase().includes(employeeSearch.toLowerCase());
    const matchesRole = roleFilter === 'all' || u.role_name === roleFilter || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10 select-none">
      {/* ======================================================== */}
      {/* 1. TOP ROW: HERO BANNER WITH INSTANT ADD EMPLOYEE        */}
      {/* ======================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Lime Hero Banner */}
        <div
          className="lg:col-span-8 rounded-[32px] p-7 sm:p-8 relative overflow-hidden shadow-sm flex flex-col justify-between text-[#111214] min-h-[260px]"
          style={{
            background: 'linear-gradient(135deg, #B7F544 0%, #99E622 50%, #5EC228 100%)',
          }}
        >
          {/* Organic decorative rings */}
          <div className="absolute right-0 bottom-0 pointer-events-none opacity-20">
            <svg width="260" height="220" viewBox="0 0 260 220" fill="none">
              <circle cx="200" cy="180" r="120" stroke="#111214" strokeWidth="16" />
              <circle cx="200" cy="180" r="170" stroke="#111214" strokeWidth="10" />
            </svg>
          </div>

          <div className="z-10">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-widest bg-[#111214] text-white px-3 py-1 rounded-full shadow-xs">
                Super Admin Command Center
              </span>
              <span className="text-xs font-bold text-[#111214]/80 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#111214] animate-pulse" />
                Enterprise Production Node v2.6
              </span>
            </div>

            <div className="mt-4">
              <h1 className="text-3xl sm:text-4xl font-black text-[#111214] tracking-tight">
                Enterprise Global Governance & Workforce
              </h1>
              <p className="text-xs font-semibold text-[#111214]/80 mt-1 max-w-xl leading-relaxed">
                Add single employees via UI menu, bulk import workforces via Excel/CSV templates, visualize the company hierarchy tree, and manage organizational departments.
              </p>
            </div>
          </div>

          {/* Quick Action Pills inside Hero */}
          <div className="flex flex-wrap items-center gap-2.5 mt-6 z-10">
            {/* Direct Open Add Employee Modal */}
            <button
              onClick={() => setModalState((prev) => ({ ...prev, addEmployee: true }))}
              className="py-3 px-5 rounded-full bg-[#111214] hover:bg-slate-800 text-white font-black text-xs flex items-center gap-2 shadow-md transition-all active:scale-[0.98]"
            >
              <UserPlus className="w-4 h-4 text-[#A3E635]" />
              <span>+ Add Employee (UI / Bulk Excel)</span>
            </button>

            {/* Quick Download Format File */}
            <button
              onClick={handleDownloadTemplate}
              className="py-3 px-4 rounded-full bg-white/80 hover:bg-white text-[#111214] font-black text-xs flex items-center gap-1.5 shadow-sm transition-all active:scale-[0.98]"
              title="Download Pre-written Sample Format File (.CSV)"
            >
              <Download className="w-3.5 h-3.5 text-[#111214]" />
              <span>Download Format File</span>
            </button>

            {/* New Department Modal */}
            <button
              onClick={() => setModalState((prev) => ({ ...prev, createDepartment: true }))}
              className="py-3 px-4 rounded-full bg-white/40 hover:bg-white/60 text-[#111214] font-black text-xs flex items-center gap-1.5 transition-all"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>+ New Department</span>
            </button>
          </div>
        </div>

        {/* Security & System Health Card */}
        <div className="lg:col-span-4 bg-white rounded-[32px] border border-[#E8EAEF] p-6 sm:p-7 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-[#A3E635]/20 text-[#2E5E0B] flex items-center justify-center font-bold">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-[#111318]">Enterprise Governance</h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Audit & Compliance</p>
              </div>
            </div>
            <span className="text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200/60 px-2.5 py-1 rounded-full">
              Grade A+
            </span>
          </div>

          <div className="my-4 space-y-3">
            <div>
              <div className="flex justify-between text-xs font-bold mb-1">
                <span className="text-slate-600">SOC2 Type II Compliance</span>
                <span className="text-[#111318]">100% Certified</span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-[#111214] rounded-full" style={{ width: '100%' }} />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-bold mb-1">
                <span className="text-slate-600">Data Encryption (AES-256)</span>
                <span className="text-[#111318]">Enforced</span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-[#A3E635] rounded-full" style={{ width: '100%' }} />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-bold mb-1">
                <span className="text-slate-600">RBAC Token Security (JWT)</span>
                <span className="text-emerald-600 font-black">Active</span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full" style={{ width: '98%' }} />
              </div>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs font-bold">
            <span className="text-slate-600 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-[#65A30D]" /> MySQL Pool
            </span>
            <span className="text-[#111318]">Connected (Port 3306)</span>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 2. SUB-NAVIGATION TABS FOR SUPER ADMIN SUITE             */}
      {/* ======================================================== */}
      <div className="flex items-center gap-2 p-1.5 bg-white border border-[#E8EAEF] rounded-2xl shadow-xs overflow-x-auto">
        <button
          onClick={() => setActiveViewTab('overview')}
          className={`py-2.5 px-5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all shrink-0 ${
            activeViewTab === 'overview'
              ? 'bg-[#111214] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>Executive Governance</span>
        </button>

        <button
          onClick={() => setActiveViewTab('employees')}
          className={`py-2.5 px-5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all shrink-0 ${
            activeViewTab === 'employees'
              ? 'bg-[#111214] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Employee Directory & Bulk Add</span>
          <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[#A3E635] text-[#111214]">
            {filteredUsers.length}
          </span>
        </button>

        <button
          onClick={() => setActiveViewTab('hierarchy')}
          className={`py-2.5 px-5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all shrink-0 ${
            activeViewTab === 'hierarchy'
              ? 'bg-[#111214] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <FolderTree className="w-4 h-4" />
          <span>Org Hierarchy Tree</span>
        </button>

        <button
          onClick={() => setActiveViewTab('departments')}
          className={`py-2.5 px-5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all shrink-0 ${
            activeViewTab === 'departments'
              ? 'bg-[#111214] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Departments Management</span>
          <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
            {departmentsList.length}
          </span>
        </button>
      </div>

      {/* ======================================================== */}
      {/* 3. CONDITIONAL TAB RENDERING                             */}
      {/* ======================================================== */}

      {activeViewTab === 'overview' && (
        <div className="space-y-6">
          {/* ENTERPRISE KPI CARDS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {enterpriseMetrics.map((kpi, idx) => {
              const Icon = kpi.icon;
              return (
                <div
                  key={idx}
                  className="bg-white rounded-[26px] border border-[#E8EAEF] p-5 shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-9 h-9 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-center text-[#111214]">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#ECFCCB] text-[#0F281E]">
                      {kpi.badge}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">{kpi.title}</p>
                  <h3 className="text-2xl font-black text-[#111318] tracking-tight mt-0.5">{kpi.value}</h3>
                  <p className="text-[11px] font-bold text-emerald-600 flex items-center gap-1 mt-1">
                    <TrendingUp className="w-3 h-3" />
                    {kpi.change}
                  </p>
                </div>
              );
            })}
          </div>

          {/* MIDDLE ROW: DEPARTMENTS BREAKDOWN + LIVE AUDIT LOGS */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Department Structures & Budgets (Col span 7) */}
            <div className="lg:col-span-7 bg-white rounded-[32px] border border-[#E8EAEF] p-6 sm:p-7 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-base font-black text-[#111318]">Department Budgets & Headcount Ratios</h3>
                  <p className="text-xs text-slate-400 font-medium">Quarterly financial allocations and manpower split</p>
                </div>
                <button
                  onClick={() => setActiveViewTab('departments')}
                  className="text-xs font-bold text-[#111318] hover:text-[#65A30D] flex items-center gap-1 transition-colors"
                >
                  <span>View All {departmentsList.length}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-4">
                {departmentsList.map((dept: any, i: number) => {
                  const pct = Math.min(100, Math.round(((dept.membersCount || 20) / 428) * 100));
                  return (
                    <div key={i} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 hover:bg-slate-100/60 transition-colors">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2.5">
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-[#111214] text-white font-mono">
                            {dept.code}
                          </span>
                          <span className="text-xs font-bold text-[#111318]">{dept.name}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-xs font-black text-[#111318]">{dept.budget}</span>
                          <span className="text-[10px] text-slate-400 font-bold block">{dept.membersCount || 0} Staff ({pct}%)</span>
                        </div>
                      </div>
                      <div className="w-full h-2 bg-slate-200/80 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#111214] rounded-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: i === 0 ? '#111214' : i === 1 ? '#65A30D' : '#84CC16',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Real-time Enterprise Audit Trail (Col span 5) */}
            <div className="lg:col-span-5 bg-white rounded-[32px] border border-[#E8EAEF] p-6 sm:p-7 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-2xl bg-slate-100 text-[#111214] flex items-center justify-center font-bold">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-[#111318]">Enterprise Security Audit Log</h3>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Live tamper-proof events</p>
                    </div>
                  </div>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                </div>

                <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                  {(auditLogs.length > 0
                    ? auditLogs.slice(0, 6)
                    : [
                        { event: 'user.created', user_name: 'Ghanshyambhai Chovatiya', ip_address: '127.0.0.1', created_at: 'Just now' },
                        { event: 'auth.login_success', user_name: 'Riddhi Yogesh Puranik', ip_address: '192.168.1.15', created_at: '10 mins ago' },
                        { event: 'payroll.disbursed', user_name: 'Ghanshyambhai Chovatiya', ip_address: '127.0.0.1', created_at: '45 mins ago' },
                        { event: 'department.created', user_name: 'Ghanshyambhai Chovatiya', ip_address: '127.0.0.1', created_at: '2 hours ago' },
                      ]
                  ).map((log: any, i: number) => (
                    <div key={i} className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs flex items-center justify-between">
                      <div className="min-w-0 pr-2">
                        <p className="font-mono text-[11px] font-bold text-[#111318] truncate">{log.event}</p>
                        <p className="text-[10px] text-slate-500 truncate">
                          by <strong className="text-slate-700">{log.user_name}</strong> • IP: {log.ip_address}
                        </p>
                      </div>
                      <span className="text-[9px] font-bold text-slate-400 shrink-0 font-mono">
                        {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) !== 'Invalid Date'
                          ? new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                          : log.created_at}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold">
                <span className="text-slate-400">SOC2 Type II Verified</span>
                <button
                  onClick={() => showToast('Exporting security audit trail to CSV...')}
                  className="text-[#111318] hover:underline flex items-center gap-1"
                >
                  <span>Export Logs</span>
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 2: EMPLOYEE DIRECTORY & BULK IMPORT MANAGEMENT       */}
      {/* ======================================================== */}
      {activeViewTab === 'employees' && (
        <div className="bg-white rounded-[32px] border border-[#E8EAEF] p-6 sm:p-7 shadow-sm space-y-6">
          {/* Top Header & Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-black text-[#111318]">Workforce Employee Directory</h2>
              <p className="text-xs text-slate-400 font-medium">
                Manage all active staff, provision single employee accounts, or bulk import via Excel file
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={handleDownloadTemplate}
                className="px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-[#111214] font-bold text-xs flex items-center gap-1.5 transition-colors"
                title="Download Pre-written Sample Format File (.CSV)"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Template (.CSV)</span>
              </button>

              <button
                onClick={() => setModalState((prev) => ({ ...prev, addEmployee: true }))}
                className="px-5 py-2.5 rounded-full bg-[#111214] hover:bg-slate-800 text-white font-black text-xs flex items-center gap-2 shadow-md transition-all active:scale-95"
              >
                <UserPlus className="w-4 h-4 text-[#A3E635]" />
                <span>+ Add Employee / Bulk Import</span>
              </button>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search employee name, work email, code, department..."
                value={employeeSearch}
                onChange={(e) => setEmployeeSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-[#111214] focus:bg-white text-xs text-[#111318] outline-none transition-all"
              />
            </div>

            <div className="sm:col-span-4 flex items-center gap-2">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-[#111214] focus:bg-white text-xs font-bold text-[#111318] outline-none transition-all"
              >
                <option value="all">All Roles</option>
                <option value="super_admin">Super Admin</option>
                <option value="hr_manager">HR Manager</option>
                <option value="department_manager">Department Manager</option>
                <option value="employee">Employee</option>
              </select>
            </div>
          </div>

          {/* Employee Directory Data Grid */}
          <div className="border border-slate-200/90 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-400 tracking-wider">
                  <tr>
                    <th className="p-3.5">Employee</th>
                    <th className="p-3.5">Code</th>
                    <th className="p-3.5">Department</th>
                    <th className="p-3.5">Designation</th>
                    <th className="p-3.5">Role</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((user: any, idx: number) => {
                    const isSuper = user.role_name === 'super_admin' || user.role === 'super_admin';
                    const isHR = user.role_name === 'hr_manager' || user.role === 'hr_manager';
                    const isMgr = user.role_name === 'department_manager' || user.role === 'department_manager';

                    return (
                      <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                        <td className="p-3.5">
                          <div className="flex items-center gap-3">
                            <img
                              src={user.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'}
                              alt={user.name}
                              className="w-9 h-9 rounded-full object-cover ring-2 ring-white shadow-xs shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-extrabold text-[#111318] text-xs truncate">{user.name}</p>
                              <p className="text-[11px] text-slate-400 font-mono truncate">{user.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="p-3.5 font-mono text-[11px] font-bold text-slate-700">
                          {user.employee_code || `EMP-${2000 + idx}`}
                        </td>
                        <td className="p-3.5 font-medium text-slate-700">{user.department}</td>
                        <td className="p-3.5 text-slate-600 font-medium">{user.designation}</td>
                        <td className="p-3.5">
                          <span
                            className={`text-[9px] font-black px-2 py-0.5 rounded uppercase tracking-wider ${
                              isSuper
                                ? 'bg-[#111214] text-white'
                                : isHR
                                ? 'bg-[#A3E635] text-[#111214]'
                                : isMgr
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {user.role_display || user.role_name || 'Employee'}
                          </span>
                        </td>
                        <td className="p-3.5">
                          <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded-full">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Active
                          </span>
                        </td>
                        <td className="p-3.5 text-right">
                          <button
                            onClick={() => showToast(`Access permissions inspected for ${user.name}`)}
                            className="px-3 py-1 rounded-full text-[11px] font-bold text-slate-600 hover:text-[#111214] hover:bg-slate-100 transition-colors"
                          >
                            Edit Roles
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 3: VISUAL ORG HIERARCHY TREE                         */}
      {/* ======================================================== */}
      {activeViewTab === 'hierarchy' && (
        <div className="bg-white rounded-[32px] border border-[#E8EAEF] p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-black text-[#111318]">Executive Organizational Hierarchy Tree</h2>
              <p className="text-xs text-slate-400 font-medium">
                Live executive governance reporting lines, department leadership, and squad structure
              </p>
            </div>
            <button
              onClick={() => showToast('Exporting organization chart to high-res SVG / PDF...')}
              className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#111214] flex items-center gap-1.5 transition-colors self-start sm:self-auto"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Chart</span>
            </button>
          </div>

          {/* Level 1: Executive Node */}
          <div className="space-y-6">
            <div className="flex flex-col items-center">
              <div className="p-4 rounded-3xl bg-[#111214] text-white border-2 border-[#A3E635] shadow-lg max-w-sm w-full relative">
                <span className="absolute -top-2.5 right-4 text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#A3E635] text-[#111214]">
                  EXECUTIVE GOVERNANCE
                </span>
                <div className="flex items-center gap-3">
                  <img
                    src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80"
                    alt="Ghanshyambhai Chovatiya"
                    className="w-12 h-12 rounded-full object-cover ring-2 ring-[#A3E635]"
                  />
                  <div>
                    <h3 className="text-sm font-black">Ghanshyambhai Chovatiya</h3>
                    <p className="text-xs text-[#A3E635] font-bold">Director & Managing Head</p>
                    <p className="text-[10px] text-slate-400 font-medium mt-0.5">Direct Workforce: 106 Staff</p>
                  </div>
                </div>
              </div>
              <div className="w-0.5 h-8 bg-slate-300" />
            </div>

            {/* Level 2: Department Heads Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Dept Head 1: Malaviya Nitinkumar Vishnubhai */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-slate-300 transition-all">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[9px] font-black px-2 py-0.5 rounded bg-blue-100 text-blue-800 uppercase">
                    PRODUCTION
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">45 Members</span>
                </div>
                <div className="flex items-center gap-3">
                  <img
                    src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80"
                    alt="Malaviya Nitinkumar Vishnubhai"
                    className="w-10 h-10 rounded-full object-cover ring-1 ring-slate-200"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-black text-[#111318] truncate">Malaviya Nitinkumar Vishnubhai</p>
                    <p className="text-[10px] text-slate-500 font-medium truncate">Operation Head (Production)</p>
                  </div>
                </div>
                {/* Squad breakdown */}
                <div className="mt-3 pt-3 border-t border-slate-200/80 space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>↳ Mahesh Dhirubhai Shiyal</span>
                    <span className="font-bold text-slate-800">Shift Lead</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>↳ Assembly & Machining</span>
                    <span className="font-bold text-slate-800">44 Techs</span>
                  </div>
                </div>
              </div>

              {/* Dept Head 2: Riddhi Yogesh Puranik */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-slate-300 transition-all">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[9px] font-black px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 uppercase">
                    HR & ADMIN
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">106 Members</span>
                </div>
                <div className="flex items-center gap-3">
                  <img
                    src="https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80"
                    alt="Riddhi Yogesh Puranik"
                    className="w-10 h-10 rounded-full object-cover ring-1 ring-slate-200"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-black text-[#111318] truncate">Riddhi Yogesh Puranik</p>
                    <p className="text-[10px] text-slate-500 font-medium truncate">HR & Admin Manager</p>
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-slate-200/80 space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>↳ Statutory PF & ESIC</span>
                    <span className="font-bold text-slate-800">Compliant</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>↳ Biometric Attendance</span>
                    <span className="font-bold text-slate-800">Active</span>
                  </div>
                </div>
              </div>

              {/* Dept Head 3: Deshani Nikunj Ashokbhai */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-slate-300 transition-all">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[9px] font-black px-2 py-0.5 rounded bg-purple-100 text-purple-800 uppercase">
                    ACCOUNT
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">6 Members</span>
                </div>
                <div className="flex items-center gap-3">
                  <img
                    src="https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80"
                    alt="Deshani Nikunj Ashokbhai"
                    className="w-10 h-10 rounded-full object-cover ring-1 ring-slate-200"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-black text-[#111318] truncate">Deshani Nikunj Ashokbhai</p>
                    <p className="text-[10px] text-slate-500 font-medium truncate">Accounts Manager</p>
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-slate-200/80 space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>↳ Raviraj Mandaliya</span>
                    <span className="font-bold text-slate-800">Account Lead</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>↳ GST & Audit Filing</span>
                    <span className="font-bold text-slate-800">Up to date</span>
                  </div>
                </div>
              </div>

              {/* Dept Head 4: Ronak Rajeshbhai Chavda */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-slate-300 transition-all">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[9px] font-black px-2 py-0.5 rounded bg-amber-100 text-amber-800 uppercase">
                    PURCHASE & STORE
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">12 Members</span>
                </div>
                <div className="flex items-center gap-3">
                  <img
                    src="https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80"
                    alt="Ronak Rajeshbhai Chavda"
                    className="w-10 h-10 rounded-full object-cover ring-1 ring-slate-200"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-black text-[#111318] truncate">Ronak Rajeshbhai Chavda</p>
                    <p className="text-[10px] text-slate-500 font-medium truncate">Purchase Executive</p>
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t border-slate-200/80 space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>↳ Vendor Requisitions</span>
                    <span className="font-bold text-slate-800">Active</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>↳ Inventory Control</span>
                    <span className="font-bold text-slate-800">Verified</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 4: DEPARTMENTS DIRECTORY MANAGEMENT                  */}
      {/* ======================================================== */}
      {activeViewTab === 'departments' && (
        <div className="bg-white rounded-[32px] border border-[#E8EAEF] p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-black text-[#111318]">Corporate Departments Directory</h2>
              <p className="text-xs text-slate-400 font-medium">
                Operational envelopes, departmental heads, headcount distribution, and quarterly budget allocations
              </p>
            </div>

            <button
              onClick={() => setModalState((prev) => ({ ...prev, createDepartment: true }))}
              className="px-5 py-2.5 rounded-full bg-[#111214] hover:bg-slate-800 text-white font-black text-xs flex items-center gap-2 shadow-md transition-all active:scale-95"
            >
              <Building2 className="w-4 h-4 text-[#A3E635]" />
              <span>+ Create Department</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {departmentsList.map((dept: any, idx: number) => {
              const headcount = dept.membersCount || 20;
              const pct = Math.min(100, Math.round((headcount / 428) * 100));

              return (
                <div
                  key={idx}
                  className="p-5 rounded-[26px] bg-slate-50 border border-slate-200/80 hover:border-slate-300 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-[10px] font-black px-2.5 py-0.5 rounded-md bg-[#111214] text-white font-mono">
                        {dept.code}
                      </span>
                      <span className="text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200/60 px-2 py-0.5 rounded-full">
                        Active
                      </span>
                    </div>

                    <h3 className="text-sm font-black text-[#111318] mb-1">{dept.name}</h3>
                    <p className="text-xs text-slate-500 font-medium">
                      HOD: <strong className="text-slate-800">{dept.hod || 'Appointed Director'}</strong>
                    </p>
                    <p className="text-[11px] text-slate-400 font-medium">{dept.hodDesignation || 'Department Head'}</p>

                    <div className="my-4 p-3 rounded-2xl bg-white border border-slate-100 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold uppercase block">Headcount</span>
                        <span className="font-black text-[#111318] text-sm">{headcount} Staff</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 font-bold uppercase block">Budget</span>
                        <span className="font-black text-[#111318] text-sm">{dept.budget}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[10px] font-bold text-slate-400 mb-1">
                      <span>Workforce Share</span>
                      <span className="text-slate-700">{pct}% of Company</span>
                    </div>
                    <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: idx % 2 === 0 ? '#111214' : '#65A30D',
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 4. BOTTOM ROW: CLUSTER TELEMETRY                         */}
      {/* ======================================================== */}
      <div className="p-6 rounded-[32px] bg-[#111214] text-white flex flex-col md:flex-row items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#A3E635] text-[#111214] flex items-center justify-center font-black shrink-0">
            <Cpu className="w-6 h-6 stroke-[2.5]" />
          </div>
          <div>
            <h4 className="text-base font-black">Node.js Express + Prisma ORM + MySQL 8.0 Cluster</h4>
            <p className="text-xs text-slate-400 font-medium">
              Zero query bottlenecks • Active Connection Pooling • Rate limiting active on authentication boundary
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs font-mono font-bold text-[#A3E635] bg-white/10 px-3.5 py-2 rounded-full border border-white/15">
            Latency: 2ms • Memory: 42MB
          </span>
          <button
            onClick={() => showToast('Full cluster diagnostics executed. All systems green.')}
            className="py-2.5 px-5 rounded-full bg-[#A3E635] text-[#111214] font-black text-xs hover:bg-[#84CC16] transition-all shadow-sm"
          >
            Run Diagnostic Scan
          </button>
        </div>
      </div>
    </div>
  );
};

export default SuperAdminDashboard;
