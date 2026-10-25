import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  ChevronDown,
  Pin,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  LogOut,
  Settings,
  HelpCircle,
} from 'lucide-react';
import { getEmployeesUnderManager } from '../../utils/employeeScoping';
import { useISTDate } from '../../utils/istDate';
import {
  SIDEBAR_GROUPS,
  ALL_MENU_ITEMS,
  MenuItemConfig,
  getPins,
  setPins,
  getGroupState,
  setGroupState,
  getSidebarCollapsed,
  setSidebarCollapsed,
} from './sidebarConfig';

interface SidebarProps {
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
  onOpenCommandPalette?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpenMobile = false,
  onCloseMobile,
  onOpenCommandPalette,
}) => {
  const {
    activeTab,
    setActiveTab,
    currentUser,
    activeRole,
    dashboardViewMode,
    logout,
    employees,
    leaveRequests,
    showToast,
    dailyActivityReports,
    companyEvents,
  } = useHRMS();

  // Desktop rail collapsed state
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => getSidebarCollapsed());

  const handleToggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      setSidebarCollapsed(next);
      return next;
    });
  };

  // Group collapsed/expanded state
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => {
    const saved = getGroupState(currentUser?.id || 'default');
    const initial: Record<string, boolean> = {};
    SIDEBAR_GROUPS.forEach((g) => {
      initial[g.id] = saved[g.id] !== undefined ? saved[g.id] : g.defaultExpanded;
    });
    return initial;
  });

  // Pinned items state
  const [pinnedItemIds, setPinnedItemIds] = useState<string[]>(() =>
    getPins(currentUser?.id || 'default')
  );

  // Sync group collapse changes to localStorage
  const toggleGroup = useCallback((groupId: string) => {
    setExpandedGroups((prev) => {
      const next = { ...prev, [groupId]: !prev[groupId] };
      setGroupState(currentUser?.id || 'default', next);
      return next;
    });
  }, [currentUser?.id]);

  // Auto-expand group containing activeTab
  useEffect(() => {
    for (const group of SIDEBAR_GROUPS) {
      if (group.items.some((item) => item.id === activeTab)) {
        if (!expandedGroups[group.id]) {
          setExpandedGroups((prev) => {
            const next = { ...prev, [group.id]: true };
            setGroupState(currentUser?.id || 'default', next);
            return next;
          });
        }
        break;
      }
    }
  }, [activeTab, expandedGroups, currentUser?.id]);

  // Pin toggling (max 5)
  const handleTogglePin = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const isPinned = pinnedItemIds.includes(id);
    if (isPinned) {
      const next = pinnedItemIds.filter((p) => p !== id);
      setPinnedItemIds(next);
      setPins(currentUser?.id || 'default', next);
      showToast('Shortcut removed from pinned.');
    } else {
      if (pinnedItemIds.length >= 5) {
        showToast('Maximum 5 pinned shortcuts reached.');
        return;
      }
      const next = [...pinnedItemIds, id];
      setPinnedItemIds(next);
      setPins(currentUser?.id || 'default', next);
      showToast('Pinned to top shortcuts.');
    }
  };

  // Actionable badge computation (pending counts capped at 99+)
  const pendingHrLeavesCount = useMemo(() => {
    const count = (leaveRequests || []).filter(
      (r) => r.status === 'pending_hr' || (r.status === 'pending' && r.managerApprovalStatus === 'approved')
    ).length;
    return count > 0 ? (count > 99 ? '99+' : `${count}`) : undefined;
  }, [leaveRequests]);

  const squadEmployees = useMemo(() => {
    return getEmployeesUnderManager(employees, currentUser);
  }, [employees, currentUser]);

  const pendingSquadLeavesCount = useMemo(() => {
    const count = (leaveRequests || []).filter((l) => {
      const isPending = l.status === 'pending_manager' || l.status === 'pending';
      if (!isPending) return false;
      return (
        squadEmployees.some((e) => e.employee_code === l.employeeId || e.name === l.employeeName) ||
        (currentUser.department && l.department?.toLowerCase() === currentUser.department.toLowerCase())
      );
    }).length;
    return count > 0 ? (count > 99 ? '99+' : `${count}`) : undefined;
  }, [leaveRequests, squadEmployees, currentUser]);

  const pendingDirectReportsLeavesCount = useMemo(() => {
    const myName = (currentUser.name || '').toLowerCase().trim();
    const myCode = currentUser.employeeCode;
    const myId = currentUser.id?.replace('usr-', '');

    const count = (leaveRequests || []).filter((l) => {
      const isPending = l.status === 'pending_manager' || (l.status === 'pending' && l.managerApprovalStatus !== 'approved');
      if (!isPending) return false;

      // Exclude employee's own requests
      const empName = (l.employeeName || '').toLowerCase();
      const empId = (l.employeeId || '').toLowerCase();
      if (empName === myName || (myCode && empId === myCode.toLowerCase()) || (myId && empId === myId.toLowerCase())) {
        return false;
      }

      if (l.reportingManagerId && (l.reportingManagerId === myId || l.reportingManagerId === myCode)) return true;
      if (
        l.reportingManager &&
        (l.reportingManager.toLowerCase().trim() === myName ||
          l.reportingManager.toLowerCase().includes(myName) ||
          myName.includes(l.reportingManager.toLowerCase().trim()))
      ) return true;
      if (
        (l as any).reporting_manager &&
        ((l as any).reporting_manager.toLowerCase().trim() === myName ||
          (l as any).reporting_manager.toLowerCase().includes(myName) ||
          myName.includes((l as any).reporting_manager.toLowerCase().trim()))
      ) return true;

      const emp = (employees || []).find(
        (e) => e.employee_code === l.employeeId || e.id === l.employeeId || e.name === l.employeeName
      );
      if (emp) {
        const empMgr = (emp.reporting_manager || emp.reportingManager || (emp as any).reportingManagerName || '').toLowerCase().trim();
        const empMgrId = emp.reportingManagerId || (emp as any).reporting_manager_id;
        if (empMgrId && (empMgrId === myId || empMgrId === myCode)) return true;
        if (empMgr && (empMgr === myName || empMgr.includes(myName) || myName.includes(empMgr))) return true;
      }

      return false;
    }).length;

    return count > 0 ? (count > 99 ? '99+' : `${count}`) : undefined;
  }, [leaveRequests, currentUser, employees]);

  const todayStr = useISTDate();
  const pendingDARCount = useMemo(() => {
    const submittedEmployeeCodes = new Set(
      (dailyActivityReports || [])
        .filter((r) => (r.reportDate || r.date) === todayStr)
        .map((r) => r.employeeId)
    );

    if (activeRole === 'department_manager') {
      const count = squadEmployees.filter(
        (emp) => !submittedEmployeeCodes.has(emp.employee_code) && !submittedEmployeeCodes.has(emp.id)
      ).length;
      return count > 0 ? (count > 99 ? '99+' : `${count}`) : undefined;
    }

    if (activeRole === 'super_admin' || activeRole === 'hr_manager') {
      const count = (employees || []).filter(
        (emp) => !submittedEmployeeCodes.has(emp.employee_code) && !submittedEmployeeCodes.has(emp.id)
      ).length;
      return count > 0 ? (count > 99 ? '99+' : `${count}`) : undefined;
    }

    return undefined;
  }, [dailyActivityReports, todayStr, activeRole, squadEmployees, employees]);

  const upcomingEventsBadge = useMemo(() => {
    const count = (companyEvents || []).filter((e) => e.status !== 'cancelled').length;
    return count > 0 ? (count > 99 ? '99+' : `${count}`) : undefined;
  }, [companyEvents]);

  const getItemBadge = useCallback((item: MenuItemConfig): string | undefined => {
    if (item.badgeType === 'dar') return pendingDARCount;
    if (item.badgeType === 'leaves') {
      if (activeRole === 'super_admin' || activeRole === 'hr_manager') {
        return pendingHrLeavesCount;
      }
      if (activeRole === 'department_manager') {
        return pendingSquadLeavesCount;
      }
      return pendingDirectReportsLeavesCount;
    }
    if (item.badgeType === 'events') return upcomingEventsBadge;
    return undefined;
  }, [pendingDARCount, pendingSquadLeavesCount, pendingHrLeavesCount, pendingDirectReportsLeavesCount, activeRole, upcomingEventsBadge]);

  // Filter groups & items by activeRole (RBAC)
  const visibleGroups = useMemo(() => {
    return SIDEBAR_GROUPS.map((group) => {
      const visibleItems = group.items.filter((item) => item.roles.includes(activeRole));
      return {
        ...group,
        items: visibleItems,
      };
    }).filter((group) => group.items.length > 0);
  }, [activeRole]);

  // Visible pinned items (filtered by RBAC)
  const visiblePinnedItems = useMemo(() => {
    return pinnedItemIds
      .filter((id) => id !== 'settings' && id !== 'my_master_profile')
      .map((id) => ALL_MENU_ITEMS[id])
      .filter((item): item is MenuItemConfig => Boolean(item && item.roles.includes(activeRole)));
  }, [pinnedItemIds, activeRole]);

  const handleNavClick = (id: string) => {
    setActiveTab(id);
    if (onCloseMobile) onCloseMobile();
  };

  const handleOpenSearch = () => {
    if (onOpenCommandPalette) {
      onOpenCommandPalette();
    } else {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true }));
    }
  };

  const renderNavItem = (item: MenuItemConfig, isPinnedView = false, isMobile = false) => {
    const Icon = item.icon;
    const isActive = activeTab === item.id;
    const isPinned = pinnedItemIds.includes(item.id);
    const badge = getItemBadge(item);
    const effectiveCollapsed = !isMobile && isCollapsed;
    let displayLabel = item.shortLabel || item.label;
    if (item.id === 'overview') {
      if (dashboardViewMode === 'ess') {
        displayLabel = 'ESS Dashboard';
      } else if (activeRole === 'super_admin') {
        displayLabel = 'Admin Command';
      } else if (activeRole === 'hr_manager') {
        displayLabel = 'HR Operations';
      } else if (activeRole === 'department_manager') {
        displayLabel = 'Squad Command';
      } else {
        displayLabel = 'ESS Dashboard';
      }
    } else if (item.id === 'payroll') {
      if (activeRole === 'employee' || dashboardViewMode === 'ess') {
        displayLabel = 'My Payslips & Salary';
      }
    }

    return (
      <div
        key={`${isPinnedView ? 'pin-' : ''}${item.id}`}
        className="relative group/item flex items-center"
      >
        <button
          type="button"
          onClick={() => handleNavClick(item.id)}
          title={item.label}
          className={`w-full flex items-center pl-3 pr-2.5 rounded-[10px] text-[13.5px] transition-colors duration-150 cursor-pointer select-none ${
            isMobile ? 'h-[44px] min-h-[44px] tap-spring' : 'h-[40px]'
          } ${
            effectiveCollapsed ? 'justify-center px-0' : 'justify-between'
          } ${
            isActive
              ? 'bg-white dark:bg-zinc-800 text-[#0A0A0A] dark:text-zinc-100 font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.06)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.3)] border border-[#E8E8EA]/80 dark:border-zinc-700/80'
              : 'text-[#6B7280] dark:text-zinc-400 font-normal hover:text-[#0A0A0A] dark:hover:text-zinc-100 hover:bg-[#F3F4F6] dark:hover:bg-zinc-900'
          }`}
        >
          <div className={`flex items-center gap-3 min-w-0 ${effectiveCollapsed ? 'justify-center' : 'flex-1 text-left'}`}>
            <Icon
              className={`w-[18px] h-[18px] shrink-0 stroke-[1.8] ${
                isActive ? 'text-[#0A0A0A] dark:text-zinc-100' : 'text-[#6B7280] dark:text-zinc-400 group-hover/item:text-[#0A0A0A] dark:group-hover/item:text-zinc-100'
              }`}
            />
            {!effectiveCollapsed && (
              <span className="truncate leading-tight">{displayLabel}</span>
            )}
          </div>

          {!effectiveCollapsed && (
            <div className="flex items-center gap-1.5 shrink-0 ml-2">
              {badge && (
                <span className={`text-[11px] font-mono font-medium px-2 py-0.5 rounded-full border tabular-nums transition-colors ${
                  isActive
                    ? 'bg-slate-100 dark:bg-zinc-700 text-[#0A0A0A] dark:text-zinc-100 border-slate-200 dark:border-zinc-600'
                    : 'bg-white dark:bg-zinc-800 border-[#E8E8EA] dark:border-zinc-700 text-[#0A0A0A] dark:text-zinc-200 group-hover/item:border-slate-300 dark:group-hover/item:border-zinc-600'
                }`}>
                  {badge}
                </span>
              )}
              {/* Reserved spacer so pin icon and badge never overlap */}
              <span className="w-6 h-6 shrink-0 pointer-events-none" aria-hidden="true" />
            </div>
          )}

          {effectiveCollapsed && badge && (
            <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#111111] dark:bg-zinc-100" />
          )}
        </button>

        {/* Pin button on hover or when pinned (desktop expanded or mobile) */}
        {!effectiveCollapsed && (
          <button
            type="button"
            onClick={(e) => handleTogglePin(item.id, e)}
            title={isPinned ? 'Unpin shortcut' : 'Pin to top'}
            aria-pressed={isPinned}
            className={`absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md flex items-center justify-center transition-all z-10 cursor-pointer ${
              isPinned
                ? 'opacity-80 text-[#111111] dark:text-zinc-100 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-200/60 dark:hover:bg-zinc-800'
                : 'opacity-0 group-hover/item:opacity-70 text-[#9CA3AF] dark:text-zinc-400 hover:text-[#0A0A0A] dark:hover:text-zinc-100 hover:bg-slate-200/60 dark:hover:bg-zinc-800'
            }`}
          >
            <Pin className={`w-3.5 h-3.5 ${isPinned ? 'fill-current' : ''}`} />
          </button>
        )}
      </div>
    );
  };

  const renderSidebarContent = (isMobile = false) => {
    const effectiveCollapsed = !isMobile && isCollapsed;

    return (
      <div className={`flex flex-col h-full bg-[#F7F7F8] dark:bg-zinc-950 text-[#0A0A0A] dark:text-zinc-100 select-none ${
        isMobile ? 'pt-[calc(0.75rem+env(safe-area-inset-top,0px))] pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]' : 'border-r border-[#E8E8EA] dark:border-zinc-800'
      }`}>
        {/* 1. Header / Workspace Switcher */}
        {effectiveCollapsed ? (
          <div className="py-3 px-2 border-b border-[#E8E8EA] dark:border-zinc-800 flex flex-col items-center gap-2">
            <div
              onClick={() => handleNavClick('overview')}
              className="cursor-pointer group flex items-center justify-center"
              title="CMK Electro Power"
            >
              <div className="w-10 h-10 rounded-[10px] bg-white border border-[#E8E8EA] dark:border-zinc-800 flex items-center justify-center shrink-0 p-1 shadow-xs hover:scale-105 transition-transform overflow-hidden">
                <img
                  src="/cmk-logo.png"
                  alt="CMK Electro Power"
                  width="40"
                  height="40"
                  className="w-full h-full object-contain"
                />
              </div>
            </div>

            {/* Desktop Rail Toggle */}
            <button
              onClick={handleToggleCollapse}
              className="hidden lg:flex w-8 h-8 rounded-lg items-center justify-center text-[#6B7280] dark:text-zinc-400 hover:text-[#0A0A0A] dark:hover:text-zinc-100 hover:bg-[#E8E8EA] dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="p-4 border-b border-[#E8E8EA] dark:border-zinc-800 flex items-center justify-between">
            <div
              onClick={() => handleNavClick('overview')}
              className="flex items-center gap-3 cursor-pointer min-w-0 group"
              title="CMK Electro Power"
            >
              <div className="w-10 h-10 rounded-[10px] bg-white border border-[#E8E8EA] dark:border-zinc-800 flex items-center justify-center shrink-0 p-1 shadow-xs overflow-hidden">
                <img
                  src="/cmk-logo.png"
                  alt="CMK Electro Power"
                  width="40"
                  height="40"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[14px] font-semibold text-[#0A0A0A] dark:text-zinc-100 tracking-tight truncate">
                    CMK HRMS
                  </span>
                </div>
                <p className="text-[12px] text-[#6B7280] dark:text-zinc-400 font-normal truncate">
                  {activeRole === 'super_admin'
                    ? 'Super Admin'
                    : activeRole === 'hr_manager'
                    ? 'HR Manager'
                    : activeRole === 'department_manager'
                    ? 'Dept Manager'
                    : 'Employee (ESS)'}
                </p>
              </div>
            </div>

            {/* Desktop Rail Toggle */}
            <button
              onClick={handleToggleCollapse}
              className="hidden lg:flex w-8 h-8 rounded-lg items-center justify-center text-[#6B7280] dark:text-zinc-400 hover:text-[#0A0A0A] dark:hover:text-zinc-100 hover:bg-[#E8E8EA] dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>

            {/* Mobile Close Button */}
            {isMobile && onCloseMobile && (
              <button
                onClick={onCloseMobile}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6B7280] dark:text-zinc-400 hover:text-[#0A0A0A] dark:hover:text-zinc-100 hover:bg-[#E8E8EA] dark:hover:bg-zinc-800 cursor-pointer tap-spring"
                aria-label="Close mobile navigation"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* 2. Search Field with / Chip */}
        <div className="px-3 pt-3 pb-2">
          <button
            onClick={handleOpenSearch}
            className={`w-full flex items-center h-10 bg-[#F3F4F6] dark:bg-zinc-900/90 hover:bg-[#EAEBED] dark:hover:bg-zinc-800 text-[#6B7280] dark:text-zinc-400 border border-transparent dark:border-zinc-800/80 rounded-[10px] text-[13px] transition-colors cursor-pointer ${
              effectiveCollapsed ? 'justify-center px-0' : 'justify-between px-3'
            } ${isMobile ? 'tap-spring' : ''}`}
            title="Search modules (Press / or Ctrl+K)"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Search className="w-4 h-4 shrink-0 text-[#9CA3AF] dark:text-zinc-500" />
              {!effectiveCollapsed && <span className="truncate">Search workspace...</span>}
            </div>
            {!effectiveCollapsed && (
              <kbd className="inline-flex items-center px-1.5 py-0.5 text-[11px] font-mono font-medium bg-white dark:bg-zinc-800 text-[#6B7280] dark:text-zinc-400 rounded border border-[#E8E8EA] dark:border-zinc-700 shadow-2xs">
                /
              </kbd>
            )}
          </button>
        </div>

        {/* 3. Middle Scrollable Nav Area */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-2 space-y-4 min-h-0 [scrollbar-width:thin]">
          {/* Pinned Section */}
          {visiblePinnedItems.length > 0 && (
            <div>
              {!effectiveCollapsed ? (
                <div className="flex items-center justify-between px-2 mb-1.5">
                  <span className="text-[11px] font-semibold text-[#6B7280] dark:text-zinc-400 uppercase tracking-wider">
                    PINNED ({visiblePinnedItems.length}/5)
                  </span>
                </div>
              ) : (
                <div className="border-t border-[#E8E8EA] dark:border-zinc-800 my-2" />
              )}
              <div className="space-y-1">
                {visiblePinnedItems.map((item) => renderNavItem(item, true, isMobile))}
              </div>
            </div>
          )}

          {/* Grouped Navigation */}
          {visibleGroups.map((group) => {
            const isExpanded = expandedGroups[group.id] ?? group.defaultExpanded;

            return (
              <div key={group.id} className="space-y-1">
                {/* Group Header */}
                {!effectiveCollapsed ? (
                  <button
                    onClick={() => toggleGroup(group.id)}
                    aria-expanded={isExpanded}
                    className="w-full flex items-center justify-between px-2 py-1.5 text-[11px] font-semibold text-[#6B7280] dark:text-zinc-400 hover:text-[#0A0A0A] dark:hover:text-zinc-200 uppercase tracking-wider rounded transition-colors cursor-pointer tap-spring"
                  >
                    <span>{group.title}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[#9CA3AF] dark:text-zinc-500 transition-transform duration-200 ${
                        isExpanded ? 'rotate-0' : '-rotate-90'
                      }`}
                    />
                  </button>
                ) : (
                  <div className="border-t border-[#E8E8EA] dark:border-zinc-800 my-2" />
                )}

                {/* Group Items */}
                {(isExpanded || effectiveCollapsed) && (
                  <div className="space-y-1">
                    {group.items.map((item) => renderNavItem(item, false, isMobile))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* 4. Sticky Footer Outside Scroll */}
        <div className="p-3 border-t border-[#E8E8EA] dark:border-zinc-800 bg-[#F7F7F8] dark:bg-zinc-950 space-y-1 shrink-0">
          <button
            onClick={() => handleNavClick('settings')}
            className={`w-full flex items-center px-3 rounded-[10px] text-[13px] font-medium transition-colors cursor-pointer ${
              isMobile ? 'h-[44px] min-h-[44px] tap-spring' : 'h-[38px]'
            } ${
              effectiveCollapsed ? 'justify-center px-0' : 'gap-3'
            } ${
              activeTab === 'settings'
                ? 'bg-white dark:bg-zinc-800 text-[#0A0A0A] dark:text-zinc-100 shadow-[0_1px_2px_rgba(0,0,0,0.06)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.3)] border border-[#E8E8EA] dark:border-zinc-700/80'
                : 'text-[#6B7280] dark:text-zinc-400 hover:text-[#0A0A0A] dark:hover:text-zinc-100 hover:bg-[#F3F4F6] dark:hover:bg-zinc-900'
            }`}
            title={activeRole === 'super_admin' ? 'System Settings' : 'Workspace Settings'}
          >
            <Settings className="w-4 h-4 shrink-0 text-[#6B7280] dark:text-zinc-400" />
            {!effectiveCollapsed && (
              <span>{activeRole === 'super_admin' ? 'System Settings' : 'Workspace Settings'}</span>
            )}
          </button>

          <button
            onClick={() => {
              showToast('CMK HRMS Enterprise Knowledge Base: guides & compliance active.');
              if (onCloseMobile) onCloseMobile();
            }}
            className={`w-full flex items-center px-3 rounded-[10px] text-[13px] font-medium text-[#6B7280] dark:text-zinc-400 hover:text-[#0A0A0A] dark:hover:text-zinc-100 hover:bg-[#F3F4F6] dark:hover:bg-zinc-900 transition-colors cursor-pointer ${
              isMobile ? 'h-[44px] min-h-[44px] tap-spring' : 'h-[38px]'
            } ${
              effectiveCollapsed ? 'justify-center px-0' : 'gap-3'
            }`}
            title="Help & Docs"
          >
            <HelpCircle className="w-4 h-4 shrink-0 text-[#6B7280] dark:text-zinc-400" />
            {!effectiveCollapsed && <span>Help & Docs</span>}
          </button>

          <button
            onClick={() => {
              if (onCloseMobile) onCloseMobile();
              logout();
            }}
            className={`w-full flex items-center px-3 rounded-[10px] text-[13px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer ${
              isMobile ? 'h-[44px] min-h-[44px] tap-spring' : 'h-[38px]'
            } ${
              effectiveCollapsed ? 'justify-center px-0' : 'gap-3'
            }`}
            title="Sign Out Workspace"
          >
            <LogOut className="w-4 h-4 shrink-0 text-rose-500 dark:text-rose-400" />
            {!effectiveCollapsed && <span>Sign Out</span>}
          </button>

          {/* Small Cloud Status indicator */}
          {!effectiveCollapsed && (
            <div className="pt-2 mt-2 border-t border-[#E8E8EA] dark:border-zinc-800 flex items-center justify-between text-[11px] text-[#9CA3AF] dark:text-zinc-500 px-1 font-normal">
              <span>CMK HRMS v2.6</span>
              <span className="flex items-center gap-1.5 text-[#166534] dark:text-emerald-400 font-medium tabular-nums">
                <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A] dark:bg-emerald-500 animate-pulse" />
                Connected
              </span>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside
        className={`hidden lg:flex ${
          isCollapsed ? 'w-[72px]' : 'w-[256px]'
        } h-screen sticky top-0 flex-col shrink-0 select-none z-30 transition-[width] duration-200 ease-in-out`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200 transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-[300px] max-w-[85vw] h-full shadow-2xl z-10 flex flex-col bg-[#F7F7F8] dark:bg-zinc-950 border-r border-[#E8E8EA] dark:border-zinc-800 animate-in slide-in-from-left duration-250 ease-out overscroll-contain">
            {renderSidebarContent(true)}
          </div>
        </div>
      )}
    </>
  );
};
