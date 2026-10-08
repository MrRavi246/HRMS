import React, { useState } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  CheckSquare,
  Plus,
  Calendar,
  AlertCircle,
  CheckCircle2,
  UserCheck,
  ShieldAlert,
  Send,
  Users,
  Check,
  X,
  MessageSquare,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';
import { PersonalTodoList } from '../common/PersonalTodoList';

export const TasksView: React.FC = () => {
  const {
    tasks,
    toggleTaskCompletion,
    toggleSubtask,
    setModalState,
    activeRole,
    currentUser,
    updateTaskReviewStatus,
    deleteTask,
    clearCompletedTasks,
    showToast,
    personalTodos,
  } = useHRMS();

  const [taskMode, setTaskMode] = useState<'sprint_board' | 'personal_todos'>('sprint_board');
  const isHRorAdmin = activeRole !== 'employee';
  const [filterTab, setFilterTab] = useState<'assigned_to_me' | 'delegated_by_me' | 'all'>(() =>
    isHRorAdmin ? 'all' : 'assigned_to_me'
  );

  // Filter tasks according to active tab and role
  const displayedTasks = tasks.filter((t) => {
    if (filterTab === 'assigned_to_me') {
      const uName = (currentUser.name || '').toLowerCase().trim();
      const uCode = (currentUser.employeeCode || '').toLowerCase().trim();
      const assigned = (t.assignedTo || '').toLowerCase().trim();
      const assignedId = ((t as any).assignedToId || '').toLowerCase().trim();
      return (
        assigned === uName ||
        (uName && (assigned.includes(uName) || uName.includes(assigned))) ||
        (uCode && (assigned.includes(uCode) || assignedId === uCode || assignedId === `emp-cmk-${uCode}`)) ||
        t.assignedTo === 'Me'
      );
    }
    if (filterTab === 'delegated_by_me') {
      const uName = (currentUser.name || '').toLowerCase().trim();
      const created = (t.createdBy || '').toLowerCase().trim();
      return created === uName || (uName && (created.includes(uName) || uName.includes(created)));
    }
    // 'all' view (available to leadership/HR or when toggled)
    return true;
  });

  const isTaskCompleted = (t: any): boolean => {
    if (!t) return false;
    if (t.completed) return true;
    if (t.progress === 100) return true;
    if (t.reviewStatus === 'approved') return true;
    if (Array.isArray(t.subtasks) && t.subtasks.length > 0 && t.subtasks.every((s: any) => s.done)) return true;
    return false;
  };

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
    setDeletingId(id);
    try {
      await deleteTask(id);
    } finally {
      setDeletingId(null);
    }
  };

  const myAssignedCount = tasks.filter((t) => t.assignedTo === currentUser.name || t.assignedTo === currentUser.employeeCode).length;
  const sentReviewCount = tasks.filter((t) => t.createdBy === currentUser.name && t.taskType === 'review_request').length;
  const pendingReviewCount = tasks.filter((t) => t.reviewStatus === 'pending_review').length;
  const completedCount = displayedTasks.filter(isTaskCompleted).length;

  return (
    <div className="space-y-6 max-w-[1500px] mx-auto pb-10">
      {/* Top Level Mode Switcher */}
      <div className="flex items-center justify-between bg-white dark:bg-white/5 p-2 rounded-2xl border border-slate-200/80 dark:border-white/10 shadow-2xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTaskMode('sprint_board')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
              taskMode === 'sprint_board'
                ? 'bg-[#111214] text-white dark:bg-white dark:text-black shadow-xs'
                : 'text-secondaryText hover:text-primaryText hover:bg-slate-100 dark:hover:bg-white/10'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Sprint Deliverables & Peer Reviews</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-200 dark:bg-white/10 font-mono font-bold">
              {tasks.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTaskMode('personal_todos')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
              taskMode === 'personal_todos'
                ? 'bg-[#111214] text-white dark:bg-white dark:text-black shadow-xs'
                : 'text-secondaryText hover:text-primaryText hover:bg-slate-100 dark:hover:bg-white/10'
            }`}
          >
            <span>My Personal To-Do List</span>
            {personalTodos.filter((t) => !t.completed).length > 0 && (
              <span className="w-4 h-4 rounded-full bg-[#A3E635] text-[#111214] text-[9px] font-black flex items-center justify-center">
                {personalTodos.filter((t) => !t.completed).length}
              </span>
            )}
          </button>
        </div>

        {taskMode === 'sprint_board' && (
          <Button
            variant="primary"
            onClick={() => setModalState((prev) => ({ ...prev, createTask: true }))}
            icon={<Plus className="w-3.5 h-3.5" />}
          >
            New Deliverable
          </Button>
        )}
      </div>

      {taskMode === 'personal_todos' ? (
        <PersonalTodoList
          title={isHRorAdmin ? 'HR Operations & Personal To-Do Cockpit' : 'My Personal Daily To-Do List'}
          subtitle={
            isHRorAdmin
              ? 'Private daily checklist for staff reviews, payroll follow-ups & people operations'
              : 'Your private daily checklist for shift tasks, DAR items & personal reminders'
          }
        />
      ) : (
        <>
          {/* 1. KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title={isHRorAdmin ? 'Active Deliverables' : 'My Active Tasks'}
          value={displayedTasks.length}
          subtitle="Sprint Q3-W9 targets"
          icon={CheckSquare}
          accentColor="brand"
        />
        <MetricCard
          title="Director Reviews & Sign-offs"
          value={`${pendingReviewCount} Active`}
          subtitle="Leadership evaluation"
          icon={UserCheck}
          accentColor="purple"
        />
        <MetricCard
          title="Completed Deliverables"
          value={completedCount}
          subtitle="Passed acceptance criteria"
          icon={CheckCircle2}
          accentColor="amber"
        />
        <MetricCard
          title="Sent by Me for Sign-off"
          value={`${sentReviewCount} Requests`}
          subtitle="Awaiting director feedback"
          icon={Send}
          accentColor="blue"
        />
      </div>

      {/* 2. Main Task Management Board */}
      <Card>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-base font-black text-primaryText">
              Sprint Task Deliverables & Peer Reviews
            </h3>
            <p className="text-xs text-secondaryText mt-0.5">
              Collaborate with colleagues, assign deliverables, and escalate tasks for Director/Manager reviews
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Quick Action Buttons */}
            {completedCount > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={handleClearCompleted}
                disabled={isClearing}
                icon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                className="text-xs font-bold border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 bg-rose-50/50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-900/50 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isClearing ? 'Clearing...' : `Clear Completed (${completedCount})`}
              </Button>
            )}

            <Button
              size="sm"
              variant="outline"
              onClick={() => setModalState((prev) => ({ ...prev, createTask: true }))}
              icon={<UserCheck className="w-3.5 h-3.5 text-[#65A30D]" />}
              className="text-xs font-bold"
            >
              Request Director Review
            </Button>

            <Button
              size="sm"
              variant="primary"
              onClick={() => setModalState((prev) => ({ ...prev, createTask: true }))}
              icon={<Plus className="w-3.5 h-3.5" />}
              className="text-xs font-bold"
            >
              Assign to Team
            </Button>
          </div>
        </div>

        {/* View Tabs */}
        <div className="flex items-center gap-2 p-1.5 bg-slate-100 dark:bg-zinc-800/80 rounded-2xl mb-6 w-fit">
          <button
            onClick={() => setFilterTab('assigned_to_me')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              filterTab === 'assigned_to_me'
                ? 'bg-white dark:bg-zinc-750 text-[#111214] dark:text-zinc-100 shadow-xs'
                : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
            }`}
          >
            Assigned to Me ({myAssignedCount})
          </button>

          <button
            onClick={() => setFilterTab('delegated_by_me')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              filterTab === 'delegated_by_me'
                ? 'bg-white dark:bg-zinc-750 text-[#111214] dark:text-zinc-100 shadow-xs'
                : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
            }`}
          >
            Sent for Review / Delegated by Me
          </button>

          {isHRorAdmin && (
            <button
              onClick={() => setFilterTab('all')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                filterTab === 'all'
                  ? 'bg-white dark:bg-zinc-750 text-[#111214] dark:text-zinc-100 shadow-xs'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
              }`}
            >
              All Team Tasks ({tasks.length})
            </button>
          )}
        </div>

        {/* Task Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {displayedTasks.map((task) => {
            const isCompleted = isTaskCompleted(task);
            const isReviewType = task.taskType === 'review_request' || task.taskType === 'approval_request';
            const isAssignedToCurrentUser =
              task.assignedTo === currentUser.name ||
              task.reviewer === currentUser.name ||
              task.assignedTo === 'Kamal David';
            const displayProgress = isCompleted ? 100 : task.progress;
            const doneSubtasksCount = isCompleted
              ? task.subtasks.length
              : task.subtasks.filter((s) => s.done).length;

            return (
              <div
                key={task.id}
                className="p-5 rounded-3xl bg-white dark:bg-zinc-900/90 border border-slate-200/80 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 hover:shadow-md transition-all space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  {/* Top Badges */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {task.taskType === 'review_request' ? (
                        <span className="text-[10px] font-black bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200/60 dark:border-purple-800/60 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <UserCheck className="w-3 h-3" /> Director Review Needed
                        </span>
                      ) : task.taskType === 'approval_request' ? (
                        <span className="text-[10px] font-black bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/60 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <ShieldAlert className="w-3 h-3" /> Formal Sign-off
                        </span>
                      ) : (
                        <span className="text-[10px] font-black bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <CheckSquare className="w-3 h-3" /> Team Deliverable
                        </span>
                      )}

                      <Badge
                        variant={
                          task.priority === 'urgent'
                            ? 'error'
                            : task.priority === 'high'
                            ? 'warning'
                            : 'neutral'
                        }
                        className="text-[10px]"
                      >
                        {task.priority.toUpperCase()}
                      </Badge>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] font-semibold text-slate-400 dark:text-zinc-500 font-mono tabular-nums">
                        Due: {task.dueDate}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTask(task.id)}
                        disabled={deletingId === task.id}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer disabled:opacity-50"
                        title="Remove deliverable"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                      </button>
                    </div>
                  </div>

                  {/* Title & Context */}
                  <div>
                    <h4 className="text-sm font-black text-primaryText dark:text-zinc-100 leading-snug">{task.title}</h4>
                    <p className="text-xs text-secondaryText dark:text-zinc-400 mt-1 leading-relaxed">{task.description}</p>
                  </div>

                  {/* Progress Slider */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-secondaryText dark:text-zinc-400">Checklist Progress</span>
                      <span className="text-primaryText dark:text-zinc-100 font-bold tabular-nums font-mono">{displayProgress}%</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-zinc-800 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-brand-500 h-full rounded-full transition-all duration-300"
                        style={{ width: `${displayProgress}%` }}
                      />
                    </div>
                  </div>

                  {/* Subtasks Checklist */}
                  <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                    <p className="text-[11px] font-bold text-secondaryText dark:text-zinc-400 uppercase tracking-wider tabular-nums font-mono">
                      Verification Subtasks ({doneSubtasksCount}/{task.subtasks.length})
                    </p>
                    <div className="space-y-1.5">
                      {task.subtasks.map((sub) => {
                        const isSubDone = isCompleted || sub.done;
                        return (
                          <label
                            key={sub.id}
                            className="flex items-center gap-2.5 text-xs text-primaryText dark:text-zinc-200 hover:text-brand-700 dark:hover:text-brand-400 cursor-pointer select-none"
                          >
                            <input
                              type="checkbox"
                              checked={isSubDone}
                              onChange={() => toggleSubtask(task.id, sub.id)}
                              className="rounded border-slate-300 dark:border-zinc-700 text-brand-600 focus:ring-brand-500 w-3.5 h-3.5"
                            />
                            <span className={isSubDone ? 'line-through text-secondaryText dark:text-zinc-500' : 'font-medium'}>
                              {sub.title}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Footer and Leadership Review Actions */}
                <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 space-y-3">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-zinc-400">
                    <div>
                      <span>Assigned to: </span>
                      <strong className="text-slate-800 dark:text-zinc-200">{task.assignedTo}</strong>
                    </div>
                    {task.createdBy && (
                      <div>
                        <span>Created by: </span>
                        <strong className="text-slate-800 dark:text-zinc-200">{task.createdBy}</strong>
                      </div>
                    )}
                  </div>

                  {/* If this task is a review request */}
                  {isReviewType ? (
                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200/80 dark:border-zinc-700/80 flex flex-col sm:flex-row items-center justify-between gap-2">
                      <div className="text-xs">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 block">
                          Reviewer / Authority
                        </span>
                        <span className="font-bold text-[#111318] dark:text-zinc-100 text-xs">
                          {task.reviewer || task.assignedTo}
                        </span>
                        <span
                          className={`ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            task.reviewStatus === 'approved'
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60'
                              : task.reviewStatus === 'changes_requested'
                              ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/60'
                              : 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200/60 dark:border-purple-800/60'
                          }`}
                        >
                          {task.reviewStatus === 'approved'
                            ? 'Approved ✓'
                            : task.reviewStatus === 'changes_requested'
                            ? 'Changes Requested'
                            : 'Pending Sign-off'}
                        </span>
                      </div>

                      {/* Reviewer Action Buttons */}
                      {task.reviewStatus !== 'approved' && !isCompleted ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => updateTaskReviewStatus(task.id, 'approved')}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1 shadow-xs transition-colors cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Sign Off
                          </button>
                          <button
                            onClick={() => updateTaskReviewStatus(task.id, 'changes_requested')}
                            className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-zinc-700 hover:bg-slate-300 dark:hover:bg-zinc-600 text-slate-700 dark:text-zinc-200 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" /> Request Changes
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleRemoveTask(task.id)}
                            disabled={deletingId === task.id}
                            className="text-xs font-bold px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/90 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 hover:text-rose-700 flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
                            title="Remove completed deliverable"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                            <span>{deletingId === task.id ? 'Removing...' : 'Remove'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => toggleTaskCompletion(task.id)}
                        className={`text-xs font-bold px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
                          isCompleted
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                            : 'bg-[#111214] text-white hover:bg-slate-800 dark:bg-white dark:text-black dark:hover:bg-slate-200'
                        }`}
                      >
                        {isCompleted ? 'Completed ✓' : 'Mark Deliverable as Done'}
                      </button>

                      {isCompleted && (
                        <button
                          type="button"
                          onClick={() => handleRemoveTask(task.id)}
                          disabled={deletingId === task.id}
                          className="text-xs font-bold px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/90 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 hover:text-rose-700 flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
                          title="Remove completed deliverable"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                          <span>{deletingId === task.id ? 'Removing...' : 'Remove'}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {displayedTasks.length === 0 && (
          <div className="text-center py-12 text-slate-400 dark:text-zinc-500 text-xs">
            <CheckSquare className="w-8 h-8 text-slate-300 dark:text-zinc-600 mx-auto mb-2" />
            No tasks in this category. Click <strong className="text-slate-600 dark:text-zinc-300">"Request Director Review"</strong> or <strong className="text-slate-600 dark:text-zinc-300">"Assign to Team"</strong> above.
          </div>
        )}
      </Card>
        </>
      )}
    </div>
  );
};
