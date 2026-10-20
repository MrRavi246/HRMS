import React, { useState, useEffect, useRef } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  Search,
  Users,
  LayoutDashboard,
  Clock,
  CalendarCheck,
  CreditCard,
  UserCheck,
  Receipt,
  Laptop,
  CheckSquare,
  Settings,
  Sparkles,
  Building2,
  ArrowRight,
  User,
  X,
  CornerDownLeft,
  ScanFace,
  ScrollText,
} from 'lucide-react';
import { MASTER_EMPLOYEES } from '../../data/masterEmployees';
import { Avatar } from './Avatar';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onOpen?: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ isOpen, onClose, onOpen }) => {
  const {
    setActiveTab,
    activeRole,
    viewEmployeeDetail,
    employees: contextEmployees,
    handleToggleCheckIn,
    isCheckedIn,
    setModalState,
    showToast,
  } = useHRMS();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const employees = contextEmployees && contextEmployees.length > 0 ? contextEmployees : MASTER_EMPLOYEES;

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Global shortcut: ⌘K or Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isK = e.key?.toLowerCase() === 'k' || e.code === 'KeyK';
      if ((e.metaKey || e.ctrlKey) && isK) {
        e.preventDefault();
        if (isOpen) {
          onClose();
        } else {
          onOpen?.();
        }
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, onOpen]);

  if (!isOpen) return null;

  // Module items
  const moduleItems = [
    { id: 'overview', title: 'Executive Overview Dashboard', subtitle: 'Workforce KPI telemetry & operations', icon: LayoutDashboard, category: 'Navigation', action: () => { setActiveTab('overview'); onClose(); } },
    { id: 'employees', title: 'Employee Master Directory', subtitle: 'Browse 106 organization personnel', icon: Users, category: 'Navigation', action: () => { setActiveTab('employees'); onClose(); } },
    { id: 'attendance', title: 'Attendance & Biometric Logs', subtitle: 'Daily punches, shifts & regularization', icon: Clock, category: 'Navigation', action: () => { setActiveTab('attendance'); onClose(); } },
    { id: 'leaves', title: 'Leaves & Holiday Calendar', subtitle: '1.5 days/mo accruals & approval queue', icon: CalendarCheck, category: 'Navigation', action: () => { setActiveTab('leaves'); onClose(); } },
    { id: 'payroll', title: 'Payroll & Compensation', subtitle: 'CTC statements, PF/PT/TDS compliance', icon: CreditCard, category: 'Navigation', action: () => { setActiveTab('payroll'); onClose(); } },
    { id: 'recruitment', title: 'Recruitment & AI ATS Pipeline', subtitle: 'Job openings, candidates & scoring', icon: UserCheck, category: 'Navigation', action: () => { setActiveTab('recruitment'); onClose(); } },
    { id: 'expenses', title: 'Expense Reimbursements', subtitle: 'Vouchers, invoices & claims workflow', icon: Receipt, category: 'Navigation', action: () => { setActiveTab('expenses'); onClose(); } },
    { id: 'assets', title: 'Company Asset Inventory', subtitle: 'Hardware custody, serials & warranties', icon: Laptop, category: 'Navigation', action: () => { setActiveTab('assets'); onClose(); } },
    { id: 'tasks', title: 'Sprint Task Management', subtitle: 'Deliverables, review sign-offs & checklists', icon: CheckSquare, category: 'Navigation', action: () => { setActiveTab('tasks'); onClose(); } },
    { id: 'admin_suite', title: 'Super Admin Center & RBAC', subtitle: 'Role permissions matrix & system audit', icon: Building2, category: 'Navigation', action: () => { setActiveTab('admin_suite'); onClose(); } },
    { id: 'branches', title: 'Branch Network & Holiday Hub', subtitle: 'Multi-campus facilities & regional holiday calendars', icon: Building2, category: 'Navigation', action: () => { setActiveTab('branches'); onClose(); } },
    { id: 'settings', title: 'Enterprise System Settings', subtitle: 'Security policies, geofence & database backup', icon: Settings, category: 'Navigation', action: () => { setActiveTab('settings'); onClose(); } },
    { id: 'ai_insights', title: 'AI Workforce Copilot', subtitle: 'Predictive attrition & talent insights', icon: Sparkles, category: 'Navigation', action: () => { setActiveTab('ai_insights'); onClose(); } },
    { id: 'face_auth', title: 'Face-Kiosk Biometrics & Enrollment', subtitle: 'Enrolled vs unenrolled staff with captured photos', icon: ScanFace, category: 'Navigation', action: () => { setActiveTab('face_auth'); onClose(); } },
    { id: 'audit_logs', title: 'Enterprise Audit & Activity Logs', subtitle: 'Inspect system events, attendance modifications & approvals', icon: ScrollText, category: 'Navigation', action: () => { setActiveTab('audit_logs'); onClose(); } },
  ];

  // Quick Action items
  const quickActions = [
    {
      id: 'action-face-kiosk',
      title: 'Inspect Face Kiosk Biometrics',
      subtitle: 'View employee captured photos and kiosk roster',
      icon: ScanFace,
      category: 'Actions',
      action: () => {
        setActiveTab('face_auth');
        onClose();
      },
    },
    {
      id: 'action-clock',
      title: isCheckedIn ? 'Clock Out from Shift' : 'Clock In to Shift',
      subtitle: isCheckedIn ? 'Record shift completion' : 'Biometric geofence verified punch',
      icon: Clock,
      category: 'Actions',
      action: () => {
        handleToggleCheckIn();
        onClose();
      },
    },
    {
      id: 'action-leave',
      title: 'Apply for Leave',
      subtitle: 'Submit 1-3 day time-off application',
      icon: CalendarCheck,
      category: 'Actions',
      action: () => {
        setModalState((prev) => ({ ...prev, applyLeave: true }));
        onClose();
      },
    },
    {
      id: 'action-expense',
      title: 'Submit Expense Claim',
      subtitle: 'Upload bill receipt for voucher reimbursement',
      icon: Receipt,
      category: 'Actions',
      action: () => {
        setModalState((prev) => ({ ...prev, claimExpense: true }));
        onClose();
      },
    },
    ...(activeRole !== 'employee'
      ? [
          {
            id: 'action-task',
            title: 'Create Sprint Deliverable',
            subtitle: 'Assign new task with review sign-off',
            icon: CheckSquare,
            category: 'Actions' as const,
            action: () => {
              setModalState((prev) => ({ ...prev, createTask: true }));
              onClose();
            },
          },
        ]
      : []),
  ];

  // Employee matching
  const cleanQ = query.trim().toLowerCase();
  const matchedEmployees = cleanQ.length > 0
    ? employees
        .filter((e) => {
          return (
            e.name.toLowerCase().includes(cleanQ) ||
            e.employee_code.toLowerCase().includes(cleanQ) ||
            e.department.toLowerCase().includes(cleanQ) ||
            e.designation.toLowerCase().includes(cleanQ) ||
            e.email.toLowerCase().includes(cleanQ)
          );
        })
        .slice(0, 5)
        .map((e) => ({
          id: `emp-${e.employee_code}`,
          title: e.name,
          subtitle: `EMP-${e.employee_code} • ${e.designation} (${e.department})`,
          icon: User,
          avatar: e.avatar,
          category: 'Employees',
          action: () => {
            viewEmployeeDetail(e);
            onClose();
          },
        }))
    : [];

  const matchedModules = moduleItems.filter(
    (m) =>
      !cleanQ ||
      m.title.toLowerCase().includes(cleanQ) ||
      m.subtitle.toLowerCase().includes(cleanQ)
  );

  const matchedActions = quickActions.filter(
    (a) =>
      !cleanQ ||
      a.title.toLowerCase().includes(cleanQ) ||
      a.subtitle.toLowerCase().includes(cleanQ)
  );

  const allFilteredItems = [
    ...matchedEmployees,
    ...matchedActions,
    ...matchedModules,
  ];

  const handleKeyDownList = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, allFilteredItems.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + allFilteredItems.length) % Math.max(1, allFilteredItems.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const current = allFilteredItems[selectedIndex];
      if (current) {
        current.action();
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-black/40 dark:bg-black/60 backdrop-blur-xl animate-in fade-in duration-150">
      <div
        className="fixed inset-0"
        onClick={onClose}
      />
      <div
        className="relative w-full max-w-2xl bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-2xl rounded-3xl border border-white/60 dark:border-[var(--color-border)] shadow-2xl overflow-hidden flex flex-col z-10 animate-in zoom-in-95 duration-150 specular-top"
        onKeyDown={handleKeyDownList}
      >
        {/* Search Header */}
        <div className="flex items-center px-5 py-4 border-b border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50/50 dark:bg-[var(--surface-2)]">
          <Search className="w-5 h-5 text-slate-400 dark:text-[var(--color-text-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Search employees, modules, or switch roles… (Type name or code)"
            className="w-full bg-transparent pl-3 pr-4 text-sm font-semibold text-[#111318] dark:text-[var(--color-text-primary)] placeholder:text-slate-400 dark:placeholder:text-[var(--color-text-muted)] outline-none"
          />
          <div className="flex items-center gap-1.5 shrink-0">
            <kbd className="px-2 py-0.5 rounded-lg bg-white dark:bg-[var(--surface-3)] border border-slate-200 dark:border-[var(--color-border)] text-[10px] font-bold text-slate-500 dark:text-[var(--color-text-muted)] shadow-2xs">
              ESC
            </kbd>
            <button
              onClick={onClose}
              className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 dark:text-[var(--color-text-muted)] hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-[var(--surface-3)] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Results List */}
        <div ref={listRef} className="max-h-[380px] overflow-y-auto p-2 space-y-1">
          {allFilteredItems.length === 0 ? (
            <div className="py-10 text-center">
              <Search className="w-8 h-8 mx-auto mb-2 opacity-30 text-slate-400 dark:text-[var(--color-text-muted)]" />
              <p className="text-xs font-semibold text-slate-500 dark:text-[var(--color-text-secondary)]">No results found for &ldquo;{query}&rdquo;</p>
              <p className="text-[11px] text-slate-400 dark:text-[var(--color-text-muted)] mt-0.5">Try searching by employee name, code, or module</p>
            </div>
          ) : (
            allFilteredItems.map((item, index) => {
              const Icon = item.icon;
              const isSelected = index === selectedIndex;
              return (
                <div
                  key={item.id}
                  onClick={item.action}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl cursor-pointer transition-all duration-100 ${
                    isSelected
                      ? 'bg-[#111214] dark:bg-[var(--surface-3)] text-white shadow-xs'
                      : 'hover:bg-slate-100/80 dark:hover:bg-[var(--surface-2)] text-[#111318] dark:text-[var(--color-text-primary)]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {'avatar' in item && item.avatar ? (
                      <Avatar
                        src={item.avatar as string}
                        name={item.title}
                        className="w-8 h-8 rounded-full ring-1 ring-white/50 shrink-0"
                      />
                    ) : (
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          isSelected ? 'bg-white/10 text-white' : 'bg-slate-100 dark:bg-[var(--surface-2)] text-slate-600 dark:text-[var(--color-text-secondary)]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className={`text-xs font-bold truncate ${isSelected ? 'text-white' : 'text-[#111318] dark:text-[var(--color-text-primary)]'}`}>
                        {item.title}
                      </p>
                      <p className={`text-[11px] truncate ${isSelected ? 'text-white/60' : 'text-slate-500 dark:text-[var(--color-text-muted)]'}`}>
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 ml-3">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                        isSelected ? 'bg-white/15 text-white' : 'bg-slate-100 dark:bg-[var(--surface-2)] text-slate-500 dark:text-[var(--color-text-muted)]'
                      }`}
                    >
                      {item.category}
                    </span>
                    {isSelected && <CornerDownLeft className="w-3.5 h-3.5 text-white/60" />}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Navigation Bar */}
        <div className="px-5 py-2.5 border-t border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50/70 dark:bg-[var(--surface-2)] flex items-center justify-between text-[11px] text-slate-500 dark:text-[var(--color-text-muted)]">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-[var(--surface-3)] border border-slate-200 dark:border-[var(--color-border)] text-[9px] font-bold">↑</kbd>
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-[var(--surface-3)] border border-slate-200 dark:border-[var(--color-border)] text-[9px] font-bold">↓</kbd>
              Navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-[var(--surface-3)] border border-slate-200 dark:border-[var(--color-border)] text-[9px] font-bold">↵</kbd>
              Select
            </span>
          </div>
          <div className="flex items-center gap-1.5 font-semibold text-slate-600 dark:text-[var(--color-text-secondary)]">
            <span>CMK HRMS Spotlight</span>
          </div>
        </div>
      </div>
    </div>
  );
};
