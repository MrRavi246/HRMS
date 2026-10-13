import React, { useState, useMemo } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  CheckSquare,
  Plus,
  Calendar,
  AlertCircle,
  CheckCircle2,
  UserCheck,
  Building2,
  Search,
  Filter,
  Grid,
  List,
  Edit2,
  Trash2,
  Clock,
  User,
  Paperclip,
  MessageSquare,
  Eye,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';
import { PersonalTodoList } from '../common/PersonalTodoList';
import { TaskStatus, TaskPriority, TaskItem } from '../../types/hrms';

const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  under_review: 'Under Review',
  completed: 'Completed',
  closed: 'Closed',
};

const STATUS_COLORS: Record<TaskStatus, 'neutral' | 'brand' | 'warning' | 'success' | 'error'> = {
  todo: 'neutral',
  in_progress: 'brand',
  under_review: 'warning',
  completed: 'success',
  closed: 'neutral',
};

const PRIORITY_COLORS: Record<string, 'error' | 'warning' | 'success' | 'neutral'> = {
  urgent: 'error',
  high: 'error',
  medium: 'warning',
  low: 'success',
};

export const TasksView: React.FC = () => {
  const {
    tasks,
    setModalState,
    activeRole,
    currentUser,
    deleteTask,
    clearCompletedTasks,
    showToast,
    personalTodos,
    employees,
    projects,
  } = useHRMS();

  const [taskMode, setTaskMode] = useState<'sprint_board' | 'personal_todos'>('sprint_board');
  const [layoutMode, setLayoutMode] = useState<'table' | 'card'>('table');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [assignedToMeOnly, setAssignedToMeOnly] = useState(false);

  const isEmployee = activeRole === 'employee';
  const isSuperAdmin = activeRole === 'super_admin';
  const isHR = activeRole === 'hr_manager';
  const isDeptManager = activeRole === 'department_manager';
  const canCreate = !isEmployee;

  // Extract unique departments
  const availableDepartments = useMemo(() => {
    const depts = new Set<string>();
    tasks.forEach((t) => {
      if (t.department) depts.add(t.department);
    });
    employees.forEach((e) => {
      if (e.department) depts.add(e.department);
    });
    return Array.from(depts).filter(Boolean);
  }, [tasks, employees]);

  // Check 24 hour deadline warning helper
  const isTaskWithin24Hours = (t: TaskItem): boolean => {
    const deadlineStr = t.deadline || t.dueDate;
    if (!deadlineStr) return false;
    const target = new Date(deadlineStr).getTime();
    const now = Date.now();
    const diff = target - now;
    const status = t.status || 'todo';
    return diff > 0 && diff <= 24 * 60 * 60 * 1000 && status !== 'completed' && status !== 'closed';
  };

  const isTaskOverdue = (t: TaskItem): boolean => {
    const deadlineStr = t.deadline || t.dueDate;
    if (!deadlineStr) return false;
    const target = new Date(deadlineStr).getTime();
    const status = t.status || 'todo';
    return target < Date.now() && status !== 'completed' && status !== 'closed';
  };

  // User matching helper
  const uName = (currentUser.name || '').toLowerCase().trim();
  const uCode = (currentUser.employeeCode || '').toLowerCase().trim();

  const isTaskAssignedToMe = (t: TaskItem): boolean => {
    const assigned = (t.assignedTo || '').toLowerCase().trim();
    const assignedId = (t.assignedToId || '').toLowerCase().trim();
    const leadMatch =
      assigned === uName ||
      (uName && (assigned.includes(uName) || uName.includes(assigned))) ||
      (uCode && (assigned.includes(uCode) || assignedId === uCode || assignedId.includes(uCode))) ||
      t.assignedTo === 'Me' ||
      t.assignedToId === currentUser.id;
    // Also count group membership (multi-assignee tasks)
    const memberMatch = (t.assignees || []).some((a) => {
      const an = (a.name || '').toLowerCase().trim();
      return (
        a.employeeId === currentUser.id ||
        (uName && an === uName) ||
        (uCode && an.includes(uCode))
      );
    });
    return Boolean(leadMatch || memberMatch);
  };

  // Role-based visibility (mirrors the backend rules, and covers the client-side
  // role switcher where the API token does not change):
  // - employee: only tasks they're on (lead or member)
  // - department_manager: their department's tasks (plus their own)
  // - hr_manager / super_admin: all tasks
  const isTaskVisibleToUser = (t: TaskItem): boolean => {
    if (isSuperAdmin || isHR) return true;
    if (isDeptManager) {
      const myDept = (currentUser.department || '').toLowerCase().trim();
      const taskDept = (t.department || '').toLowerCase().trim();
      return (!!myDept && taskDept === myDept) || isTaskAssignedToMe(t);
    }
    return isTaskAssignedToMe(t);
  };

  const canEditOrDeleteTask = (t: TaskItem): boolean => {
    if (isSuperAdmin) return true;
    if (isEmployee) return false;
    const isCreator =
      t.createdById === currentUser.id ||
      t.assignedById === currentUser.id ||
      (t.createdBy && t.createdBy.toLowerCase() === uName) ||
      (t.assignedBy && t.assignedBy.toLowerCase() === uName);
    return Boolean(isCreator);
  };

  // Role-scoped set: what this user is allowed to see at all
  const visibleTasks = useMemo(
    () => tasks.filter(isTaskVisibleToUser),
    [tasks, activeRole, uName, uCode, currentUser.department, currentUser.id]
  );

  // Filter tasks
  const filteredTasks = useMemo(() => {
    return visibleTasks.filter((t) => {
      // 1. Search by title
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchTitle = t.title.toLowerCase().includes(q);
        const matchDesc = (t.description || '').toLowerCase().includes(q);
        const matchAssignee = (t.assignedTo || '').toLowerCase().includes(q);
        if (!matchTitle && !matchDesc && !matchAssignee) return false;
      }

      // 2. Status filter
      if (statusFilter !== 'all') {
        const s = t.status || (t.completed ? 'completed' : 'todo');
        if (s !== statusFilter) return false;
      }

      // 3. Priority filter
      if (priorityFilter !== 'all') {
        if ((t.priority || 'medium') !== priorityFilter) return false;
      }

      // 4. Department filter
      if (deptFilter !== 'all') {
        const dept = t.department || 'Operations';
        if (dept.toLowerCase() !== deptFilter.toLowerCase()) return false;
      }

      // 5. Project filter
      if (projectFilter !== 'all') {
        if (projectFilter === 'none') {
          if (t.projectId) return false;
        } else if (t.projectId !== projectFilter) {
          return false;
        }
      }

      // 6. Assigned to me filter
      if (assignedToMeOnly && !isTaskAssignedToMe(t)) {
        return false;
      }

      return true;
    });
  }, [visibleTasks, searchQuery, statusFilter, priorityFilter, deptFilter, projectFilter, assignedToMeOnly, uName, uCode]);

  const [isClearing, setIsClearing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleClearCompleted = async () => {
    if (isClearing) return;
    setIsClearing(true);
    try {
      await clearCompletedTasks();
    } finally {
      setIsClearing(false);
    }
  };

  const handleRemoveTask = async (id: string) => {
    if (deletingId) return;
    if (!window.confirm('Are you sure you want to delete this task?')) return;
    setDeletingId(id);
    try {
      await deleteTask(id);
    } finally {
      setDeletingId(null);
    }
  };

  const handleOpenDetail = (task: TaskItem) => {
    setModalState((prev) => ({ ...prev, taskDetail: task }));
  };

  const handleOpenEdit = (task: TaskItem) => {
    setModalState((prev) => ({ ...prev, editTask: task }));
  };

  // Metric counts (over the role-scoped set)
  const pendingCount = visibleTasks.filter((t) => (t.status || 'todo') !== 'completed' && (t.status || 'todo') !== 'closed').length;
  const inReviewCount = visibleTasks.filter((t) => t.status === 'under_review' || t.reviewStatus === 'pending_review').length;
  const completedCount = visibleTasks.filter((t) => t.status === 'completed' || t.status === 'closed' || t.completed).length;
  const myTasksCount = visibleTasks.filter(isTaskAssignedToMe).length;

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* Top Level Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[var(--surface-1)] p-2 rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)] shadow-2xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTaskMode('sprint_board')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
              taskMode === 'sprint_board'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[var(--surface-2)]'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>Task Management & Deliverables</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-200/70 dark:bg-[var(--surface-2)] font-mono font-bold tabular-nums">
              {visibleTasks.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTaskMode('personal_todos')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
              taskMode === 'personal_todos'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[var(--surface-2)]'
            }`}
          >
            <span>My Personal To-Dos</span>
            {personalTodos.filter((t) => !t.completed).length > 0 && (
              <span className="w-4 h-4 rounded-full bg-emerald-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                {personalTodos.filter((t) => !t.completed).length}
              </span>
            )}
          </button>
        </div>

        {taskMode === 'sprint_board' && canCreate && (
          <Button
            variant="primary"
            onClick={() => setModalState((prev) => ({ ...prev, createTask: true }))}
            icon={<Plus className="w-3.5 h-3.5" />}
            className="text-xs font-semibold rounded-xl"
          >
            Create Task
          </Button>
        )}
      </div>

      {taskMode === 'personal_todos' ? (
        <PersonalTodoList
          title={!isEmployee ? 'HR Operations & Personal To-Do Cockpit' : 'My Personal Daily To-Do List'}
          subtitle={
            !isEmployee
              ? 'Private daily checklist for staff reviews, payroll follow-ups & operational reminders'
              : 'Your private daily checklist for shift tasks, DAR items & personal reminders'
          }
        />
      ) : (
        <>
          {/* 1. Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="Active Tasks"
              value={pendingCount}
              subtitle="Tasks in progress or pending"
              icon={CheckSquare}
              accentColor="brand"
            />
            <MetricCard
              title="Assigned to Me"
              value={myTasksCount}
              subtitle="Your active responsibilities"
              icon={UserCheck}
              accentColor="purple"
            />
            <MetricCard
              title="Under Review"
              value={inReviewCount}
              subtitle="Awaiting leadership review"
              icon={Clock}
              accentColor="amber"
            />
            <MetricCard
              title="Completed Tasks"
              value={completedCount}
              subtitle="Finished deliverables"
              icon={CheckCircle2}
              accentColor="emerald"
            />
          </div>

          {/* 2. Main Board Card */}
          <Card>
            {/* Filter and Control Bar */}
            <div className="space-y-4 mb-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Tasks & Deliverables
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Track accountability, status progressions, comments, and deadline compliance
                  </p>
                </div>

                {/* View toggles & Clear action */}
                <div className="flex items-center gap-2">
                  {completedCount > 0 && canCreate && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleClearCompleted}
                      disabled={isClearing}
                      icon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                      className="text-xs border-rose-200/80 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 bg-rose-50/50 dark:bg-rose-950/30 hover:bg-rose-100 rounded-xl"
                    >
                      {isClearing ? 'Clearing...' : `Clear Done (${completedCount})`}
                    </Button>
                  )}

                  <div className="flex items-center p-1 bg-slate-100 dark:bg-[var(--surface-2)] rounded-xl border border-slate-200/60 dark:border-[var(--color-border)]">
                    <button
                      type="button"
                      onClick={() => setLayoutMode('table')}
                      title="Table View"
                      className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                        layoutMode === 'table'
                          ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <List className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setLayoutMode('card')}
                      title="Card View"
                      className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                        layoutMode === 'card'
                          ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Grid className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Filters & Search Input Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 pt-2 border-t border-slate-100 dark:border-[var(--color-border)] text-xs">
                {/* Search */}
                <div className="lg:col-span-2 relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by task title, description, or assignee..."
                    className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 text-xs transition-colors"
                  />
                </div>

                {/* Status Filter */}
                <div>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 text-xs focus:outline-none cursor-pointer"
                  >
                    <option value="all">All Statuses</option>
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="under_review">Under Review</option>
                    <option value="completed">Completed</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>

                {/* Priority Filter */}
                <div>
                  <select
                    value={priorityFilter}
                    onChange={(e) => setPriorityFilter(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 text-xs focus:outline-none cursor-pointer"
                  >
                    <option value="all">All Priorities</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>

                {/* Department Filter */}
                <div>
                  <select
                    value={deptFilter}
                    onChange={(e) => setDeptFilter(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 text-xs focus:outline-none cursor-pointer"
                  >
                    <option value="all">All Departments</option>
                    {availableDepartments.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Project Filter */}
                <div>
                  <select
                    value={projectFilter}
                    onChange={(e) => setProjectFilter(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-200 text-xs focus:outline-none cursor-pointer"
                  >
                    <option value="all">All Projects</option>
                    <option value="none">No Project</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Quick Filter Pill: Assigned to Me */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAssignedToMeOnly((prev) => !prev)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all flex items-center gap-1.5 cursor-pointer ${
                    assignedToMeOnly
                      ? 'bg-blue-50 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300 border-blue-200 dark:border-blue-800 shadow-2xs'
                      : 'bg-white dark:bg-[var(--surface-2)] text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-[var(--color-border)] hover:bg-slate-50 dark:hover:bg-[var(--surface-3)]'
                  }`}
                >
                  <User className="w-3 h-3" />
                  <span>Assigned to Me ({myTasksCount})</span>
                </button>

                {(searchQuery || statusFilter !== 'all' || priorityFilter !== 'all' || deptFilter !== 'all' || projectFilter !== 'all' || assignedToMeOnly) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
                      setPriorityFilter('all');
                      setDeptFilter('all');
                      setProjectFilter('all');
                      setAssignedToMeOnly(false);
                    }}
                    className="text-[11px] text-brand-600 dark:text-brand-400 hover:underline font-semibold"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            </div>

            {/* 3. Task Display: Table or Card View */}
            {filteredTasks.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-white/5 mx-auto flex items-center justify-center text-slate-400">
                  <CheckSquare className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">
                  No tasks found matching your criteria
                </h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  Try adjusting your filters or search keywords, or create a new task to get started.
                </p>
              </div>
            ) : layoutMode === 'table' ? (
              /* TABLE VIEW */
              <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-white/10">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-white/5 border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                      <th className="py-3 px-4">Title</th>
                      <th className="py-3 px-3">Assigned To</th>
                      <th className="py-3 px-3">Assigned By</th>
                      <th className="py-3 px-3">Priority</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Deadline</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {filteredTasks.map((t) => {
                      const within24h = isTaskWithin24Hours(t);
                      const overdue = isTaskOverdue(t);
                      const taskStatus = (t.status || 'todo') as TaskStatus;
                      const canManage = canEditOrDeleteTask(t);

                      return (
                        <tr
                          key={t.id}
                          onClick={() => handleOpenDetail(t)}
                          className="hover:bg-slate-50/80 dark:hover:bg-white/5 transition-colors cursor-pointer group"
                        >
                          {/* Title */}
                          <td className="py-3.5 px-4 max-w-xs font-semibold text-slate-800 dark:text-slate-100">
                            <div className="flex flex-col gap-1">
                              <span className="truncate">{t.title}</span>
                              <div className="flex items-center gap-2 text-[10px] text-slate-400">
                                <span>{t.department || 'General'}</span>
                                {t.projectName && (
                                  <span
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-white/10"
                                  >
                                    <span
                                      className="w-1.5 h-1.5 rounded-full"
                                      style={{ backgroundColor: t.projectColor || '#6366f1' }}
                                    />
                                    {t.projectName}
                                  </span>
                                )}
                                {t.assignees && t.assignees.length > 1 && (
                                  <span className="inline-flex items-center gap-0.5">
                                    <User className="w-3 h-3" />
                                    {t.assignees.length}
                                  </span>
                                )}
                                {t.comments && t.comments.length > 0 && (
                                  <span className="flex items-center gap-0.5">
                                    <MessageSquare className="w-3 h-3" />
                                    {t.comments.length}
                                  </span>
                                )}
                                {t.attachments && t.attachments.length > 0 && (
                                  <span className="flex items-center gap-0.5">
                                    <Paperclip className="w-3 h-3" />
                                    {t.attachments.length}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* Assigned To */}
                          <td className="py-3.5 px-3">
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-full bg-brand-500/10 text-brand-600 dark:text-brand-400 font-bold text-[10px] flex items-center justify-center shrink-0">
                                {t.assignedTo?.charAt(0) || 'U'}
                              </div>
                              <span className="truncate text-slate-700 dark:text-slate-200 font-medium">
                                {t.assignedTo || 'Unassigned'}
                              </span>
                            </div>
                          </td>

                          {/* Assigned By */}
                          <td className="py-3.5 px-3 text-slate-500 dark:text-slate-400 truncate">
                            {t.assignedBy || t.createdBy || 'Leadership'}
                          </td>

                          {/* Priority */}
                          <td className="py-3.5 px-3">
                            <Badge variant={PRIORITY_COLORS[t.priority] || 'neutral'} className="text-[10px]">
                              {(t.priority || 'medium').toUpperCase()}
                            </Badge>
                          </td>

                          {/* Status */}
                          <td className="py-3.5 px-3">
                            <Badge variant={STATUS_COLORS[taskStatus] || 'neutral'} className="text-[10px]">
                              {STATUS_LABELS[taskStatus] || taskStatus}
                            </Badge>
                          </td>

                          {/* Deadline with 24h warning */}
                          <td className="py-3.5 px-3">
                            <div className="flex flex-col gap-0.5">
                              <span className="font-mono text-slate-700 dark:text-slate-300">
                                {t.deadline ? new Date(t.deadline).toLocaleDateString('en-GB') : t.dueDate || 'No date'}
                              </span>
                              {within24h && (
                                <span className="inline-flex items-center gap-1 text-[10px] text-amber-600 dark:text-amber-400 font-bold">
                                  <AlertCircle className="w-3 h-3" /> Due in 24h
                                </span>
                              )}
                              {overdue && (
                                <span className="inline-flex items-center gap-1 text-[10px] text-rose-600 dark:text-rose-400 font-bold">
                                  <AlertCircle className="w-3 h-3" /> Overdue
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Actions */}
                          <td
                            className="py-3.5 px-4 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenDetail(t)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                                title="View Details"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>

                              {canManage && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenEdit(t)}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                                  title="Edit Task"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {canManage && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveTask(t.id)}
                                  disabled={deletingId === t.id}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                  title="Delete Task"
                                >
                                  <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              /* CARD VIEW */
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredTasks.map((t) => {
                  const within24h = isTaskWithin24Hours(t);
                  const overdue = isTaskOverdue(t);
                  const taskStatus = (t.status || 'todo') as TaskStatus;
                  const canManage = canEditOrDeleteTask(t);

                  return (
                    <div
                      key={t.id}
                      onClick={() => handleOpenDetail(t)}
                      className="p-4 rounded-xl bg-white dark:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] hover:border-slate-300 dark:hover:border-slate-600 hover:shadow-sm transition-all flex flex-col justify-between space-y-3 cursor-pointer"
                    >
                      <div className="space-y-3">
                        {/* Card Top: Badges and 24h Warning */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant={STATUS_COLORS[taskStatus] || 'neutral'} className="text-[10px]">
                              {STATUS_LABELS[taskStatus] || taskStatus}
                            </Badge>
                            <Badge variant={PRIORITY_COLORS[t.priority] || 'neutral'} className="text-[10px]">
                              {(t.priority || 'medium').toUpperCase()}
                            </Badge>
                            {within24h && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center gap-1">
                                <AlertCircle className="w-3 h-3" /> Due &lt;24h
                              </span>
                            )}
                            {overdue && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center gap-1">
                                <AlertCircle className="w-3 h-3" /> Overdue
                              </span>
                            )}
                          </div>

                          <div
                            className="flex items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(t)}
                                className="p-1 rounded-lg text-slate-400 hover:text-brand-600 transition-colors"
                                title="Edit"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => handleRemoveTask(t.id)}
                                disabled={deletingId === t.id}
                                className="p-1 rounded-lg text-slate-400 hover:text-rose-600 transition-colors"
                                title="Delete"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Title and Description */}
                        <div>
                          <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100 group-hover:text-brand-500 transition-colors">
                            {t.title}
                          </h4>
                          {t.description && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                              {t.description}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Card Footer */}
                      <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex items-center justify-between text-xs text-slate-500">
                        <div className="flex items-center gap-2">
                          <div className="w-5 h-5 rounded-full bg-brand-500/10 text-brand-600 dark:text-brand-400 font-bold text-[9px] flex items-center justify-center">
                            {t.assignedTo?.charAt(0) || 'U'}
                          </div>
                          <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[120px]">
                            {t.assignedTo}
                          </span>
                          {t.assignees && t.assignees.length > 1 && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-400">
                              <User className="w-3 h-3" />+{t.assignees.length - 1}
                            </span>
                          )}
                          {t.projectName && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-white/10">
                              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: t.projectColor || '#6366f1' }} />
                              {t.projectName}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3">
                          {t.comments && t.comments.length > 0 && (
                            <span className="flex items-center gap-1 text-[11px] text-slate-400">
                              <MessageSquare className="w-3.5 h-3.5" />
                              {t.comments.length}
                            </span>
                          )}
                          {t.attachments && t.attachments.length > 0 && (
                            <span className="flex items-center gap-1 text-[11px] text-slate-400">
                              <Paperclip className="w-3.5 h-3.5" />
                              {t.attachments.length}
                            </span>
                          )}
                          <div className="flex items-center gap-1 font-mono text-[11px] text-slate-500">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            <span>
                              {t.deadline ? new Date(t.deadline).toLocaleDateString('en-GB') : t.dueDate || 'No date'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
};
