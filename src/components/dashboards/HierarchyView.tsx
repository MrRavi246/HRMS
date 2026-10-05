import React, { useState, useMemo } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { BackendEmployee } from '../../services/api';
import {
  getApexAuthority,
  getCeoAuthority,
  getChetanAuthority,
  buildEnterpriseHierarchy,
  getDepartmentHeads,
  getEmployeesUnderManager,
  getColleaguesForEmployee,
  normalizeDeptName,
  DEPARTMENT_DISPLAY_NAMES,
  DepartmentGroup,
  canViewEmployeeProfile,
} from '../../utils/employeeScoping';
import {
  GitFork,
  Users,
  ShieldCheck,
  Building2,
  Search,
  ChevronDown,
  ChevronUp,
  Crown,
  UserCheck,
  Mail,
  Phone,
  MapPin,
  ExternalLink,
  Download,
  Filter,
  Layers,
  Sparkles,
  ArrowDown,
  CheckCircle2,
  Briefcase,
  SlidersHorizontal,
  Lock,
} from 'lucide-react';

export const HierarchyView: React.FC = () => {
  const { employees, currentUser, activeRole, viewEmployeeDetail, showToast } = useHRMS();

  // Search & Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'tree' | 'cards'>('tree');
  const [collapsedDepts, setCollapsedDepts] = useState<Record<string, boolean>>({});

  // 1. Apex Authorities (Ghanshyam, Rahul, Chetan on the Same Top Level)
  const apexDirector = useMemo(() => getApexAuthority(employees), [employees]);
  const apexCeo = useMemo(() => getCeoAuthority(employees), [employees]);
  const apexChetan = useMemo(() => getChetanAuthority(employees), [employees]);

  // 2. Full Enterprise Hierarchy (for HR & Super Admin)
  const fullDepartmentGroups = useMemo(() => buildEnterpriseHierarchy(employees), [employees]);

  // 3. Department Manager Hierarchy Calculation
  const managerData = useMemo(() => {
    if (activeRole !== 'department_manager') return null;

    // Resolve manager's department
    const mgrDept = currentUser.department || '';
    const normMgrDept = normalizeDeptName(mgrDept);

    // Find the logged-in manager's full profile
    const matchedMgr =
      employees.find(
        (e) =>
          (currentUser.employeeCode && e.employee_code === currentUser.employeeCode) ||
          (currentUser.id && e.id === currentUser.id) ||
          e.name.toLowerCase() === currentUser.name?.toLowerCase()
      ) ||
      getDepartmentHeads(employees, mgrDept)[0] || {
        ...currentUser,
        id: currentUser.id || 'mgr-current',
        employee_code: currentUser.employeeCode || 'MGR-001',
        designation: currentUser.role === 'department_manager' ? 'Department Manager' : 'Manager',
        status: 'active',
        shift: 'General Shift (09:30 AM - 06:30 PM)',
        joining_date: '2021-01-01',
        reporting_manager: 'Ghanshyambhai Chovatiya',
      };

    // STRICT SCOPING: Only employees in THIS manager's department, strictly no other department
    const squadAll = getEmployeesUnderManager(employees, {
      name: matchedMgr.name,
      department: mgrDept,
      employeeCode: matchedMgr.employee_code,
    });

    // Exclude director / ceo / chetan and exclude the manager themselves from under-working reports
    const directReports = squadAll.filter(
      (e) =>
        e.employee_code !== apexDirector.employee_code &&
        e.employee_code !== apexCeo.employee_code &&
        e.employee_code !== apexChetan.employee_code &&
        e.employee_code !== matchedMgr.employee_code &&
        e.name !== matchedMgr.name
    );

    return {
      manager: matchedMgr as BackendEmployee,
      departmentName: DEPARTMENT_DISPLAY_NAMES[normMgrDept] || mgrDept || 'Department',
      rawDepartment: mgrDept,
      directReports,
      totalSquadCount: directReports.length + 1, // Manager + reports
    };
  }, [activeRole, currentUser, employees, apexDirector, apexCeo, apexChetan]);

  // 4. Employee (ESS) Hierarchy Calculation
  const employeeData = useMemo(() => {
    if (activeRole !== 'employee') return null;

    const empDept = currentUser.department || '';
    const normEmpDept = normalizeDeptName(empDept);

    // Find logged in employee's profile
    const matchedEmployee =
      employees.find(
        (e) =>
          (currentUser.employeeCode && e.employee_code === currentUser.employeeCode) ||
          (currentUser.id && e.id === currentUser.id) ||
          e.name.toLowerCase() === currentUser.name?.toLowerCase()
      ) || {
        ...currentUser,
        id: currentUser.id || 'emp-current',
        employee_code: currentUser.employeeCode || 'EMP-001',
        designation: 'Staff Member',
        status: 'active',
        shift: 'General Shift (09:30 AM - 06:30 PM)',
        joining_date: '2022-01-01',
        reporting_manager: 'Department Manager',
      };

    // Find Department Manager(s) for this employee's department
    const deptHeads = getDepartmentHeads(employees, empDept);
    const primaryHead = deptHeads[0] || {
      id: 'mgr-head',
      employee_code: 'MGR',
      name: matchedEmployee.reporting_manager || 'Department Manager',
      department: empDept,
      designation: 'Department Head',
      email: 'manager@cmkindia.com',
      phone: '+91 98765 43210',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
      branch: 'Head Office',
      status: 'active',
      role: 'department_manager',
      joining_date: '2020-01-01',
      shift: 'General Shift (09:30 AM - 06:30 PM)',
      reporting_manager: 'Ghanshyambhai Chovatiya',
    };

    // STRICT SCOPING: All colleagues in this department (excluding department head and self)
    const allDeptMembers = getColleaguesForEmployee(employees, {
      id: matchedEmployee.id,
      name: matchedEmployee.name,
      department: empDept,
      employeeCode: matchedEmployee.employee_code,
    }, true);

    const headCodes = new Set(deptHeads.map((h) => h.employee_code));
    const peerColleagues = allDeptMembers.filter(
      (e) =>
        e.employee_code !== matchedEmployee.employee_code &&
        !headCodes.has(e.employee_code) &&
        e.employee_code !== apexDirector.employee_code &&
        e.employee_code !== apexCeo.employee_code &&
        e.employee_code !== apexChetan.employee_code
    );

    return {
      employee: matchedEmployee as BackendEmployee,
      departmentName: DEPARTMENT_DISPLAY_NAMES[normEmpDept] || empDept || 'Team',
      rawDepartment: empDept,
      departmentHeads: deptHeads,
      primaryHead,
      peerColleagues,
      totalTeamCount: peerColleagues.length + 1 + deptHeads.length,
    };
  }, [activeRole, currentUser, employees, apexDirector, apexCeo, apexChetan]);

  // Toggle department collapse state
  const toggleDept = (deptKey: string) => {
    setCollapsedDepts((prev) => ({
      ...prev,
      [deptKey]: !prev[deptKey],
    }));
  };

  const collapseAll = () => {
    const allCollapsed: Record<string, boolean> = {};
    fullDepartmentGroups.forEach((d) => {
      allCollapsed[d.normalizedDept] = true;
    });
    setCollapsedDepts(allCollapsed);
  };

  const expandAll = () => {
    setCollapsedDepts({});
  };

  // Color scheme helper by department
  const getDeptColorTheme = (normalizedDept: string) => {
    switch (normalizedDept) {
      case 'production':
        return {
          bgBadge: 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/60',
          accent: 'border-blue-500',
          dot: 'bg-blue-500',
          line: 'border-blue-300 dark:border-blue-700',
        };
      case 'salesmarketing':
        return {
          bgBadge: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60',
          accent: 'border-emerald-500',
          dot: 'bg-emerald-500',
          line: 'border-emerald-300 dark:border-emerald-700',
        };
      case 'dispatch':
        return {
          bgBadge: 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60',
          accent: 'border-amber-500',
          dot: 'bg-amber-500',
          line: 'border-amber-300 dark:border-amber-700',
        };
      case 'account':
        return {
          bgBadge: 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800/60',
          accent: 'border-purple-500',
          dot: 'bg-purple-500',
          line: 'border-purple-300 dark:border-purple-700',
        };
      case 'management':
        return {
          bgBadge: 'bg-slate-900 dark:bg-lime-950/40 text-lime-400 dark:text-lime-300 border-slate-700 dark:border-lime-800/60',
          accent: 'border-lime-400',
          dot: 'bg-lime-400',
          line: 'border-slate-300 dark:border-slate-700',
        };
      case 'purchase':
        return {
          bgBadge: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60',
          accent: 'border-rose-500',
          dot: 'bg-rose-500',
          line: 'border-rose-300 dark:border-rose-700',
        };
      case 'qcqa':
        return {
          bgBadge: 'bg-cyan-50 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800/60',
          accent: 'border-cyan-500',
          dot: 'bg-cyan-500',
          line: 'border-cyan-300 dark:border-cyan-700',
        };
      case 'store':
        return {
          bgBadge: 'bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800/60',
          accent: 'border-orange-500',
          dot: 'bg-orange-500',
          line: 'border-orange-300 dark:border-orange-700',
        };
      case 'hradmin':
        return {
          bgBadge: 'bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800/60',
          accent: 'border-teal-500',
          dot: 'bg-teal-500',
          line: 'border-teal-300 dark:border-teal-700',
        };
      default:
        return {
          bgBadge: 'bg-slate-100 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700/60',
          accent: 'border-slate-400',
          dot: 'bg-slate-500',
          line: 'border-slate-300 dark:border-slate-700',
        };
    }
  };

  // Filtered department groups for HR / Super Admin based on search and tab filter
  const filteredEnterpriseDepartments = useMemo(() => {
    if (activeRole !== 'super_admin' && activeRole !== 'hr_manager') return [];

    let filtered = fullDepartmentGroups;

    // Filter by department pill
    if (selectedDeptFilter !== 'all') {
      filtered = filtered.filter((d) => d.normalizedDept === selectedDeptFilter);
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      filtered = filtered
        .map((dept) => {
          const matchingHeads = dept.heads.filter(
            (e) =>
              e.name.toLowerCase().includes(q) ||
              (e.employee_code && e.employee_code.toLowerCase().includes(q)) ||
              (e.designation && e.designation.toLowerCase().includes(q)) ||
              (e.branch && e.branch.toLowerCase().includes(q))
          );
          const matchingMembers = dept.members.filter(
            (e) =>
              e.name.toLowerCase().includes(q) ||
              (e.employee_code && e.employee_code.toLowerCase().includes(q)) ||
              (e.designation && e.designation.toLowerCase().includes(q)) ||
              (e.branch && e.branch.toLowerCase().includes(q))
          );
          const deptNameMatches =
            dept.department.toLowerCase().includes(q) || dept.displayName.toLowerCase().includes(q);

          if (deptNameMatches || matchingHeads.length > 0 || matchingMembers.length > 0) {
            return {
              ...dept,
              heads: deptNameMatches ? dept.heads : matchingHeads,
              members: deptNameMatches ? dept.members : matchingMembers,
              totalCount: deptNameMatches
                ? dept.totalCount
                : matchingHeads.length + matchingMembers.length,
            };
          }
          return null;
        })
        .filter(Boolean) as DepartmentGroup[];
    }

    return filtered;
  }, [fullDepartmentGroups, selectedDeptFilter, searchQuery, activeRole]);

  // Filtered direct reports for Department Manager
  const filteredManagerReports = useMemo(() => {
    if (!managerData) return [];
    if (!searchQuery.trim()) return managerData.directReports;
    const q = searchQuery.toLowerCase().trim();
    return managerData.directReports.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        (e.employee_code && e.employee_code.toLowerCase().includes(q)) ||
        (e.designation && e.designation.toLowerCase().includes(q)) ||
        (e.branch && e.branch.toLowerCase().includes(q))
    );
  }, [managerData, searchQuery]);

  // Filtered peer colleagues for Employee
  const filteredEmployeeColleagues = useMemo(() => {
    if (!employeeData) return [];
    if (!searchQuery.trim()) return employeeData.peerColleagues;
    const q = searchQuery.toLowerCase().trim();
    return employeeData.peerColleagues.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        (e.employee_code && e.employee_code.toLowerCase().includes(q)) ||
        (e.designation && e.designation.toLowerCase().includes(q)) ||
        (e.branch && e.branch.toLowerCase().includes(q))
    );
  }, [employeeData, searchQuery]);

  // Handle chart export
  const handleExportChart = () => {
    showToast('Exporting organizational hierarchy chart to high-resolution format...');
    window.print();
  };

  // ============================================================================
  // RENDER: EXECUTIVE APEX CARD (Level 1 Peer Tier)
  // ============================================================================
  const renderExecutiveCard = (
    emp: BackendEmployee,
    config: {
      tierTitle: string;
      roleSubtitle: string;
      isSelf?: boolean;
      crownColor: string;
      badgeBg: string;
      borderColor: string;
      glowShadow: string;
      scopeDescription: string;
    }
  ) => {
    const isMatchesSearch =
      searchQuery.trim().length > 0 &&
      (emp.name.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
        (emp.employee_code && emp.employee_code.toLowerCase().includes(searchQuery.toLowerCase().trim())) ||
        (emp.designation && emp.designation.toLowerCase().includes(searchQuery.toLowerCase().trim())));

    return (
      <div
        key={emp.id || emp.employee_code}
        className={`relative w-full rounded-3xl bg-gradient-to-br from-[#111214] via-[#1a1c22] to-[#111214] text-white p-5 sm:p-6 shadow-2xl border-2 ${
          isMatchesSearch ? 'border-amber-400 ring-4 ring-amber-400/30' : config.borderColor
        } group transition-all ${config.glowShadow}`}
      >
        {/* Top Floating Tier Badge */}
        <div
          className={`absolute -top-3 left-6 flex items-center gap-1.5 px-3 py-1 rounded-full ${config.badgeBg} font-black text-[10px] tracking-wider uppercase shadow-md`}
        >
          <Crown className={`w-3.5 h-3.5 ${config.crownColor}`} />
          <span>{config.tierTitle}</span>
        </div>

        {config.isSelf && (
          <div className="absolute -top-3 right-6 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#A3E635] text-[#111214] font-black text-[9px] uppercase shadow-md">
            <span>YOU (LOGGED IN)</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 mt-2">
          <div className="relative shrink-0">
            <img
              src={emp.avatar}
              alt={emp.name}
              className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl object-cover ring-4 ring-white/10 shadow-md"
            />
            <span
              className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shadow ${
                emp.status === 'active' ? 'bg-[#A3E635] text-[#111214]' : 'bg-amber-500 text-white'
              }`}
            >
              ✓
            </span>
          </div>

          <div className="flex-1 text-center sm:text-left min-w-0">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h3 className="text-base sm:text-lg font-black tracking-tight text-white">{emp.name}</h3>
              <span className="text-[10px] font-mono font-black bg-white/10 px-2 py-0.5 rounded text-[#A3E635]">
                #{emp.employee_code}
              </span>
            </div>

            <p className="text-xs font-bold text-[#A3E635] mt-0.5">{emp.designation}</p>
            <p className="text-[11px] text-slate-300 font-medium mt-0.5">{config.roleSubtitle}</p>

            <div className="mt-2.5 text-[10px] text-slate-300 bg-white/5 rounded-xl px-2.5 py-1.5 border border-white/5 text-left">
              <span className="font-bold text-white uppercase text-[9px] tracking-wider">Mandate:</span>{' '}
              {config.scopeDescription}
            </div>

            {/* Micro Details Row */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 mt-3 pt-3 border-t border-white/10 text-[11px] text-slate-400">
              <span className="flex items-center gap-1">
                <MapPin className="w-3 h-3 text-[#A3E635]" />
                {emp.branch || 'Head Office'}
              </span>
              <span className="flex items-center gap-1">
                <Building2 className="w-3 h-3 text-[#A3E635]" />
                {emp.department || 'MANAGEMENT'}
              </span>
              {emp.email && (
                <a
                  href={`mailto:${emp.email}`}
                  className="flex items-center gap-1 hover:text-white transition-colors"
                >
                  <Mail className="w-3 h-3 text-[#A3E635]" />
                  <span className="truncate max-w-[130px]">{emp.email}</span>
                </a>
              )}
            </div>
          </div>

          {canViewEmployeeProfile(currentUser, emp) ? (
            <button
              onClick={() => viewEmployeeDetail(emp)}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-[#A3E635] hover:text-[#111214] text-white text-xs font-bold transition-all flex items-center gap-1.5 self-center sm:self-start shrink-0 cursor-pointer"
            >
              <span>Profile</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          ) : (
            <div className="px-3 py-1.5 rounded-xl bg-white/10 text-slate-300 text-[10px] font-bold flex items-center gap-1.5 self-center sm:self-start shrink-0 border border-white/10">
              <Lock className="w-3 h-3 text-[#A3E635]" />
              <span>Executive Dossier</span>
            </div>
          )}
        </div>
      </div>
    );
  };

  // ============================================================================
  // RENDER: APEX LEVEL 1 (3 LEADERS AT TOP LEVEL: GHANSHYAM, RAHUL, CHETAN)
  // ============================================================================
  const renderApexLevel = (titleTag = 'EXECUTIVE CO-GOVERNANCE • LEVEL 1 APEX') => {
    const isDirectorSelf = Boolean(
      (currentUser.employeeCode && (currentUser.employeeCode === apexDirector.employee_code || currentUser.employeeCode === 'DIR-111' || currentUser.employeeCode === '111')) ||
      (currentUser.name && currentUser.name.toLowerCase().includes('ghanshyam'))
    );

    const isCeoSelf = Boolean(
      (currentUser.employeeCode && currentUser.employeeCode === apexCeo.employee_code) ||
      (currentUser.name && (currentUser.name.toLowerCase().includes('rahul maru') || currentUser.name.toLowerCase().includes('maru rahul')))
    );

    const isChetanSelf = Boolean(
      (currentUser.employeeCode && (currentUser.employeeCode === apexChetan.employee_code || currentUser.employeeCode === '112' || currentUser.employeeCode === 'DIR-112')) ||
      (currentUser.name && currentUser.name.toLowerCase().includes('chetan'))
    );

    return (
      <div className="flex flex-col items-center w-full">
        {/* Tier Header Tag */}
        <div className="mb-4 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#111214] border border-[#A3E635]/40 text-[#A3E635] shadow-lg">
            <Crown className="w-3.5 h-3.5 text-[#A3E635]" />
            <span className="text-[10px] font-black uppercase tracking-widest">{titleTag}</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#A3E635] animate-pulse" />
            <span className="text-[9px] font-bold text-white/80 uppercase">Top Level Hierarchy (3 Leaders)</span>
          </div>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1">
            Equal Apex Tier • Strategic Governance & Executive Management (Ghanshyam • Rahul • Chetan)
          </p>
        </div>

        {/* All 3 Cards on the EXACT SAME LEVEL in 3-Column Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 w-full max-w-7xl">
          {/* Card 1: Director Ghanshyambhai Chovatiya */}
          {renderExecutiveCard(apexDirector, {
            tierTitle: 'DIRECTOR • LEVEL 1 APEX',
            roleSubtitle: 'CMK Corporate Executive • Board & Super Administrator',
            isSelf: isDirectorSelf,
            crownColor: 'text-[#111214]',
            badgeBg: 'bg-[#A3E635] text-[#111214]',
            borderColor: 'border-[#A3E635]',
            glowShadow: 'hover:shadow-[0_10px_35px_rgba(163,230,53,0.25)]',
            scopeDescription: 'Enterprise Board Governance, Corporate Strategy & Capital Oversight',
          })}

          {/* Card 2: CEO Maru Rahul Nanjibhai */}
          {renderExecutiveCard(apexCeo, {
            tierTitle: 'CEO • LEVEL 1 APEX',
            roleSubtitle: 'Chief Executive Officer • Executive Operations & Strategy',
            isSelf: isCeoSelf,
            crownColor: 'text-white',
            badgeBg: 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white',
            borderColor: 'border-blue-400',
            glowShadow: 'hover:shadow-[0_10px_35px_rgba(59,130,246,0.25)]',
            scopeDescription: 'Operational Execution, Multi-Division Direction & Squad Performance',
          })}

          {/* Card 3: Director Chetanbhai Kothiya */}
          {renderExecutiveCard(apexChetan, {
            tierTitle: 'DIRECTOR • LEVEL 1 APEX',
            roleSubtitle: 'CMK Corporate Executive • Director & Board Member',
            isSelf: isChetanSelf,
            crownColor: 'text-white',
            badgeBg: 'bg-gradient-to-r from-purple-600 to-violet-600 text-white',
            borderColor: 'border-purple-400',
            glowShadow: 'hover:shadow-[0_10px_35px_rgba(168,85,247,0.25)]',
            scopeDescription: 'Corporate Direction, Enterprise Growth, Strategic Alliances & Governance',
          })}
        </div>

        {/* Tree Line Connector: Horizontal Link between the 3 Leaders, then vertical drop down */}
        <div className="relative w-full max-w-5xl mt-4 flex flex-col items-center">
          {/* Horizontal crossbar connecting Ghanshyam, Rahul, and Chetan as equal peers */}
          <div className="hidden xl:flex items-center justify-between w-full relative h-6">
            {/* Left drop stem from Director Ghanshyam (center of column 1: 16.66%) */}
            <div className="w-0.5 h-6 bg-[#A3E635] absolute left-[16.66%] -translate-x-1/2 top-0" />

            {/* Center drop stem from CEO Rahul (center of column 2: 50%) */}
            <div className="w-0.5 h-6 bg-blue-400 absolute left-1/2 -translate-x-1/2 top-0" />

            {/* Right drop stem from Director Chetan (center of column 3: 83.33%) */}
            <div className="w-0.5 h-6 bg-purple-400 absolute left-[83.33%] -translate-x-1/2 top-0" />
            
            {/* Horizontal Bar linking all 3 stems */}
            <div className="w-[66.66%] mx-auto h-0.5 bg-gradient-to-r from-[#A3E635] via-blue-400 to-purple-400 relative top-6">
              {/* Center Co-Leadership Equal Level Badge */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white dark:bg-[#1C1C1E] px-3 py-0.5 rounded-full border border-slate-300 dark:border-[#3A3A3C] shadow-xs flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-[#A3E635]" />
                <span className="text-[9px] font-black text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Top Executive Board (Ghanshyam • Rahul • Chetan)
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
              </div>
            </div>
          </div>

          {/* Center Vertical Drop into Level 2 */}
          <div className="w-0.5 h-8 bg-slate-300 dark:bg-slate-600 mt-6 xl:mt-6" />
          <div className="w-3.5 h-3.5 rounded-full bg-slate-700 dark:bg-slate-500 ring-4 ring-white dark:ring-[#111214] shadow-xs" />
          <div className="w-0.5 h-6 bg-slate-300 dark:bg-slate-600" />
        </div>
      </div>
    );
  };

  // ============================================================================
  // RENDER: INDIVIDUAL EMPLOYEE CARD
  // ============================================================================
  const renderEmployeeCard = (
    emp: BackendEmployee,
    options?: {
      isCurrentUser?: boolean;
      isManager?: boolean;
      customBadge?: string;
      accentBorder?: string;
    }
  ) => {
    const isSelf = options?.isCurrentUser;
    const isMgr = options?.isManager;

    return (
      <div
        key={emp.id || emp.employee_code}
        className={`group relative p-4 rounded-2xl transition-all duration-200 bg-white dark:bg-[#1C1C1E] border ${
          isSelf
            ? 'border-[#A3E635] ring-2 ring-[#A3E635]/30 shadow-md bg-lime-50/20 dark:bg-lime-950/20'
            : isMgr
            ? 'border-slate-300 dark:border-[#3A3A3C] shadow-sm hover:shadow-md hover:border-slate-400 dark:hover:border-[#48484A]'
            : 'border-slate-200/80 dark:border-[#2C2C2E] shadow-xs hover:shadow-md hover:border-slate-300 dark:hover:border-[#3A3A3C]'
        }`}
      >
        {/* Floating Role Tag */}
        {(options?.customBadge || isSelf || isMgr) && (
          <div className="absolute -top-2.5 right-3 flex items-center gap-1">
            <span
              className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full shadow-xs ${
                isSelf
                  ? 'bg-[#111214] text-[#A3E635]'
                  : isMgr
                  ? 'bg-blue-900 text-white'
                  : 'bg-slate-800 text-white'
              }`}
            >
              {options?.customBadge || (isSelf ? 'YOU (LOGGED IN)' : 'LEAD')}
            </span>
          </div>
        )}

        <div className="flex items-start gap-3">
          <div className="relative shrink-0">
            <img
              src={emp.avatar}
              alt={emp.name}
              className={`w-11 h-11 rounded-xl object-cover ring-2 ${
                isSelf ? 'ring-[#A3E635]' : 'ring-slate-100 dark:ring-[#3A3A3C]'
              }`}
            />
            <span
              className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full ring-2 ring-white dark:ring-[#1C1C1E] ${
                emp.status === 'active' ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h4 className="text-xs font-black text-[#111318] dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                {emp.name}
              </h4>
              <span className="text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500">
                #{emp.employee_code}
              </span>
            </div>

            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 truncate mt-0.5">
              {emp.designation || 'Staff Member'}
            </p>

            <div className="flex flex-wrap items-center gap-2 mt-2 text-[10px] text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1 bg-slate-50 dark:bg-[#2C2C2E] px-2 py-0.5 rounded border border-slate-100 dark:border-[#3A3A3C] font-medium">
                <MapPin className="w-2.5 h-2.5 text-slate-400 dark:text-slate-500" />
                {emp.branch || 'Indore / Works'}
              </span>
              <span className="bg-slate-50 dark:bg-[#2C2C2E] px-2 py-0.5 rounded border border-slate-100 dark:border-[#3A3A3C] font-mono text-[9px] text-slate-500 dark:text-slate-400">
                {emp.shift ? emp.shift.split('(')[0].trim() : 'General'}
              </span>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-[#2C2C2E] flex items-center justify-between text-[11px]">
          <div className="flex items-center gap-2 text-slate-400 dark:text-slate-500">
            {emp.phone && (
              <a
                href={`tel:${emp.phone}`}
                className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors p-1 hover:bg-slate-100 dark:hover:bg-[#2C2C2E] rounded"
                title={`Call ${emp.phone}`}
              >
                <Phone className="w-3.5 h-3.5" />
              </a>
            )}
            {emp.email && (
              <a
                href={`mailto:${emp.email}`}
                className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors p-1 hover:bg-slate-100 dark:hover:bg-[#2C2C2E] rounded"
                title={`Email ${emp.email}`}
              >
                <Mail className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          {canViewEmployeeProfile(currentUser, emp) ? (
            <button
              onClick={() => viewEmployeeDetail(emp)}
              className="text-[10px] font-bold text-slate-700 dark:text-slate-300 hover:text-[#111214] dark:hover:text-white flex items-center gap-1 hover:underline cursor-pointer bg-slate-50 dark:bg-[#2C2C2E] hover:bg-slate-100 dark:hover:bg-[#3A3A3C] px-2.5 py-1 rounded-lg transition-colors"
            >
              <span>{isSelf ? 'My Dossier' : 'Details'}</span>
              <ChevronDown className="w-3 h-3 -rotate-90 text-slate-500 dark:text-slate-400" />
            </button>
          ) : (
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 flex items-center gap-1 bg-slate-50 dark:bg-[#2C2C2E] px-2.5 py-1 rounded-lg border border-slate-100 dark:border-[#3A3A3C]">
              <Lock className="w-2.5 h-2.5 text-slate-400 dark:text-slate-500" />
              <span>Confidential</span>
            </span>
          )}
        </div>
      </div>
    );
  };

  // ============================================================================
  // VIEW 1: SUPER ADMIN & HR FULL ENTERPRISE HIERARCHY
  // ============================================================================
  const renderHRFullHierarchy = () => (
    <div className="space-y-8">
      {/* Search & Department Filter Tabs Bar */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-slate-200/80 dark:border-[#2C2C2E] p-4 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by employee name, code (#12), designation, branch..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200 dark:border-[#3A3A3C] text-xs font-medium text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500 transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 text-xs font-bold"
              >
                ✕
              </button>
            )}
          </div>

          {/* Controls: Expand/Collapse & Export */}
          <div className="flex items-center gap-2 self-end md:self-auto">
            <button
              onClick={expandAll}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#3A3A3C] hover:bg-slate-50 dark:hover:bg-[#2C2C2E] text-xs font-bold text-slate-700 dark:text-slate-300 transition-colors"
            >
              Expand All
            </button>
            <button
              onClick={collapseAll}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#3A3A3C] hover:bg-slate-50 dark:hover:bg-[#2C2C2E] text-xs font-bold text-slate-700 dark:text-slate-300 transition-colors"
            >
              Collapse All
            </button>
            <button
              onClick={handleExportChart}
              className="px-3 py-1.5 rounded-xl bg-[#111214] dark:bg-white/10 hover:bg-slate-800 dark:hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
          </div>
        </div>

        {/* Department Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
          <button
            onClick={() => setSelectedDeptFilter('all')}
            className={`px-3 py-1.5 rounded-full font-bold whitespace-nowrap transition-all ${
              selectedDeptFilter === 'all'
                ? 'bg-[#111214] dark:bg-white/15 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-[#2C2C2E] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#3A3A3C]'
            }`}
          >
            All Departments ({employees.length})
          </button>
          {fullDepartmentGroups.map((d) => {
            const isSelected = selectedDeptFilter === d.normalizedDept;
            return (
              <button
                key={d.normalizedDept}
                onClick={() => setSelectedDeptFilter(d.normalizedDept)}
                className={`px-3 py-1.5 rounded-full font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-[#111214] dark:bg-white/15 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-[#2C2C2E] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#3A3A3C]'
                }`}
              >
                <span>{d.displayName.split('&')[0].trim()}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-[#3A3A3C] text-slate-700 dark:text-slate-400'
                  }`}
                >
                  {d.totalCount}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* LEVEL 1: APEX EXECUTIVE NODES (DIRECTOR & CEO - SAME LEVEL) */}
      {renderApexLevel('EXECUTIVE CO-GOVERNANCE • LEVEL 1 APEX')}

      {/* LEVEL 2: DEPARTMENT BRANCHES */}
      <div className="space-y-6">
        <div className="text-center">
          <span className="text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-slate-100 dark:bg-[#2C2C2E] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#3A3A3C]">
            LEVEL 2: DEPARTMENTAL DIVISIONS & SQUAD HIERARCHIES ({filteredEnterpriseDepartments.length}{' '}
            DIVISIONS)
          </span>
        </div>

        {filteredEnterpriseDepartments.length === 0 ? (
          <div className="bg-white dark:bg-[#1C1C1E] rounded-3xl p-12 text-center border border-slate-200 dark:border-[#2C2C2E]">
            <Users className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-800 dark:text-white">No personnel match your filter</h3>
            <p className="text-xs text-slate-500 mt-1">
              Try resetting your search query or choosing "All Departments".
            </p>
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedDeptFilter('all');
              }}
              className="mt-4 px-4 py-2 rounded-xl bg-[#111214] dark:bg-white/10 hover:bg-slate-800 dark:hover:bg-white/20 text-white text-xs font-bold transition-all"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6">
            {filteredEnterpriseDepartments.map((group) => {
              const isCollapsed = !!collapsedDepts[group.normalizedDept];
              const theme = getDeptColorTheme(group.normalizedDept);

              return (
                <div
                  key={group.normalizedDept}
                  className="bg-white dark:bg-[#1C1C1E] rounded-3xl border border-slate-200/90 dark:border-[#2C2C2E] shadow-sm overflow-hidden transition-all"
                >
                  {/* Department Group Header Card */}
                  <div
                    onClick={() => toggleDept(group.normalizedDept)}
                    className="p-5 bg-gradient-to-r from-slate-50 via-white to-slate-50 dark:from-[#1C1C1E] dark:via-[#222224] dark:to-[#1C1C1E] border-b border-slate-100 dark:border-[#2C2C2E] flex items-center justify-between cursor-pointer hover:bg-slate-100/60 dark:hover:bg-[#2C2C2E]/60 transition-colors select-none"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-3 h-8 rounded-full ${theme.dot} shrink-0`}
                      />
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-base font-black text-[#111318] dark:text-white">
                            {group.displayName}
                          </h3>
                          <span
                            className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${theme.bgBadge}`}
                          >
                            {group.department}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                          {group.heads.length} Department Head{group.heads.length === 1 ? '' : 's'} •{' '}
                          {group.members.length} Direct Report
                          {group.members.length === 1 ? '' : 's'} • {group.totalCount} Total Workforce
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs font-black px-3 py-1 rounded-full bg-slate-100 dark:bg-[#2C2C2E] text-slate-700 dark:text-slate-300">
                        {group.totalCount} Members
                      </span>
                      <button
                        className="p-2 rounded-xl bg-slate-100 dark:bg-[#2C2C2E] hover:bg-slate-200 dark:hover:bg-[#3A3A3C] text-slate-600 dark:text-slate-400 transition-colors"
                        aria-label="Toggle section"
                      >
                        {isCollapsed ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronUp className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Body Content */}
                  {!isCollapsed && (
                    <div className="p-6 space-y-6">
                      {/* Sub-level 1: Department Head(s) */}
                      <div>
                        <div className="flex items-center gap-2 mb-3">
                          <Crown className="w-3.5 h-3.5 text-amber-500" />
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Department Head / Leadership
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {group.heads.map((head) =>
                            renderEmployeeCard(head, {
                              isManager: true,
                              customBadge: 'DEPARTMENT HEAD',
                            })
                          )}
                        </div>
                      </div>

                      {/* Connector to Members */}
                      {group.members.length > 0 && (
                        <div className="pt-2">
                          <div className="flex items-center gap-3 mb-4">
                            <div className="w-4 h-0.5 bg-slate-300 dark:bg-slate-600" />
                            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                              Under-Working Staff & Operatives ({group.members.length})
                            </span>
                            <div className="flex-1 h-px bg-slate-200 dark:bg-[#2C2C2E]" />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                            {group.members.map((member) => renderEmployeeCard(member))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  // ============================================================================
  // VIEW 2: DEPARTMENT MANAGER SCOPED HIERARCHY
  // (Shows Apex Authority -> This Manager -> Under-working employees. NO OTHER DEPARTMENTS!)
  // ============================================================================
  const renderDeptManagerHierarchy = () => {
    if (!managerData) return null;

    return (
      <div className="space-y-8">
        {/* Scoping Warning/Notice Pill */}
        <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0" />
            <div>
              <p className="font-extrabold text-blue-950 dark:text-blue-200">
                Department Manager Scoped Hierarchy: {managerData.departmentName}
              </p>
              <p className="text-blue-700 dark:text-blue-400 text-[11px] mt-0.5">
                Displaying your vertical reporting chain: Top Authority (Director) → You (Department
                Head) → Under-working team members. Other departments are strictly excluded.
              </p>
            </div>
          </div>
          <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-blue-900 text-white self-start sm:self-auto shrink-0">
            {managerData.directReports.length} Direct Reports
          </span>
        </div>

        {/* Search within Squad */}
        <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-slate-200/80 dark:border-[#2C2C2E] p-4 shadow-xs flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search within your squad members..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200 dark:border-[#3A3A3C] text-xs font-medium text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <button
            onClick={handleExportChart}
            className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[#2C2C2E] hover:bg-slate-200 dark:hover:bg-[#3A3A3C] text-xs font-bold text-slate-800 dark:text-slate-300 flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export View</span>
          </button>
        </div>

        {/* LEVEL 1: TOP EXECUTIVE AUTHORITIES (Ghanshyam, Rahul & Chetan - Top Level) */}
        <div>
          <div className="text-center mb-3">
            <span className="text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full bg-slate-900 text-[#A3E635]">
              STEP 1: YOUR TOP EXECUTIVE AUTHORITIES (GHANSHYAM • RAHUL • CHETAN • TOP LEVEL)
            </span>
          </div>
          {renderApexLevel('TOP EXECUTIVE CO-AUTHORITY')}
        </div>

        {/* LEVEL 2: THE MANAGER THEMSELVES */}
        <div className="flex flex-col items-center">
          <div className="text-center mb-3">
            <span className="text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full bg-blue-600 text-white shadow-xs">
              STEP 2: YOU (DEPARTMENT MANAGER / HOD)
            </span>
          </div>

          <div className="w-full max-w-xl">
            {renderEmployeeCard(managerData.manager, {
              isCurrentUser: true,
              isManager: true,
              customBadge: 'DEPARTMENT HEAD (YOU)',
            })}
          </div>

          {/* Connector down to under-working staff */}
          <div className="w-0.5 h-10 bg-slate-300 dark:bg-slate-600 mt-2" />
          <div className="w-3 h-3 rounded-full bg-blue-500 ring-4 ring-white dark:ring-[#111214]" />
          <div className="w-0.5 h-6 bg-slate-300 dark:bg-slate-600" />
        </div>

        {/* LEVEL 3: UNDER-WORKING EMPLOYEES IN THIS DEPARTMENT */}
        <div className="bg-white dark:bg-[#1C1C1E] rounded-3xl border border-slate-200 dark:border-[#2C2C2E] p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#2C2C2E]">
            <div>
              <h3 className="text-base font-black text-[#111318] dark:text-white">
                Under-Working Squad Personnel
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Operatives and team members reporting directly under your departmental command
              </p>
            </div>
            <span className="text-xs font-black px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/30 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800/50">
              {filteredManagerReports.length} Active Personnel
            </span>
          </div>

          {filteredManagerReports.length === 0 ? (
            <div className="py-10 text-center text-slate-400 dark:text-slate-500 text-xs font-medium">
              No squad personnel match your search term.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredManagerReports.map((member) =>
                renderEmployeeCard(member, {
                  customBadge: 'DIRECT REPORT',
                })
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  // ============================================================================
  // VIEW 3: EMPLOYEE SCOPED HIERARCHY
  // (Shows Their Department Manager -> Themselves -> Department Colleagues. NO OTHER DEPARTMENTS!)
  // ============================================================================
  const renderEmployeeHierarchy = () => {
    if (!employeeData) return null;

    return (
      <div className="space-y-8">
        {/* Scoping Notice */}
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <p className="font-extrabold text-emerald-950 dark:text-emerald-200">
                Team Hierarchy & Reporting Chain: {employeeData.departmentName}
              </p>
              <p className="text-emerald-700 dark:text-emerald-400 text-[11px] mt-0.5">
                Displaying your reporting manager and all your peer colleagues in your department.
              </p>
            </div>
          </div>
          <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-emerald-900 text-white self-start sm:self-auto shrink-0">
            {employeeData.peerColleagues.length} Teammates
          </span>
        </div>

        {/* Search Peer Colleagues */}
        <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-slate-200/80 dark:border-[#2C2C2E] p-4 shadow-xs flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search your teammates by name or designation..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200 dark:border-[#3A3A3C] text-xs font-medium text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <button
            onClick={handleExportChart}
            className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[#2C2C2E] hover:bg-slate-200 dark:hover:bg-[#3A3A3C] text-xs font-bold text-slate-800 dark:text-slate-300 flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>
        </div>

        {/* LEVEL 1: DEPARTMENT MANAGER */}
        <div className="flex flex-col items-center">
          <div className="text-center mb-3">
            <span className="text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full bg-blue-900 text-white shadow-xs">
              STEP 1: YOUR REPORTING MANAGER / DEPARTMENT HEAD
            </span>
          </div>

          <div className="w-full max-w-xl">
            {renderEmployeeCard(employeeData.primaryHead, {
              isManager: true,
              customBadge: 'YOUR REPORTING MANAGER',
            })}
          </div>

          {/* Connector down to You */}
          <div className="w-0.5 h-10 bg-slate-300 dark:bg-slate-600 mt-2" />
          <div className="w-3 h-3 rounded-full bg-emerald-500 ring-4 ring-white dark:ring-[#111214]" />
          <div className="w-0.5 h-6 bg-slate-300 dark:bg-slate-600" />
        </div>

        {/* LEVEL 2: THE EMPLOYEE (YOU) */}
        <div className="flex flex-col items-center">
          <div className="text-center mb-3">
            <span className="text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full bg-[#111214] text-[#A3E635] shadow-xs">
              STEP 2: YOU (CURRENT EMPLOYEE)
            </span>
          </div>

          <div className="w-full max-w-xl">
            {renderEmployeeCard(employeeData.employee, {
              isCurrentUser: true,
              customBadge: 'YOU (LOGGED IN)',
            })}
          </div>

          {/* Connector down to Peer Colleagues */}
          <div className="w-0.5 h-10 bg-slate-300 dark:bg-slate-600 mt-2" />
          <div className="w-3 h-3 rounded-full bg-slate-400 ring-4 ring-white dark:ring-[#111214]" />
          <div className="w-0.5 h-6 bg-slate-300 dark:bg-slate-600" />
        </div>

        {/* LEVEL 3: ALL DEPARTMENT COLLEAGUES */}
        <div className="bg-white dark:bg-[#1C1C1E] rounded-3xl border border-slate-200 dark:border-[#2C2C2E] p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#2C2C2E]">
            <div>
              <h3 className="text-base font-black text-[#111318] dark:text-white">
                Your Department Colleagues & Peers
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Teammates working alongside you in {employeeData.departmentName}
              </p>
            </div>
            <span className="text-xs font-black px-3 py-1 rounded-full bg-slate-100 dark:bg-[#2C2C2E] text-slate-700 dark:text-slate-300">
              {filteredEmployeeColleagues.length} Teammates
            </span>
          </div>

          {filteredEmployeeColleagues.length === 0 ? (
            <div className="py-8 text-center text-slate-400 dark:text-slate-500 text-xs font-medium">
              {searchQuery
                ? 'No colleagues match your search query.'
                : 'You are the sole team member under this reporting manager.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredEmployeeColleagues.map((colleague) =>
                renderEmployeeCard(colleague, {
                  customBadge: 'COLLEAGUE',
                })
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-12 select-none">
      {/* 1. TOP HERO HEADER */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-[32px] border border-slate-200/80 dark:border-[#2C2C2E] p-6 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center font-black shadow-xs"
              style={{ backgroundColor: '#A3E635', color: '#111214' }}
            >
              <GitFork className="w-4 h-4 stroke-[2.5]" />
            </span>
            <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-[#2C2C2E] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-[#3A3A3C]">
              {activeRole === 'super_admin'
                ? 'ROOT GOVERNANCE ARCHITECTURE'
                : activeRole === 'hr_manager'
                ? 'HR ENTERPRISE HIERARCHY'
                : activeRole === 'department_manager'
                ? 'DEPARTMENT SQUAD CHAIN'
                : 'EMPLOYEE ESS REPORTING'}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-[#111318] dark:text-white tracking-tight">
            {activeRole === 'super_admin' || activeRole === 'hr_manager'
              ? 'Executive Organization Hierarchy Tree'
              : activeRole === 'department_manager'
              ? `${managerData?.departmentName || 'Department'} Reporting Hierarchy`
              : `${employeeData?.departmentName || 'My Team'} Hierarchy & Reporting Chain`}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-1 max-w-2xl">
            {activeRole === 'super_admin' || activeRole === 'hr_manager'
              ? 'Complete top-to-bottom enterprise hierarchy: Top Level Leaders (Ghanshyam, Rahul, Chetan) → All 11 Department Heads → All 107 personnel across CMK.'
              : activeRole === 'department_manager'
              ? 'Vertical reporting chain: Executive Leadership (Ghanshyam, Rahul, Chetan) → You (Department Manager) → Under-working team personnel. Other departments strictly hidden.'
              : 'Direct reporting chain: Executive Leadership (Ghanshyam, Rahul, Chetan) → Department Manager at squad apex, yourself highlighted, and all peer colleagues.'}
          </p>
        </div>

        {/* Quick KPI Stat Chips */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200/80 dark:border-[#3A3A3C]">
            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">Visible Workforce</p>
            <p className="text-lg font-black text-[#111318] dark:text-white">
              {activeRole === 'super_admin' || activeRole === 'hr_manager'
                ? `${employees.length} Personnel`
                : activeRole === 'department_manager'
                ? `${managerData?.totalSquadCount || 0} Members`
                : `${employeeData?.totalTeamCount || 0} Members`}
            </p>
          </div>
          <div className="px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-[#2C2C2E] border border-slate-200/80 dark:border-[#3A3A3C]">
            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">Reporting Structure</p>
            <p className="text-lg font-black text-[#111318] dark:text-white">
              {activeRole === 'super_admin' || activeRole === 'hr_manager'
                ? '11 Divisions'
                : activeRole === 'department_manager'
                ? 'Direct Squad'
                : 'Peer Team'}
            </p>
          </div>
        </div>
      </div>

      {/* 2. ROLE-BASED DYNAMIC HIERARCHY RENDERING */}
      {activeRole === 'super_admin' || activeRole === 'hr_manager'
        ? renderHRFullHierarchy()
        : activeRole === 'department_manager'
        ? renderDeptManagerHierarchy()
        : renderEmployeeHierarchy()}
    </div>
  );
};
