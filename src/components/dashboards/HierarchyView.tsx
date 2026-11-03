import React, { useState, useMemo } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { useEmployeesQuery } from '../../hooks/useHRMSQueries';
import { formatDate, formatStatusLabel } from '../../utils/formatters';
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
  getActiveEmployees,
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
  CheckCircle2,
  Briefcase,
  Lock,
  Grid,
  List,
  AlertCircle,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Avatar } from '../common/Avatar';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';

export const HierarchyView: React.FC = () => {
  const { employees: contextEmployees, currentUser, activeRole, viewEmployeeDetail, showToast } = useHRMS();
  const { data: dbEmployees = [] } = useEmployeesQuery();
  const employees = dbEmployees.length > 0 ? dbEmployees : contextEmployees;

  // Search & Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<string>('all');
  const [selectedBranchFilter, setSelectedBranchFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'tree' | 'cards'>('tree');
  const [collapsedDepts, setCollapsedDepts] = useState<Record<string, boolean>>({});

  // 1. Apex Authorities (Ghanshyam, Rahul, Chetan on the Same Top Level)
  const apexDirector = useMemo(() => getApexAuthority(employees), [employees]);
  const apexCeo = useMemo(() => getCeoAuthority(employees), [employees]);
  const apexChetan = useMemo(() => getChetanAuthority(employees), [employees]);

  // 2. Full Enterprise Hierarchy (for HR & Super Admin)
  const fullDepartmentGroups = useMemo(() => buildEnterpriseHierarchy(employees), [employees]);

  // Available Branches List
  const availableBranches = useMemo(() => {
    const branches = new Set<string>();
    employees.forEach((e: any) => {
      if (e.branch) branches.add(e.branch.trim());
    });
    return Array.from(branches).filter(Boolean);
  }, [employees]);

  // 3. Department Manager Hierarchy Calculation
  const managerData = useMemo(() => {
    if (activeRole !== 'department_manager') return null;

    const mgrDept = currentUser.department || '';
    const normMgrDept = normalizeDeptName(mgrDept);

    const matchedMgr =
      employees.find(
        (e: any) =>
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

    const squadAll = getEmployeesUnderManager(employees, {
      name: matchedMgr.name,
      department: mgrDept,
      employeeCode: matchedMgr.employee_code,
    });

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
      totalSquadCount: directReports.length + 1,
    };
  }, [activeRole, currentUser, employees, apexDirector, apexCeo, apexChetan]);

  // 4. Employee (ESS) Hierarchy Calculation
  const employeeData = useMemo(() => {
    if (activeRole !== 'employee') return null;

    const empDept = currentUser.department || '';
    const normEmpDept = normalizeDeptName(empDept);

    const matchedEmployee =
      employees.find(
        (e: any) =>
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

    const allDeptMembers = getColleaguesForEmployee(
      employees,
      {
        id: matchedEmployee.id,
        name: matchedEmployee.name,
        department: empDept,
        employeeCode: matchedEmployee.employee_code,
      },
      true
    );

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

  // Collapse/Expand state management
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
          bgBadge: 'brand',
          dot: 'bg-blue-500',
          accentBorder: 'border-blue-500/30 dark:border-blue-500/40',
          headerBg: 'bg-blue-50/50 dark:bg-blue-950/20',
        };
      case 'salesmarketing':
        return {
          bgBadge: 'success',
          dot: 'bg-emerald-500',
          accentBorder: 'border-emerald-500/30 dark:border-emerald-500/40',
          headerBg: 'bg-emerald-50/50 dark:bg-emerald-950/20',
        };
      case 'dispatch':
        return {
          bgBadge: 'warning',
          dot: 'bg-amber-500',
          accentBorder: 'border-amber-500/30 dark:border-amber-500/40',
          headerBg: 'bg-amber-50/50 dark:bg-amber-950/20',
        };
      case 'account':
        return {
          bgBadge: 'purple',
          dot: 'bg-purple-500',
          accentBorder: 'border-purple-500/30 dark:border-purple-500/40',
          headerBg: 'bg-purple-50/50 dark:bg-purple-950/20',
        };
      case 'management':
        return {
          bgBadge: 'neutral',
          dot: 'bg-lime-500',
          accentBorder: 'border-lime-500/30 dark:border-lime-500/40',
          headerBg: 'bg-lime-50/40 dark:bg-lime-950/20',
        };
      case 'purchase':
        return {
          bgBadge: 'rose',
          dot: 'bg-rose-500',
          accentBorder: 'border-rose-500/30 dark:border-rose-500/40',
          headerBg: 'bg-rose-50/50 dark:bg-rose-950/20',
        };
      case 'qcqa':
        return {
          bgBadge: 'info',
          dot: 'bg-cyan-500',
          accentBorder: 'border-cyan-500/30 dark:border-cyan-500/40',
          headerBg: 'bg-cyan-50/50 dark:bg-cyan-950/20',
        };
      case 'store':
        return {
          bgBadge: 'pending',
          dot: 'bg-orange-500',
          accentBorder: 'border-orange-500/30 dark:border-orange-500/40',
          headerBg: 'bg-orange-50/50 dark:bg-orange-950/20',
        };
      case 'hradmin':
        return {
          bgBadge: 'brand',
          dot: 'bg-teal-500',
          accentBorder: 'border-teal-500/30 dark:border-teal-500/40',
          headerBg: 'bg-teal-50/50 dark:bg-teal-950/20',
        };
      default:
        return {
          bgBadge: 'neutral',
          dot: 'bg-slate-500',
          accentBorder: 'border-slate-200 dark:border-[var(--color-border)]',
          headerBg: 'bg-slate-50/50 dark:bg-[var(--surface-2)]/30',
        };
    }
  };

  // Filter helper for an individual employee
  const matchesEmployeeFilters = (emp: BackendEmployee) => {
    if (selectedBranchFilter !== 'all') {
      if ((emp.branch || '').toLowerCase() !== selectedBranchFilter.toLowerCase()) {
        return false;
      }
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchName = emp.name.toLowerCase().includes(q);
      const matchCode = (emp.employee_code || '').toLowerCase().includes(q);
      const matchDesig = (emp.designation || '').toLowerCase().includes(q);
      const matchBranch = (emp.branch || '').toLowerCase().includes(q);
      const matchDept = (emp.department || '').toLowerCase().includes(q);
      return matchName || matchCode || matchDesig || matchBranch || matchDept;
    }
    return true;
  };

  // Filtered department groups for HR / Super Admin
  const filteredEnterpriseDepartments = useMemo(() => {
    if (activeRole !== 'super_admin' && activeRole !== 'hr_manager') return [];

    let filtered = fullDepartmentGroups;

    // Filter by department pill / dropdown
    if (selectedDeptFilter !== 'all') {
      filtered = filtered.filter((d) => d.normalizedDept === selectedDeptFilter);
    }

    // Filter by search query or branch
    if (searchQuery.trim() || selectedBranchFilter !== 'all') {
      const q = searchQuery.toLowerCase().trim();
      filtered = filtered
        .map((dept) => {
          const matchingHeads = dept.heads.filter(matchesEmployeeFilters);
          const matchingMembers = dept.members.filter(matchesEmployeeFilters);
          const deptNameMatches =
            q.length > 0 &&
            (dept.department.toLowerCase().includes(q) || dept.displayName.toLowerCase().includes(q));

          if (
            (deptNameMatches && selectedBranchFilter === 'all') ||
            matchingHeads.length > 0 ||
            matchingMembers.length > 0
          ) {
            return {
              ...dept,
              heads: deptNameMatches && selectedBranchFilter === 'all' ? dept.heads : matchingHeads,
              members: deptNameMatches && selectedBranchFilter === 'all' ? dept.members : matchingMembers,
              totalCount:
                deptNameMatches && selectedBranchFilter === 'all'
                  ? dept.totalCount
                  : matchingHeads.length + matchingMembers.length,
            };
          }
          return null;
        })
        .filter(Boolean) as DepartmentGroup[];
    }

    return filtered;
  }, [fullDepartmentGroups, selectedDeptFilter, selectedBranchFilter, searchQuery, activeRole]);

  // Filtered direct reports for Department Manager
  const filteredManagerReports = useMemo(() => {
    if (!managerData) return [];
    return managerData.directReports.filter(matchesEmployeeFilters);
  }, [managerData, searchQuery, selectedBranchFilter]);

  // Filtered peer colleagues for Employee
  const filteredEmployeeColleagues = useMemo(() => {
    if (!employeeData) return [];
    return employeeData.peerColleagues.filter(matchesEmployeeFilters);
  }, [employeeData, searchQuery, selectedBranchFilter]);

  // Flat list of all visible filtered personnel for Card Directory View
  const allFilteredDirectoryEmployees = useMemo(() => {
    const list: Array<{ employee: BackendEmployee; roleCategory: string; groupTitle: string }> = [];

    if (activeRole === 'super_admin' || activeRole === 'hr_manager') {
      // Apex Board
      if (matchesEmployeeFilters(apexDirector)) {
        list.push({ employee: apexDirector, roleCategory: 'Executive Apex', groupTitle: 'Board of Directors' });
      }
      if (matchesEmployeeFilters(apexCeo)) {
        list.push({ employee: apexCeo, roleCategory: 'Executive Apex', groupTitle: 'Executive Office' });
      }
      if (matchesEmployeeFilters(apexChetan)) {
        list.push({ employee: apexChetan, roleCategory: 'Executive Apex', groupTitle: 'Board of Directors' });
      }

      // Department Heads & Members
      filteredEnterpriseDepartments.forEach((group) => {
        group.heads.forEach((h) => {
          list.push({ employee: h, roleCategory: 'Department Head', groupTitle: group.displayName });
        });
        group.members.forEach((m) => {
          list.push({ employee: m, roleCategory: 'Staff Member', groupTitle: group.displayName });
        });
      });
    } else if (activeRole === 'department_manager' && managerData) {
      if (matchesEmployeeFilters(apexDirector)) {
        list.push({ employee: apexDirector, roleCategory: 'Executive Apex', groupTitle: 'Top Authority' });
      }
      if (matchesEmployeeFilters(managerData.manager)) {
        list.push({ employee: managerData.manager, roleCategory: 'Department Head (You)', groupTitle: managerData.departmentName });
      }
      filteredManagerReports.forEach((rep) => {
        list.push({ employee: rep, roleCategory: 'Direct Report', groupTitle: managerData.departmentName });
      });
    } else if (activeRole === 'employee' && employeeData) {
      if (matchesEmployeeFilters(employeeData.primaryHead)) {
        list.push({ employee: employeeData.primaryHead, roleCategory: 'Reporting Manager', groupTitle: employeeData.departmentName });
      }
      if (matchesEmployeeFilters(employeeData.employee)) {
        list.push({ employee: employeeData.employee, roleCategory: 'You', groupTitle: employeeData.departmentName });
      }
      filteredEmployeeColleagues.forEach((colleague) => {
        list.push({ employee: colleague, roleCategory: 'Peer Colleague', groupTitle: employeeData.departmentName });
      });
    }

    return list;
  }, [
    activeRole,
    apexDirector,
    apexCeo,
    apexChetan,
    filteredEnterpriseDepartments,
    managerData,
    filteredManagerReports,
    employeeData,
    filteredEmployeeColleagues,
    searchQuery,
    selectedBranchFilter,
  ]);

  // Handle chart export
  const handleExportChart = () => {
    showToast('Exporting organizational hierarchy chart...');
    window.print();
  };

  const isFullEnterprise = activeRole === 'super_admin' || activeRole === 'hr_manager';

  const activeEmployees = useMemo(() => getActiveEmployees(employees), [employees]);

  // Counts for KPI Metric Cards
  const totalVisibleCount = isFullEnterprise
    ? activeEmployees.length
    : activeRole === 'department_manager'
    ? managerData?.totalSquadCount || 0
    : employeeData?.totalTeamCount || 0;

  const departmentCount = isFullEnterprise
    ? fullDepartmentGroups.length
    : 1;

  // ============================================================================
  // RENDER: EXECUTIVE APEX CARD (Level 1 Peer Tier: Ghanshyam, Rahul, Chetan)
  // ============================================================================
  const renderExecutiveCard = (
    emp: BackendEmployee,
    config: {
      tierTitle: string;
      roleSubtitle: string;
      isSelf?: boolean;
      badgeVariant: 'brand' | 'purple' | 'success' | 'neutral';
      accentBorder: string;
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
        className={`relative w-full rounded-2xl bg-white dark:bg-[var(--surface-1)] p-5 sm:p-6 border transition-all duration-200 shadow-glass-card ${
          isMatchesSearch
            ? 'ring-2 ring-amber-400 border-amber-400'
            : config.accentBorder
        } ${config.glowShadow}`}
      >
        {/* Tier Header Tag */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <Badge variant={config.badgeVariant} className="text-[10px] font-bold">
            <Crown className="w-3 h-3 mr-1" />
            {config.tierTitle}
          </Badge>

          {config.isSelf && (
            <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
              YOU (LOGGED IN)
            </span>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
          <div className="relative shrink-0">
            <Avatar
              src={emp.avatar}
              name={emp.name}
              className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl ring-2 ring-slate-200 dark:ring-[var(--surface-3)] shadow-xs"
            />
            <span
              className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-black ring-2 ring-white dark:ring-[var(--surface-1)] ${
                emp.status === 'active'
                  ? 'bg-emerald-500 text-white'
                  : 'bg-amber-500 text-white'
              }`}
            >
              ✓
            </span>
          </div>

          <div className="flex-1 text-center sm:text-left min-w-0">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                {emp.name}
              </h3>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 border border-slate-200/60 dark:border-[var(--color-border)]">
                #{emp.employee_code}
              </span>
            </div>

            <p className="text-xs font-semibold text-brand-600 dark:text-brand-400 mt-0.5">
              {emp.designation}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              {config.roleSubtitle}
            </p>

            <div className="mt-2 text-[10px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-[var(--surface-2)] rounded-xl px-2.5 py-1.5 border border-slate-200/60 dark:border-[var(--color-border)] text-left leading-relaxed">
              <span className="font-bold text-slate-800 dark:text-white uppercase text-[9px] tracking-wider">
                Mandate:
              </span>{' '}
              {config.scopeDescription}
            </div>

            {/* Micro Details Row */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 mt-3 pt-3 border-t border-slate-100 dark:border-[var(--color-border)] text-[11px] text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1">
                <MapPin className="w-3 h-3 text-slate-400" />
                {emp.branch || 'Head Office'}
              </span>
              <span className="flex items-center gap-1">
                <Building2 className="w-3 h-3 text-slate-400" />
                {emp.department || 'Management'}
              </span>
              {emp.email && (
                <a
                  href={`mailto:${emp.email}`}
                  className="flex items-center gap-1 hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                >
                  <Mail className="w-3 h-3 text-slate-400" />
                  <span className="truncate max-w-[130px]">{emp.email}</span>
                </a>
              )}
            </div>
          </div>

          {canViewEmployeeProfile(currentUser, emp) ? (
            <button
              onClick={() => viewEmployeeDetail(emp)}
              className="px-3 py-1.5 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-200 text-xs font-semibold transition-all flex items-center gap-1.5 self-center sm:self-start shrink-0 cursor-pointer shadow-2xs"
            >
              <span>Profile</span>
              <ExternalLink className="w-3 h-3 text-slate-400" />
            </button>
          ) : (
            <div className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-[var(--surface-2)] text-slate-500 text-[10px] font-semibold flex items-center gap-1 self-center sm:self-start shrink-0">
              <Lock className="w-3 h-3 text-slate-400" />
              <span>Dossier</span>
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
      (currentUser.employeeCode &&
        (currentUser.employeeCode === apexDirector.employee_code ||
          currentUser.employeeCode === 'DIR-111' ||
          currentUser.employeeCode === '111')) ||
        (currentUser.name && currentUser.name.toLowerCase().includes('ghanshyam'))
    );

    const isCeoSelf = Boolean(
      (currentUser.employeeCode && currentUser.employeeCode === apexCeo.employee_code) ||
        (currentUser.name &&
          (currentUser.name.toLowerCase().includes('rahul maru') ||
            currentUser.name.toLowerCase().includes('maru rahul')))
    );

    const isChetanSelf = Boolean(
      (currentUser.employeeCode &&
        (currentUser.employeeCode === apexChetan.employee_code ||
          currentUser.employeeCode === '112' ||
          currentUser.employeeCode === 'DIR-112')) ||
        (currentUser.name && currentUser.name.toLowerCase().includes('chetan'))
    );

    return (
      <div className="flex flex-col items-center w-full">
        {/* Tier Header Tag */}
        <div className="mb-4 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-slate-900 text-white dark:bg-[var(--surface-2)] dark:text-slate-200 border border-slate-700/60 dark:border-[var(--color-border)] shadow-xs">
            <Crown className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-[10px] font-bold uppercase tracking-widest">{titleTag}</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[10px] font-medium text-slate-300">3 Co-Executive Leaders</span>
          </div>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1">
            Equal Apex Tier • Strategic Governance & Executive Management (Ghanshyam • Rahul • Chetan)
          </p>
        </div>

        {/* 3 Executive Cards on the SAME LEVEL in a 3-Column Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 w-full max-w-7xl">
          {/* Card 1: Director Ghanshyambhai Chovatiya */}
          {renderExecutiveCard(apexDirector, {
            tierTitle: 'DIRECTOR • LEVEL 1 APEX',
            roleSubtitle: 'CMK Corporate Executive • Board & Super Administrator',
            isSelf: isDirectorSelf,
            badgeVariant: 'brand',
            accentBorder: 'border-indigo-200/80 dark:border-indigo-800/60',
            glowShadow: 'hover:shadow-md',
            scopeDescription: 'Enterprise Board Governance, Corporate Strategy & Capital Oversight',
          })}

          {/* Card 2: CEO Maru Rahul Nanjibhai */}
          {renderExecutiveCard(apexCeo, {
            tierTitle: 'CEO • LEVEL 1 APEX',
            roleSubtitle: 'Chief Executive Officer • Executive Operations & Strategy',
            isSelf: isCeoSelf,
            badgeVariant: 'success',
            accentBorder: 'border-emerald-200/80 dark:border-emerald-800/60',
            glowShadow: 'hover:shadow-md',
            scopeDescription: 'Operational Execution, Multi-Division Direction & Squad Performance',
          })}

          {/* Card 3: Director Chetanbhai Kothiya */}
          {renderExecutiveCard(apexChetan, {
            tierTitle: 'DIRECTOR • LEVEL 1 APEX',
            roleSubtitle: 'CMK Corporate Executive • Director & Board Member',
            isSelf: isChetanSelf,
            badgeVariant: 'purple',
            accentBorder: 'border-purple-200/80 dark:border-purple-800/60',
            glowShadow: 'hover:shadow-md',
            scopeDescription: 'Corporate Direction, Enterprise Growth, Strategic Alliances & Governance',
          })}
        </div>

        {/* Tree Line Connector: Horizontal Link between the 3 Leaders, then vertical drop down */}
        <div className="relative w-full max-w-5xl mt-4 flex flex-col items-center">
          <div className="hidden xl:flex items-center justify-between w-full relative h-6">
            <div className="w-0.5 h-6 bg-indigo-400 absolute left-[16.66%] -translate-x-1/2 top-0" />
            <div className="w-0.5 h-6 bg-emerald-400 absolute left-1/2 -translate-x-1/2 top-0" />
            <div className="w-0.5 h-6 bg-purple-400 absolute left-[83.33%] -translate-x-1/2 top-0" />

            <div className="w-[66.66%] mx-auto h-0.5 bg-gradient-to-r from-indigo-400 via-emerald-400 to-purple-400 relative top-6">
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white dark:bg-[var(--surface-1)] px-3 py-0.5 rounded-full border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span className="text-[9px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Executive Board Connection
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
              </div>
            </div>
          </div>

          <div className="w-0.5 h-8 bg-slate-300 dark:bg-[var(--surface-3)] mt-6 xl:mt-6" />
          <div className="w-3.5 h-3.5 rounded-full bg-slate-600 dark:bg-slate-400 ring-4 ring-white dark:ring-[var(--surface-1)] shadow-2xs" />
          <div className="w-0.5 h-6 bg-slate-300 dark:bg-[var(--surface-3)]" />
        </div>
      </div>
    );
  };

  // ============================================================================
  // RENDER: INDIVIDUAL EMPLOYEE CARD (Standardized with Tasks View Design)
  // ============================================================================
  const renderEmployeeCard = (
    emp: BackendEmployee,
    options?: {
      isCurrentUser?: boolean;
      isManager?: boolean;
      customBadge?: string;
    }
  ) => {
    const isSelf = options?.isCurrentUser;
    const isMgr = options?.isManager;

    return (
      <div
        key={emp.id || emp.employee_code}
        className={`group relative p-4 rounded-xl transition-all duration-200 bg-white dark:bg-[var(--surface-1)] border flex flex-col justify-between space-y-3 cursor-pointer ${
          isSelf
            ? 'border-brand-500/80 ring-2 ring-brand-500/20 shadow-xs bg-brand-50/10 dark:bg-brand-950/20'
            : isMgr
            ? 'border-slate-300 dark:border-[var(--color-border)] shadow-2xs hover:shadow-sm hover:border-slate-400 dark:hover:border-slate-600'
            : 'border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs hover:shadow-sm hover:border-slate-300 dark:hover:border-slate-600'
        }`}
        onClick={() => {
          if (canViewEmployeeProfile(currentUser, emp)) {
            viewEmployeeDetail(emp);
          }
        }}
      >
        <div className="space-y-3">
          {/* Card Top: Badges and Role */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant={isSelf ? 'brand' : isMgr ? 'purple' : 'neutral'}
                className="text-[10px]"
              >
                {options?.customBadge || (isSelf ? 'YOU' : isMgr ? 'LEAD' : 'STAFF')}
              </Badge>

              <span
                className={`w-2 h-2 rounded-full ${
                  emp.status === 'active' ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
                title={emp.status === 'active' ? 'Active' : 'On Leave / Inactive'}
              />
            </div>

            <span className="text-[10px] font-mono font-bold text-slate-400 dark:text-slate-500">
              #{emp.employee_code}
            </span>
          </div>

          {/* Avatar and Info */}
          <div className="flex items-start gap-3">
            <div className="relative shrink-0">
              <Avatar
                src={emp.avatar}
                name={emp.name}
                className={`w-11 h-11 rounded-xl ring-2 ${
                  isSelf
                    ? 'ring-brand-500/60'
                    : 'ring-slate-100 dark:ring-[var(--surface-3)]'
                }`}
              />
            </div>

            <div className="min-w-0 flex-1">
              <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">
                {emp.name}
              </h4>

              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {emp.designation || 'Staff Member'}
              </p>

              <div className="flex flex-wrap items-center gap-1.5 mt-2 text-[10px] text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1 bg-slate-50 dark:bg-[var(--surface-2)] px-2 py-0.5 rounded-md border border-slate-200/60 dark:border-[var(--color-border)] font-medium">
                  <MapPin className="w-2.5 h-2.5 text-slate-400" />
                  {emp.branch || 'Indore'}
                </span>
                <span className="bg-slate-50 dark:bg-[var(--surface-2)] px-2 py-0.5 rounded-md border border-slate-200/60 dark:border-[var(--color-border)] font-mono text-[9px]">
                  {emp.shift ? emp.shift.split('(')[0].trim() : 'General'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Card Footer */}
        <div
          className="pt-2.5 border-t border-slate-100 dark:border-[var(--color-border)] flex items-center justify-between text-xs"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-1.5 text-slate-400 dark:text-slate-500">
            {emp.phone && (
              <a
                href={`tel:${emp.phone}`}
                className="p-1 rounded-lg hover:text-brand-600 dark:hover:text-brand-400 hover:bg-slate-100 dark:hover:bg-[var(--surface-2)] transition-colors"
                title={`Call ${emp.phone}`}
              >
                <Phone className="w-3.5 h-3.5" />
              </a>
            )}
            {emp.email && (
              <a
                href={`mailto:${emp.email}`}
                className="p-1 rounded-lg hover:text-brand-600 dark:hover:text-brand-400 hover:bg-slate-100 dark:hover:bg-[var(--surface-2)] transition-colors"
                title={`Email ${emp.email}`}
              >
                <Mail className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          {canViewEmployeeProfile(currentUser, emp) ? (
            <button
              onClick={() => viewEmployeeDetail(emp)}
              className="text-[10px] font-semibold text-slate-700 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-400 flex items-center gap-1 cursor-pointer bg-slate-50 dark:bg-[var(--surface-2)] hover:bg-slate-100 dark:hover:bg-[var(--surface-3)] px-2.5 py-1 rounded-lg transition-colors border border-slate-200/60 dark:border-[var(--color-border)]"
            >
              <span>{isSelf ? 'My Dossier' : 'Dossier'}</span>
              <ExternalLink className="w-2.5 h-2.5 text-slate-400" />
            </button>
          ) : (
            <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 flex items-center gap-1 bg-slate-50 dark:bg-[var(--surface-2)] px-2 py-0.5 rounded-lg border border-slate-200/60 dark:border-[var(--color-border)]">
              <Lock className="w-2.5 h-2.5 text-slate-400" />
              <span>Restricted</span>
            </span>
          )}
        </div>
      </div>
    );
  };

  // ============================================================================
  // RENDER: DIRECTORY CARD GRID VIEW (Alternative to Tree View)
  // ============================================================================
  const renderDirectoryCardsView = () => {
    if (allFilteredDirectoryEmployees.length === 0) {
      return (
        <div className="py-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] mx-auto flex items-center justify-center text-slate-400">
            <Users className="w-6 h-6" />
          </div>
          <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">
            No personnel found matching your criteria
          </h4>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Try adjusting your search query, branch filter, or department selection.
          </p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setSearchQuery('');
              setSelectedDeptFilter('all');
              setSelectedBranchFilter('all');
            }}
            className="text-xs rounded-xl"
          >
            Reset Filters
          </Button>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            Showing <span className="font-bold text-slate-900 dark:text-white">{allFilteredDirectoryEmployees.length}</span> personnel across selected scope
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {allFilteredDirectoryEmployees.map(({ employee, roleCategory }) =>
            renderEmployeeCard(employee, {
              isCurrentUser: Boolean(
                (currentUser.employeeCode && employee.employee_code === currentUser.employeeCode) ||
                (currentUser.id && employee.id === currentUser.id)
              ),
              isManager: roleCategory.includes('Head') || roleCategory.includes('Apex'),
              customBadge: roleCategory,
            })
          )}
        </div>
      </div>
    );
  };

  // ============================================================================
  // VIEW 1: SUPER ADMIN & HR FULL ENTERPRISE TREE
  // ============================================================================
  const renderHRFullTree = () => (
    <div className="space-y-8">
      {/* LEVEL 1: APEX EXECUTIVE NODES (DIRECTOR, CEO, CHETAN - SAME LEVEL) */}
      {renderApexLevel('EXECUTIVE CO-GOVERNANCE • LEVEL 1 APEX')}

      {/* LEVEL 2: DEPARTMENT BRANCHES */}
      <div className="space-y-6">
        <div className="text-center">
          <span className="text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full bg-slate-100 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-[var(--color-border)]">
            LEVEL 2: DEPARTMENTAL DIVISIONS & SQUADS ({filteredEnterpriseDepartments.length} DIVISIONS)
          </span>
        </div>

        {filteredEnterpriseDepartments.length === 0 ? (
          <div className="py-12 text-center space-y-3 bg-white dark:bg-[var(--surface-1)] rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)]">
            <Users className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto" />
            <h3 className="text-sm font-bold text-slate-800 dark:text-white">
              No personnel match your current filters
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Try resetting your search query or choosing "All Departments".
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setSearchQuery('');
                setSelectedDeptFilter('all');
                setSelectedBranchFilter('all');
              }}
              className="text-xs rounded-xl"
            >
              Reset Filters
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5">
            {filteredEnterpriseDepartments.map((group) => {
              const isCollapsed = !!collapsedDepts[group.normalizedDept];
              const theme = getDeptColorTheme(group.normalizedDept);

              return (
                <div
                  key={group.normalizedDept}
                  className="bg-white dark:bg-[var(--surface-1)] rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs overflow-hidden transition-all"
                >
                  {/* Department Group Header */}
                  <div
                    onClick={() => toggleDept(group.normalizedDept)}
                    className={`p-4 sm:p-5 ${theme.headerBg} border-b border-slate-100 dark:border-[var(--color-border)] flex items-center justify-between cursor-pointer hover:opacity-95 transition-all select-none`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-2.5 h-7 rounded-full ${theme.dot} shrink-0`} />
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                            {group.displayName}
                          </h3>
                          <Badge variant={theme.bgBadge as any} className="text-[10px]">
                            {group.department}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                          {group.heads.length} Head{group.heads.length === 1 ? '' : 's'} •{' '}
                          {group.members.length} Squad Member{group.members.length === 1 ? '' : 's'} •{' '}
                          {group.totalCount} Total Workforce
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-white/80 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 border border-slate-200/60 dark:border-[var(--color-border)]">
                        {group.totalCount} Members
                      </span>
                      <button
                        type="button"
                        className="p-1.5 rounded-lg bg-white/80 dark:bg-[var(--surface-2)] hover:bg-white dark:hover:bg-[var(--surface-3)] text-slate-600 dark:text-slate-400 transition-colors"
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
                    <div className="p-5 sm:p-6 space-y-6">
                      {/* Department Heads */}
                      <div>
                        <div className="flex items-center gap-2 mb-3">
                          <Crown className="w-3.5 h-3.5 text-amber-500" />
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Department Leadership / Head ({group.heads.length})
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

                      {/* Under-Working Members */}
                      {group.members.length > 0 && (
                        <div className="pt-2">
                          <div className="flex items-center gap-3 mb-4">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                              Squad Members & Operatives ({group.members.length})
                            </span>
                            <div className="flex-1 h-px bg-slate-100 dark:bg-[var(--color-border)]" />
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
  // VIEW 2: DEPARTMENT MANAGER SCOPED TREE
  // ============================================================================
  const renderDeptManagerTree = () => {
    if (!managerData) return null;

    return (
      <div className="space-y-8">
        {/* Scoping Notice */}
        <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0" />
            <div>
              <p className="font-bold text-blue-950 dark:text-blue-200">
                Department Manager Scoped Hierarchy: {managerData.departmentName}
              </p>
              <p className="text-blue-700 dark:text-blue-400 text-[11px] mt-0.5">
                Displaying vertical reporting chain: Top Authority → You (Department Head) → Under-working team members. Other departments strictly excluded.
              </p>
            </div>
          </div>
          <Badge variant="brand" className="text-[10px]">
            {managerData.directReports.length} Direct Reports
          </Badge>
        </div>

        {/* STEP 1: TOP EXECUTIVE AUTHORITIES */}
        <div>
          <div className="text-center mb-3">
            <span className="text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-slate-900 text-white dark:bg-[var(--surface-2)]">
              STEP 1: TOP EXECUTIVE AUTHORITIES (CO-GOVERNANCE APEX)
            </span>
          </div>
          {renderApexLevel('TOP EXECUTIVE CO-AUTHORITY')}
        </div>

        {/* STEP 2: THE MANAGER THEMSELVES */}
        <div className="flex flex-col items-center">
          <div className="text-center mb-3">
            <span className="text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-blue-600 text-white shadow-2xs">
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
          <div className="w-0.5 h-8 bg-slate-300 dark:bg-[var(--surface-3)] mt-2" />
          <div className="w-3 h-3 rounded-full bg-blue-500 ring-4 ring-white dark:ring-[var(--surface-1)]" />
          <div className="w-0.5 h-6 bg-slate-300 dark:bg-[var(--surface-3)]" />
        </div>

        {/* STEP 3: UNDER-WORKING EMPLOYEES */}
        <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)] p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[var(--color-border)]">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Under-Working Squad Personnel
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Operatives and team members reporting directly under your departmental command
              </p>
            </div>
            <Badge variant="brand" className="text-[10px]">
              {filteredManagerReports.length} Active Personnel
            </Badge>
          </div>

          {filteredManagerReports.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs font-medium">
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
  // VIEW 3: EMPLOYEE SCOPED TREE
  // ============================================================================
  const renderEmployeeTree = () => {
    if (!employeeData) return null;

    return (
      <div className="space-y-8">
        {/* Scoping Notice */}
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <p className="font-bold text-emerald-950 dark:text-emerald-200">
                Team Hierarchy & Reporting Chain: {employeeData.departmentName}
              </p>
              <p className="text-emerald-700 dark:text-emerald-400 text-[11px] mt-0.5">
                Displaying your reporting manager and all your peer colleagues in your department.
              </p>
            </div>
          </div>
          <Badge variant="success" className="text-[10px]">
            {employeeData.peerColleagues.length} Teammates
          </Badge>
        </div>

        {/* STEP 1: REPORTING MANAGER */}
        <div className="flex flex-col items-center">
          <div className="text-center mb-3">
            <span className="text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-slate-900 text-white dark:bg-[var(--surface-2)] shadow-2xs">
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
          <div className="w-0.5 h-8 bg-slate-300 dark:bg-[var(--surface-3)] mt-2" />
          <div className="w-3 h-3 rounded-full bg-emerald-500 ring-4 ring-white dark:ring-[var(--surface-1)]" />
          <div className="w-0.5 h-6 bg-slate-300 dark:bg-[var(--surface-3)]" />
        </div>

        {/* STEP 2: THE EMPLOYEE (YOU) */}
        <div className="flex flex-col items-center">
          <div className="text-center mb-3">
            <span className="text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-brand-600 text-white shadow-2xs">
              STEP 2: YOU (LOGGED IN EMPLOYEE)
            </span>
          </div>

          <div className="w-full max-w-xl">
            {renderEmployeeCard(employeeData.employee, {
              isCurrentUser: true,
              customBadge: 'YOU (LOGGED IN)',
            })}
          </div>

          {/* Connector down to Peer Colleagues */}
          <div className="w-0.5 h-8 bg-slate-300 dark:bg-[var(--surface-3)] mt-2" />
          <div className="w-3 h-3 rounded-full bg-slate-400 ring-4 ring-white dark:ring-[var(--surface-1)]" />
          <div className="w-0.5 h-6 bg-slate-300 dark:bg-[var(--surface-3)]" />
        </div>

        {/* STEP 3: PEER COLLEAGUES */}
        <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)] p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[var(--color-border)]">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Your Department Colleagues & Peers
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Teammates working alongside you in {employeeData.departmentName}
              </p>
            </div>
            <Badge variant="neutral" className="text-[10px]">
              {filteredEmployeeColleagues.length} Teammates
            </Badge>
          </div>

          {filteredEmployeeColleagues.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs font-medium">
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
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* 1. TOP HEADER & MODE CONTROLS (Inspired by Task Page Top Switcher) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[var(--surface-1)] p-2 rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs flex items-center gap-2">
            <GitFork className="w-3.5 h-3.5" />
            <span>Organizational Architecture</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-700 dark:bg-slate-200 font-mono font-bold tabular-nums">
              {totalVisibleCount}
            </span>
          </div>

          <Badge variant="brand" className="text-[10px] hidden md:inline-flex">
            {activeRole === 'super_admin'
              ? 'ROOT GOVERNANCE'
              : activeRole === 'hr_manager'
              ? 'ENTERPRISE SCOPE'
              : activeRole === 'department_manager'
              ? 'DEPARTMENT SQUAD'
              : 'EMPLOYEE ESS'}
          </Badge>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <Button
            size="sm"
            variant="outline"
            onClick={handleExportChart}
            icon={<Download className="w-3.5 h-3.5" />}
            className="text-xs rounded-xl"
          >
            Export Chart
          </Button>
        </div>
      </div>

      {/* 2. METRIC CARDS GRID (Inspired by Task Page Metric Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Visible Workforce"
          value={totalVisibleCount}
          subtitle={
            isFullEnterprise
              ? 'Active enterprise personnel'
              : activeRole === 'department_manager'
              ? 'Direct squad members'
              : 'Department team members'
          }
          icon={Users}
          accentColor="brand"
        />
        <MetricCard
          title="Executive Apex Board"
          value="3"
          subtitle="Ghanshyam • Rahul • Chetan"
          icon={Crown}
          accentColor="purple"
        />
        <MetricCard
          title="Divisions & Squads"
          value={departmentCount}
          subtitle={
            isFullEnterprise
              ? 'Operational divisions'
              : managerData?.departmentName || employeeData?.departmentName || 'Team'
          }
          icon={Building2}
          accentColor="blue"
        />
        <MetricCard
          title="Governance Architecture"
          value={isFullEnterprise ? '3-Tier' : '2-Tier'}
          subtitle={
            isFullEnterprise
              ? 'Apex → Heads → Squad members'
              : 'Vertical reporting chain'
          }
          icon={ShieldCheck}
          accentColor="emerald"
        />
      </div>

      {/* 3. MAIN CARD CONTAINER WITH FILTER & LAYOUT SWITCHER (Inspired by Task Page Main Card) */}
      <Card>
        {/* Title, Subtitle, and View Toggles */}
        <div className="space-y-4 mb-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {isFullEnterprise
                  ? 'Enterprise Organizational Hierarchy'
                  : activeRole === 'department_manager'
                  ? `${managerData?.departmentName || 'Department'} Reporting Hierarchy`
                  : `${employeeData?.departmentName || 'Team'} Hierarchy & Reporting Chain`}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Explore reporting relationships, leadership tiers, squad members, and contact dossiers
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Tree View Expand/Collapse Actions */}
              {isFullEnterprise && viewMode === 'tree' && (
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={expandAll}
                    className="text-xs rounded-xl"
                  >
                    Expand All
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={collapseAll}
                    className="text-xs rounded-xl"
                  >
                    Collapse All
                  </Button>
                </div>
              )}

              {/* View Mode Toggle: Interactive Tree View vs Directory Card Grid View */}
              <div className="flex items-center p-1 bg-slate-100 dark:bg-[var(--surface-2)] rounded-xl border border-slate-200/60 dark:border-[var(--color-border)]">
                <button
                  type="button"
                  onClick={() => setViewMode('tree')}
                  title="Interactive Tree View"
                  className={`p-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 text-xs font-semibold ${
                    viewMode === 'tree'
                      ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <GitFork className="w-4 h-4" />
                  <span className="hidden sm:inline">Tree View</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  title="Directory Card View"
                  className={`p-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 text-xs font-semibold ${
                    viewMode === 'cards'
                      ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Grid className="w-4 h-4" />
                  <span className="hidden sm:inline">Card Grid</span>
                </button>
              </div>
            </div>
          </div>

          {/* Filter and Search Input Row (Matching Task Page Grid Filter Format) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-2 border-t border-slate-100 dark:border-[var(--color-border)] text-xs">
            {/* Search Input */}
            <div className="lg:col-span-2 relative">
              <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, code (#12), designation, branch..."
                className="w-full pl-9 pr-7 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 text-xs transition-colors"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Department Filter (for HR & Super Admin) */}
            {isFullEnterprise && (
              <div className="lg:col-span-2">
                <select
                  value={selectedDeptFilter}
                  onChange={(e) => setSelectedDeptFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 text-xs focus:outline-none cursor-pointer"
                >
                  <option value="all">All Departments ({activeEmployees.length})</option>
                  {fullDepartmentGroups.map((d) => (
                    <option key={d.normalizedDept} value={d.normalizedDept}>
                      {d.displayName} ({d.totalCount})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Branch Filter */}
            <div className={isFullEnterprise ? 'lg:col-span-1' : 'lg:col-span-2'}>
              <select
                value={selectedBranchFilter}
                onChange={(e) => setSelectedBranchFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 text-xs focus:outline-none cursor-pointer"
              >
                <option value="all">All Branches</option>
                {availableBranches.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            {/* Reset Action */}
            <div className="flex items-center gap-2">
              {searchQuery || selectedDeptFilter !== 'all' || selectedBranchFilter !== 'all' ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedDeptFilter('all');
                    setSelectedBranchFilter('all');
                  }}
                  className="text-xs text-brand-600 dark:text-brand-400 hover:underline font-semibold"
                >
                  Reset Filters
                </button>
              ) : (
                <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                  Filters ready
                </span>
              )}
            </div>
          </div>

          {/* Department Quick Filter Pills (for HR & Super Admin) */}
          {isFullEnterprise && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs pt-1">
              <button
                type="button"
                onClick={() => setSelectedDeptFilter('all')}
                className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  selectedDeptFilter === 'all'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-2xs'
                    : 'bg-slate-100 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[var(--surface-3)]'
                }`}
              >
                All ({activeEmployees.length})
              </button>
              {fullDepartmentGroups.map((d) => {
                const isSelected = selectedDeptFilter === d.normalizedDept;
                return (
                  <button
                    key={d.normalizedDept}
                    type="button"
                    onClick={() => setSelectedDeptFilter(d.normalizedDept)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-2xs'
                        : 'bg-slate-100 dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[var(--surface-3)]'
                    }`}
                  >
                    <span>{d.displayName.split('&')[0].trim()}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                        isSelected
                          ? 'bg-white/20 text-white dark:bg-black/20 dark:text-black'
                          : 'bg-slate-200 dark:bg-[var(--surface-3)] text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {d.totalCount}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 4. CONTENT RENDER: DIRECTORY CARD GRID OR CONNECTED TREE */}
        {viewMode === 'cards' ? (
          renderDirectoryCardsView()
        ) : isFullEnterprise ? (
          renderHRFullTree()
        ) : activeRole === 'department_manager' ? (
          renderDeptManagerTree()
        ) : (
          renderEmployeeTree()
        )}
      </Card>
    </div>
  );
};
