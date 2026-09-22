import React, { useState, useEffect } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  ArrowLeft,
  Search,
  Mail,
  Phone,
  MapPin,
  Briefcase,
  Building,
  Calendar,
  Clock,
  CreditCard,
  CheckCircle2,
  CalendarCheck,
  Award,
  ShieldCheck,
  Download,
  Printer,
  Sparkles,
  User,
  Heart,
  Home,
  FileText,
  Laptop,
  Coins,
  ChevronRight,
  TrendingUp,
  Percent,
  Check,
  AlertCircle,
  Users,
  Sliders,
  Factory,
  Building2,
  Lock,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';
import { getExtendedEmployeeDetails, ExtendedEmployeeDetails } from '../../utils/employeeExtendedData';
import { MASTER_EMPLOYEES } from '../../data/masterEmployees';
import { BackendEmployee, employeeService, assetService } from '../../services/api';
import { IdCardStudio } from '../idcard/IdCardStudio';
import { canViewEmployeeProfile } from '../../utils/employeeScoping';

interface EmployeeDetailViewProps {
  initialEmployeeId?: string;
  onBack?: () => void;
}

export const EmployeeDetailView: React.FC<EmployeeDetailViewProps> = ({ initialEmployeeId, onBack }) => {
  const {
    selectedEmployee,
    setSelectedEmployee,
    setActiveTab,
    employees: contextEmployees,
    showToast,
    setModalState,
    currentUser,
    activeRole,
  } = useHRMS();

  // Active employee resolution with authorization fallback
  const allEmployees = contextEmployees.length > 0 ? contextEmployees : MASTER_EMPLOYEES;
  const currentEmp =
    (selectedEmployee && canViewEmployeeProfile(currentUser, selectedEmployee) ? selectedEmployee : null) ||
    (initialEmployeeId
      ? allEmployees.find(
          (e) =>
            (e.id === initialEmployeeId || e.employee_code === initialEmployeeId) &&
            canViewEmployeeProfile(currentUser, e)
        )
      : null) ||
    allEmployees.find((e) => canViewEmployeeProfile(currentUser, e)) ||
    allEmployees[0];

  const [employee, setEmployee] = useState<BackendEmployee>(currentEmp);
  const [activeTab, setActiveDetailTab] = useState<'salary' | 'personal' | 'statutory' | 'job' | 'timeline' | 'assets' | 'idcard'>('salary');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Sync when selectedEmployee updates
  useEffect(() => {
    if (selectedEmployee) {
      setEmployee(selectedEmployee);
    }
  }, [selectedEmployee]);

  // Fetch live backend details if available
  useEffect(() => {
    if (employee?.id) {
      employeeService.getEmployeeById(employee.id).then((res) => {
        if (res.success && res.data) {
          // preserve avatar & local fields while updating live relations
          setEmployee((prev) => ({
            ...prev,
            ...res.data,
          }));
        }
      }).catch(() => {
        // graceful offline fallback
      });
    }
  }, [employee?.id]);

  const [liveAssets, setLiveAssets] = useState<any[] | null>(null);
  const [isLoadingAssets, setIsLoadingAssets] = useState(false);

  // Fetch live assigned assets from Asset Inventory
  useEffect(() => {
    if (employee?.id) {
      setIsLoadingAssets(true);
      assetService
        .getAssets({ employeeId: employee.id })
        .then((res) => {
          if (res.success && Array.isArray(res.data)) {
            setLiveAssets(res.data);
          }
        })
        .catch(() => {
          // Graceful fallback to static profile assets
        })
        .finally(() => setIsLoadingAssets(false));
    }
  }, [employee?.id]);

  const details: ExtendedEmployeeDetails = getExtendedEmployeeDetails(employee);

  // Only permit searching employees that the viewer is authorized to inspect
  const accessibleEmployees = allEmployees.filter((e) => canViewEmployeeProfile(currentUser, e));

  const searchResults = searchQuery.trim()
    ? accessibleEmployees
        .filter((e) => {
          const q = searchQuery.toLowerCase().trim();
          return (
            e.name.toLowerCase().includes(q) ||
            e.employee_code.toLowerCase().includes(q) ||
            e.department.toLowerCase().includes(q) ||
            e.designation.toLowerCase().includes(q)
          );
        })
        .slice(0, 8)
    : [];

  const handleSelectEmployee = (emp: BackendEmployee) => {
    if (!canViewEmployeeProfile(currentUser, emp)) {
      showToast(`Access Restricted: You are not authorized to view ${emp.name}'s dossier.`);
      return;
    }
    setEmployee(emp);
    setSelectedEmployee(emp);
    setSearchQuery('');
    setIsSearchOpen(false);
    showToast(`Loaded dossier for ${emp.name} (${emp.employee_code})`);
  };

  const handlePrintDossier = () => {
    window.print();
  };

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      setActiveTab(activeRole === 'department_manager' ? 'overview' : 'employees');
    }
  };

  // Authorization Security Screen
  const isAuthorized = canViewEmployeeProfile(currentUser, employee);
  if (!isAuthorized) {
    return (
      <div className="min-h-[480px] flex flex-col items-center justify-center p-8 bg-white rounded-3xl border border-slate-200 text-center select-none shadow-xs">
        <div className="w-16 h-16 rounded-3xl bg-rose-50 border-2 border-rose-200 flex items-center justify-center text-rose-600 mb-4 shadow-sm">
          <Lock className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black text-slate-900 tracking-tight">Confidential Personnel Dossier</h2>
        <p className="text-xs text-slate-500 max-w-md mt-1.5 leading-relaxed">
          {activeRole === 'employee'
            ? "Employee Self-Service (ESS) accounts are restricted from inspecting colleague compensation, statutory documents, and personnel records."
            : "Department Managers may only inspect detailed personnel records for subordinates directly within their departmental squad."}
        </p>
        <div className="mt-6 flex items-center gap-3">
          <button
            onClick={handleBack}
            className="px-5 py-2.5 rounded-2xl bg-[#111214] hover:bg-slate-800 text-white text-xs font-bold transition-all shadow-sm"
          >
            ← Return to Directory
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* 1. TOP UTILITY ACTION BAR */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-4 rounded-3xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={handleBack}
            className="rounded-2xl border-slate-200 text-primaryText hover:bg-slate-50 font-bold"
            icon={<ArrowLeft className="w-4 h-4" />}
          >
            Back to Directory
          </Button>
          <div className="h-4 w-px bg-slate-200 hidden sm:block" />
          <span className="text-xs text-secondaryText font-medium hidden sm:inline">
            Human Resources / Workforce Directory / Employee Profile
          </span>
        </div>

        {/* Quick Employee Search & Switcher Widget */}
        <div className="flex items-center gap-2 relative">
          {activeRole !== 'employee' && (
            <div className="relative w-72 sm:w-80 md:w-96">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsSearchOpen(true);
                }}
                onFocus={() => setIsSearchOpen(true)}
                placeholder="Search employee (Name, Code 12, 8, 2002)..."
                className="w-full bg-slate-50 text-xs pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 focus:bg-white focus:border-[#111214] outline-none font-medium transition-all"
              />

              {/* Live Search Dropdown */}
              {isSearchOpen && searchResults.length > 0 && (
                <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 max-h-80 overflow-y-auto">
                  <div className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 border-b border-slate-100">
                    Select Employee to Inspect
                  </div>
                  {searchResults.map((resEmp) => (
                    <button
                      key={resEmp.id}
                      onClick={() => handleSelectEmployee(resEmp)}
                      className="w-full px-3 py-2.5 hover:bg-slate-50 flex items-center gap-2.5 text-left transition-colors border-b border-slate-50 last:border-0 cursor-pointer"
                    >
                      <img
                        src={resEmp.avatar}
                        alt={resEmp.name}
                        className="w-8 h-8 rounded-full object-cover shrink-0 ring-1 ring-slate-200"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-primaryText truncate">{resEmp.name}</span>
                          <span className="text-[10px] font-mono font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded-md shrink-0">
                            {resEmp.employee_code}
                          </span>
                        </div>
                        <p className="text-[10px] text-secondaryText truncate">{resEmp.designation} • {resEmp.department}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={handlePrintDossier}
            className="rounded-2xl border-slate-200 text-primaryText hover:bg-slate-50 shrink-0 font-bold"
            icon={<Printer className="w-3.5 h-3.5" />}
          >
            Print Dossier
          </Button>
        </div>
      </div>

      {/* 2. HERO PROFILE HEADER CARD (Round profile picture + Core Info) */}
      <div className="relative overflow-hidden rounded-3xl bg-[#111214] bg-gradient-to-r from-[#111214] via-slate-900 to-[#111214] text-white p-6 sm:p-8 shadow-2xl border border-slate-800">
        {/* Background Subtle Tech Accents */}
        <div className="absolute -right-20 -top-20 w-80 h-80 rounded-full bg-brand-500/10 blur-3xl pointer-events-none" />
        <div className="absolute right-40 -bottom-20 w-60 h-60 rounded-full bg-[#A3E635]/10 blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-start gap-6">
          {/* USER PROFILE PICTURE IN ROUND SHAPE */}
          <div className="relative shrink-0">
            <img
              src={details.avatar}
              alt={details.name}
              className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover ring-4 ring-white/20 shadow-2xl bg-slate-800"
            />
            {/* Active Status Beacon */}
            <span
              className="absolute bottom-0 right-0 w-6 h-6 rounded-full bg-[#A3E635] ring-4 ring-[#111214] shadow-md flex items-center justify-center"
              title="Verified Active Employee"
            >
              <Check className="w-3.5 h-3.5 text-[#111214] stroke-[3]" />
            </span>
          </div>

          {/* Core Employee Details Next to Round Avatar */}
          <div className="flex-1 text-center sm:text-left min-w-0">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 mb-2">
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white drop-shadow-xs">
                {details.name}
              </h1>
              <span className="font-mono text-xs font-bold bg-white/10 text-slate-200 px-2.5 py-0.5 rounded-full border border-white/20">
                EMP-{details.employeeCode}
              </span>
              <span className="text-[11px] font-black bg-[#A3E635] text-[#111214] px-2.5 py-0.5 rounded-full uppercase tracking-wider shadow-xs">
                {details.metrics.confirmationStatus}
              </span>
              <span className="text-[11px] font-black bg-white/10 text-white border border-white/20 px-2.5 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1">
                {details.workingSite?.toLowerCase().includes('plant') ? (
                  <Factory className="w-3 h-3 text-[#A3E635]" />
                ) : (
                  <Building2 className="w-3 h-3 text-sky-400" />
                )}
                <span>Site: {details.workingSite || 'Office'}</span>
              </span>
            </div>

            <p className="text-sm font-semibold text-slate-300 flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className="text-[#A3E635] font-bold">{details.designation}</span>
              <span className="text-slate-500">•</span>
              <span className="text-white font-semibold">{details.department}</span>
              <span className="text-slate-500">•</span>
              <span className="text-slate-300">{details.branch}</span>
            </p>

            {/* Meta Badges Row */}
            <div className="mt-4 flex flex-wrap items-center justify-center sm:justify-start gap-x-5 gap-y-2 text-xs text-slate-300">
              <div className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#A3E635]/80 shrink-0" />
                <span className="text-slate-200">{details.email}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#A3E635]/80 shrink-0" />
                <span className="text-slate-200">{details.phone}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#A3E635]/80 shrink-0" />
                <span className="text-slate-200">{details.shift}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#A3E635]/80 shrink-0" />
                <span className="text-slate-200">Reports to: {details.reportingManager}</span>
              </div>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex sm:flex-col gap-2.5 shrink-0 self-center sm:self-start">
            <button
              onClick={() => {
                setModalState((prev) => ({
                  ...prev,
                  viewIdCard: employee,
                }));
              }}
              className="px-4 py-2 rounded-2xl bg-brand-600 text-white font-black text-xs hover:bg-brand-700 transition-all shadow-sm flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Generate ID Card</span>
            </button>
            <button
              onClick={() => {
                setModalState((prev) => ({
                  ...prev,
                  editCompensation: employee,
                }));
              }}
              className="px-4 py-2 rounded-2xl bg-[#A3E635] text-[#111214] font-black text-xs hover:bg-[#bef264] transition-all shadow-sm flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <Sliders className="w-3.5 h-3.5 text-[#111214]" />
              <span>Configure Salary & Site</span>
            </button>
            <button
              onClick={() => {
                setModalState((prev) => ({
                  ...prev,
                  viewPayslip: {
                    month: 'February',
                    year: 2026,
                    basicSalary: details.basicSalary,
                    hra: details.hra,
                    conveyance: details.conveyance,
                    specialAllowance: details.specialAllowance,
                    grossSalary: details.grossSalary,
                    pf: details.pfDeduction,
                    esic: details.esicDeduction,
                    pt: details.ptDeduction,
                    tds: 0,
                    loanEmi: 0,
                    diwaliBonusDeduction: details.diwaliBonusSavings,
                    totalDeductions: details.totalDeductions,
                    netSalary: details.netSalary,
                    paidOn: '2026-02-28',
                  } as any,
                }));
              }}
              className="px-4 py-2 rounded-2xl bg-white text-[#111214] font-black text-xs hover:bg-slate-100 transition-colors shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-brand-600" />
              <span>Latest Payslip</span>
            </button>
            <button
              onClick={() => {
                showToast(`Official verification certificate generated for ${details.name}`);
              }}
              className="px-4 py-2 rounded-2xl bg-white/10 text-white font-bold text-xs hover:bg-white/20 transition-colors border border-white/20 flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#A3E635]" />
              <span>Verify KYC</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. SMALL CARD 4 IN A ROW WITH MORE DETAIL */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* CARD 1: Monthly Gross & Annual CTC */}
        <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Gross Compensation</span>
            <div className="w-8 h-8 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center font-bold">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-primaryText tracking-tight">{details.metrics.monthlyGrossFormatted}</div>
          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-secondaryText font-medium">
            <span>Annual CTC: <strong className="text-primaryText font-bold">{details.metrics.annualCtcFormatted}</strong></span>
            <span className="text-emerald-600 font-bold">In-Hand: {details.metrics.netInHandFormatted}</span>
          </div>
        </div>

        {/* CARD 2: Attendance & Punctuality */}
        <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Attendance Rate</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
              <CalendarCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-primaryText tracking-tight">{details.metrics.attendanceRate}</div>
          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-secondaryText font-medium">
            <span>Payable: <strong className="text-primaryText font-bold">{details.metrics.payableDays}</strong></span>
            <span className="text-indigo-600 font-bold">OT: {details.metrics.overtimeHours}</span>
          </div>
        </div>

        {/* CARD 3: Leave Portfolio Balances */}
        <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Available Leaves</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-primaryText tracking-tight">{details.metrics.leaveBalanceDays} Days</div>
          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-secondaryText font-medium">
            <span>Accrual: <strong className="text-primaryText">1.5 Days / mo</strong></span>
            <span className="text-emerald-600 font-bold">Accumulative</span>
          </div>
        </div>

        {/* CARD 4: Tenure & Milestones */}
        <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Corporate Tenure</span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-primaryText tracking-tight">{details.metrics.tenureYears}</div>
          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-secondaryText font-medium">
            <span>Joined: <strong className="text-primaryText">{details.joiningDate}</strong></span>
            <span className="text-purple-600 font-bold">Confirmed</span>
          </div>
        </div>
      </div>

      {/* 4. DETAIL NAVIGATION TABS */}
      <div className="flex items-center gap-1.5 border-b border-slate-200 pb-1 overflow-x-auto">
        {[
          { id: 'salary', label: 'Salary & Compensation', icon: <Coins className="w-3.5 h-3.5" /> },
          { id: 'personal', label: 'Personal & Family Info', icon: <User className="w-3.5 h-3.5" /> },
          { id: 'statutory', label: 'Statutory & Government Compliance', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
          { id: 'job', label: 'Job & Organizational Hierarchy', icon: <Briefcase className="w-3.5 h-3.5" /> },
          { id: 'timeline', label: 'Career Lifecycle & Milestones', icon: <TrendingUp className="w-3.5 h-3.5" /> },
          { id: 'assets', label: 'Company Equipment & Assets', icon: <Laptop className="w-3.5 h-3.5" /> },
          { id: 'idcard', label: 'ID Card Generator', icon: <CreditCard className="w-3.5 h-3.5" /> },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveDetailTab(tab.id as any)}
            className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all shrink-0 flex items-center gap-2 ${
              activeTab === tab.id
                ? 'bg-[#111214] text-white shadow-xs'
                : 'text-slate-600 hover:text-[#111214] hover:bg-slate-100'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* 5. TAB CONTENT PANELS */}

      {/* TAB 1: SALARY & STATUTORY STRUCTURE */}
      {activeTab === 'salary' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Earnings Breakdown */}
          <Card className="lg:col-span-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-black text-primaryText">Monthly Salary Components & CTC Breakdown</h3>
                <p className="text-xs text-secondaryText">Certified wage structure governed by Indian Payment of Wages Act</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="brand" dot>FY 2025-26 Active</Badge>
                <button
                  onClick={() => setModalState((prev) => ({ ...prev, editCompensation: employee }))}
                  className="px-3 py-1.5 rounded-xl bg-[#111214] hover:bg-slate-800 text-[#A3E635] font-black text-xs transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Configure Salary</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Earnings Table */}
              <div className="border border-slate-100 rounded-2xl overflow-hidden">
                <div className="bg-slate-50 px-4 py-2.5 font-bold text-xs text-primaryText border-b border-slate-100 flex justify-between">
                  <span>Gross Earnings Components</span>
                  <span className="text-secondaryText">Amount (INR ₹)</span>
                </div>
                <div className="p-4 space-y-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-secondaryText">Basic Salary (50%):</span>
                    <span className="font-bold text-primaryText">₹{details.basicSalary.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-secondaryText">House Rent Allowance (HRA):</span>
                    <span className="font-bold text-primaryText">₹{details.hra.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-secondaryText">Conveyance Allowance:</span>
                    <span className="font-bold text-primaryText">₹{details.conveyance.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-secondaryText">Special Allowance:</span>
                    <span className="font-bold text-primaryText">₹{details.specialAllowance.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="pt-3 border-t border-slate-100 flex justify-between font-black text-primaryText text-sm">
                    <span>Total Gross Salary:</span>
                    <span className="text-brand-600">₹{details.grossSalary.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>

              {/* Deductions Table */}
              <div className="border border-slate-100 rounded-2xl overflow-hidden">
                <div className="bg-slate-50 px-4 py-2.5 font-bold text-xs text-primaryText border-b border-slate-100 flex justify-between">
                  <span>Statutory & Savings Deductions</span>
                  <span className="text-secondaryText">Amount (INR ₹)</span>
                </div>
                <div className="p-4 space-y-3 text-xs">
                  <div className="flex justify-between items-center">
                    <div>
                      <span className="text-secondaryText block">Provident Fund (PF):</span>
                      <span className="text-[10px] font-bold text-slate-500">
                        {details.pfType === 'amount'
                          ? `Fixed Amount (₹${details.pfValue}/mo)`
                          : `${details.pfValue || 12}% of Basic`}
                      </span>
                    </div>
                    <span className="font-bold text-rose-600">₹{details.pfDeduction.toLocaleString('en-IN')}</span>
                  </div>
                  {details.esicApplicable && (
                    <div className="flex justify-between">
                      <span className="text-secondaryText">ESIC Contribution (0.75%):</span>
                      <span className="font-bold text-rose-600">₹{details.esicDeduction.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-secondaryText">Professional Tax (PT):</span>
                    <span className="font-bold text-rose-600">₹{details.ptDeduction.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <div>
                      <span className="text-secondaryText block">Diwali Bonus Reserve:</span>
                      <span className="text-[10px] font-bold text-slate-500">
                        {details.diwaliBonusType === 'amount'
                          ? `Fixed Amount (₹${details.diwaliBonusValue}/mo)`
                          : `${details.diwaliBonusValue || 8.33}% of Basic`}
                      </span>
                    </div>
                    <span className="font-bold text-amber-600">₹{details.diwaliBonusSavings.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="pt-3 border-t border-slate-100 flex justify-between font-black text-primaryText text-sm">
                    <span>Total Monthly Deductions:</span>
                    <span className="text-rose-600">₹{details.totalDeductions.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Net Take-Home Highlight Banner */}
            <div className="mt-4 p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/60 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-emerald-900 block">Monthly Net In-Hand Payable</span>
                <p className="text-[11px] text-emerald-700">Calculated after statutory PF, ESIC, PT, and Diwali Savings accumulation.</p>
              </div>
              <div className="text-2xl font-black text-emerald-700">₹{details.netSalary.toLocaleString('en-IN')}</div>
            </div>
          </Card>

          {/* Banking & Disbursal Details */}
          <Card>
            <div className="flex items-center gap-2 mb-4">
              <Building className="w-4 h-4 text-brand-600" />
              <h3 className="text-base font-black text-primaryText">Bank Disbursal Details</h3>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[11px] text-secondaryText block">Designated Bank</span>
                <strong className="text-sm font-black text-primaryText">{details.bankName}</strong>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[11px] text-secondaryText block">Bank Account Number</span>
                <strong className="text-sm font-mono font-black text-primaryText">{details.accountNumber}</strong>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[11px] text-secondaryText block">RTGS / NEFT IFSC Code</span>
                <strong className="text-sm font-mono font-black text-primaryText">{details.ifscCode}</strong>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-[11px] text-secondaryText block">Payment Gateway Protocol</span>
                <strong className="text-xs font-bold text-emerald-600 flex items-center gap-1.5 mt-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {details.paymentMode}
                </strong>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2: PERSONAL & FAMILY INFORMATION */}
      {activeTab === 'personal' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <div className="flex items-center gap-2 mb-4">
              <User className="w-4 h-4 text-brand-600" />
              <h3 className="text-base font-black text-primaryText">Identity & Demographic Profile</h3>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-secondaryText text-[11px] block">Full Legal Name</span>
                <strong className="text-primaryText font-bold">{details.name}</strong>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-secondaryText text-[11px] block">Gender</span>
                <strong className="text-primaryText font-bold">{details.gender}</strong>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-secondaryText text-[11px] block">Date of Birth (Age)</span>
                <strong className="text-primaryText font-bold">{details.birthDate} ({details.age} Years)</strong>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-secondaryText text-[11px] block">Blood Group</span>
                <strong className="text-primaryText font-bold text-rose-600">{details.bloodGroup}</strong>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-secondaryText text-[11px] block">Marital Status</span>
                <strong className="text-primaryText font-bold">{details.maritalStatus}</strong>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-secondaryText text-[11px] block">Nationality</span>
                <strong className="text-primaryText font-bold">Indian Citizen</strong>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100">
              <h4 className="text-xs font-black text-primaryText mb-3 flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5 text-rose-500" /> Emergency Contact Person
              </h4>
              <div className="p-3.5 rounded-2xl bg-rose-50/50 border border-rose-100 flex items-center justify-between text-xs">
                <div>
                  <strong className="text-primaryText font-bold block">{details.emergencyContact.name}</strong>
                  <span className="text-secondaryText text-[11px]">Relationship: {details.emergencyContact.relation}</span>
                </div>
                <span className="font-mono font-bold text-rose-700 bg-white px-3 py-1.5 rounded-xl border border-rose-200">
                  {details.emergencyContact.phone}
                </span>
              </div>
            </div>
          </Card>

          {/* Contact & Residential Addresses */}
          <Card>
            <div className="flex items-center gap-2 mb-4">
              <Home className="w-4 h-4 text-brand-600" />
              <h3 className="text-base font-black text-primaryText">Contact Details & Residential Addresses</h3>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="text-secondaryText text-[11px] block">Official Email</span>
                  <strong className="text-primaryText font-semibold truncate block">{details.email}</strong>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="text-secondaryText text-[11px] block">Personal Email</span>
                  <strong className="text-primaryText font-semibold truncate block">{details.personalEmail}</strong>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="text-secondaryText text-[11px] block">Primary Mobile</span>
                  <strong className="text-primaryText font-semibold">{details.phone}</strong>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="text-secondaryText text-[11px] block">Alternate Phone</span>
                  <strong className="text-primaryText font-semibold">{details.alternatePhone}</strong>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-secondaryText text-[11px] font-bold block mb-1 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-slate-400" /> Permanent Residential Address
                </span>
                <p className="text-xs text-primaryText font-medium leading-relaxed">{details.permanentAddress}</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-secondaryText text-[11px] font-bold block mb-1 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-slate-400" /> Current Residence / Living Address
                </span>
                <p className="text-xs text-primaryText font-medium leading-relaxed">{details.currentAddress}</p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: STATUTORY & GOVERNMENT COMPLIANCE */}
      {activeTab === 'statutory' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-black text-primaryText">Government KYC & Tax Identification</h3>
                <p className="text-xs text-secondaryText">Statutory registrations for Indian Tax, EPFO & ESIC departments</p>
              </div>
              <Badge variant="success" dot>All Verified</Badge>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                <div>
                  <span className="text-secondaryText text-[11px] block">Income Tax PAN Number</span>
                  <strong className="text-base font-mono font-black text-primaryText">{details.panNumber}</strong>
                </div>
                <Badge variant="brand">Income Tax Dept</Badge>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                <div>
                  <span className="text-secondaryText text-[11px] block">Aadhaar Identity Number (UIDAI)</span>
                  <strong className="text-base font-mono font-black text-primaryText">{details.aadharNumber}</strong>
                </div>
                <Badge variant="success">UIDAI Verified</Badge>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                <div>
                  <span className="text-secondaryText text-[11px] block">EPFO Universal Account Number (PF UAN)</span>
                  <strong className="text-base font-mono font-black text-primaryText">{details.uanNumber}</strong>
                </div>
                <Badge variant="warning">EPFO Active</Badge>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                <div>
                  <span className="text-secondaryText text-[11px] block">ESIC Insurance IP Number</span>
                  <strong className="text-base font-mono font-black text-primaryText">{details.esicNumber}</strong>
                </div>
                <Badge variant="brand">ESIC Portal</Badge>
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex items-center gap-2 mb-4">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <h3 className="text-base font-black text-primaryText">Compliance Applicability Matrix</h3>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                <div>
                  <strong className="text-primaryText block font-bold">Employees' Provident Fund (EPF Act)</strong>
                  <span className="text-secondaryText text-[11px]">12% Employee + 12% Employer Contribution</span>
                </div>
                <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                  APPLICABLE
                </span>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                <div>
                  <strong className="text-primaryText block font-bold">Employee State Insurance (ESIC Act)</strong>
                  <span className="text-secondaryText text-[11px]">0.75% Employee + 3.25% Employer</span>
                </div>
                <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${
                  details.esicApplicable
                    ? 'text-emerald-600 bg-emerald-50 border-emerald-200'
                    : 'text-slate-500 bg-slate-100 border-slate-200'
                }`}>
                  {details.esicApplicable ? 'APPLICABLE' : 'EXEMPT (>₹21K)'}
                </span>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                <div>
                  <strong className="text-primaryText block font-bold">State Professional Tax (PT Act)</strong>
                  <span className="text-secondaryText text-[11px]">Flat ₹200 / Month Gujarat / State Slab</span>
                </div>
                <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                  APPLICABLE
                </span>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                <div>
                  <strong className="text-primaryText block font-bold">Corporate Diwali Bonus Fund Reserve</strong>
                  <span className="text-secondaryText text-[11px]">₹2,499 / Month Cumulative Savings Plan</span>
                </div>
                <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                  ACTIVE ACCUMULATION
                </span>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 4: JOB & HIERARCHY */}
      {activeTab === 'job' && (
        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-black text-primaryText">Employment, Hierarchy & Shift Rostering</h3>
              <p className="text-xs text-secondaryText">Organizational placement within CMK corporate hierarchy</p>
            </div>
            <Badge variant="brand">{details.grade} GRADE</Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
              <span className="text-secondaryText text-[11px] block">Official Department</span>
              <strong className="text-primaryText font-bold text-sm">{details.department}</strong>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
              <span className="text-secondaryText text-[11px] block">Corporate Designation</span>
              <strong className="text-primaryText font-bold text-sm">{details.designation}</strong>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
              <span className="text-secondaryText text-[11px] block">Reporting Manager</span>
              <strong className="text-primaryText font-bold text-sm">{details.reportingManager}</strong>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
              <span className="text-secondaryText text-[11px] block">Assigned Campus / Branch</span>
              <strong className="text-primaryText font-bold text-sm">{details.branch}</strong>
            </div>

            <div className="p-3.5 rounded-2xl bg-white border border-blue-200 shadow-2xs flex flex-col justify-between">
              <div>
                <span className="text-secondaryText text-[11px] block">Assigned Working Site</span>
                <strong className="text-primaryText font-bold text-sm flex items-center gap-1.5 mt-0.5">
                  {details.workingSite?.toLowerCase().includes('plant') ? (
                    <Factory className="w-4 h-4 text-amber-600" />
                  ) : (
                    <Building2 className="w-4 h-4 text-blue-600" />
                  )}
                  <span>{details.workingSite || 'Office'}</span>
                </strong>
              </div>
              <button
                type="button"
                onClick={() => setModalState((prev) => ({ ...prev, editCompensation: employee }))}
                className="mt-2 text-[10px] font-extrabold text-[#65A30D] hover:underline cursor-pointer text-left"
              >
                Change Working Site →
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
              <span className="text-secondaryText text-[11px] block">Work Shift Schedule</span>
              <strong className="text-primaryText font-bold text-sm">{details.shift}</strong>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
              <span className="text-secondaryText text-[11px] block">Employment Category</span>
              <strong className="text-primaryText font-bold text-sm">Full-Time Permanent</strong>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
              <span className="text-secondaryText text-[11px] block">Date of Formal Joining</span>
              <strong className="text-primaryText font-bold text-sm">{details.joiningDate}</strong>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
              <span className="text-secondaryText text-[11px] block">System Security Role</span>
              <strong className="text-primaryText font-bold text-sm capitalize">{details.role.replace('_', ' ')}</strong>
            </div>
          </div>
        </Card>
      )}

      {/* TAB 5: CAREER LIFECYCLE & MILESTONES */}
      {activeTab === 'timeline' && (
        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-black text-primaryText">Career Progression & Immutable Lifecycle Trail</h3>
              <p className="text-xs text-secondaryText">Historical log of promotions, merit increments, confirmations, and transfers</p>
            </div>
            <Badge variant="brand">Audit Verified</Badge>
          </div>

          <div className="space-y-4 relative before:absolute before:inset-0 before:left-3.5 before:w-0.5 before:bg-slate-200">
            {details.lifecycleEvents.map((evt, idx) => (
              <div key={idx} className="relative pl-8 flex items-start gap-3">
                <div className="absolute left-1.5 top-1 w-4.5 h-4.5 rounded-full bg-brand-500 ring-4 ring-white flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-white" />
                </div>
                <div className="flex-1 p-4 rounded-2xl bg-slate-50 border border-slate-100">
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="text-xs font-black text-primaryText">{evt.title}</h4>
                    <span className="text-[10px] font-mono font-bold text-slate-500 bg-white px-2 py-0.5 rounded-lg border border-slate-100">
                      {evt.date}
                    </span>
                  </div>
                  <p className="text-xs text-secondaryText leading-relaxed">{evt.description}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* TAB 6: ASSIGNED COMPANY ASSETS */}
      {activeTab === 'assets' && (
        <Card>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
            <div>
              <h3 className="text-base font-black text-primaryText">Assigned Equipment & Access Credentials</h3>
              <p className="text-xs text-secondaryText">Company property entrusted to employee with verified custody records</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={liveAssets && liveAssets.length > 0 ? 'success' : 'neutral'} dot>
                {liveAssets && liveAssets.length > 0
                  ? `${liveAssets.length} Active Asset${liveAssets.length > 1 ? 's' : ''}`
                  : `${details.assets.length} Standard Issues`}
              </Badge>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActiveTab('assets')}
                className="text-xs font-bold gap-1.5"
              >
                <Laptop className="w-3.5 h-3.5" />
                Manage In Inventory
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {liveAssets && liveAssets.length > 0 ? (
              liveAssets.map((ast) => (
                <div
                  key={ast.id}
                  className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/70 hover:border-brand-300 transition-all flex items-center justify-between shadow-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center font-bold shrink-0">
                      <Laptop className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-black text-primaryText truncate">{ast.name}</h4>
                      <p className="text-[11px] font-mono text-secondaryText truncate">
                        Tag: {ast.assetCode || 'N/A'} • SN: {ast.serialNumber || 'N/A'}
                      </p>
                      <p className="text-[10px] text-secondaryText mt-0.5">
                        Category: {ast.category} {ast.assignedDate ? `• Assigned: ${ast.assignedDate}` : ''}
                      </p>
                    </div>
                  </div>
                  <Badge variant={ast.status === 'allocated' || ast.status === 'in-use' || ast.status === 'Active' ? 'success' : 'neutral'} dot>
                    {ast.status}
                  </Badge>
                </div>
              ))
            ) : (
              details.assets.map((ast) => (
                <div
                  key={ast.id}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center font-bold">
                      <Laptop className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-primaryText">{ast.name}</h4>
                      <p className="text-[11px] font-mono text-secondaryText">Tag: {ast.code} • {ast.category}</p>
                      <p className="text-[10px] text-secondaryText mt-0.5">Standard provisioned credentials</p>
                    </div>
                  </div>
                  <Badge variant="success" dot>{ast.status}</Badge>
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      {/* TAB 7: ID CARD GENERATOR (9:16 Aspect Ratio) */}
      {activeTab === 'idcard' && (
        <IdCardStudio
          employee={employee}
          onClose={() => setActiveDetailTab('salary')}
        />
      )}
    </div>
  );
};
