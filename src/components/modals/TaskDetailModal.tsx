import React, { useState, useRef } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { TaskStatus, TaskItem } from '../../types/hrms';
import {
  Calendar,
  Clock,
  User,
  Building2,
  AlertCircle,
  Paperclip,
  MessageSquare,
  Send,
  Upload,
  FileText,
  Trash2,
  Edit2,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';

const STATUS_FLOW: TaskStatus[] = ['todo', 'in_progress', 'under_review', 'completed', 'closed'];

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

export const TaskDetailModal: React.FC = () => {
  const {
    modalState,
    setModalState,
    currentUser,
    activeRole,
    updateTaskStatus,
    addTaskComment,
    uploadTaskAttachment,
    deleteTask,
    showToast,
  } = useHRMS();

  const task = modalState.taskDetail;
  const [commentInput, setCommentInput] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!task) return null;

  const currentStatus: TaskStatus = (task.status || 'todo') as TaskStatus;
  const currentIndex = STATUS_FLOW.indexOf(currentStatus);

  // Determine user permissions
  const isSuperAdmin = activeRole === 'super_admin';
  const isHR = activeRole === 'hr_manager';
  const isDeptManager = activeRole === 'department_manager';
  const isEmployee = activeRole === 'employee';

  const uName = (currentUser.name || '').toLowerCase().trim();
  const uCode = (currentUser.employeeCode || '').toLowerCase().trim();
  const assigned = (task.assignedTo || '').toLowerCase().trim();
  const assignedId = (task.assignedToId || '').toLowerCase().trim();

  const isAssignee =
    assigned === uName ||
    (uName && (assigned.includes(uName) || uName.includes(assigned))) ||
    (uCode && (assigned.includes(uCode) || assignedId === uCode || assignedId.includes(uCode))) ||
    task.assignedTo === 'Me' ||
    task.assignedToId === currentUser.id;

  const isCreator =
    task.createdById === currentUser.id ||
    task.assignedById === currentUser.id ||
    (task.createdBy && task.createdBy.toLowerCase() === uName) ||
    (task.assignedBy && task.assignedBy.toLowerCase() === uName);

  // Can change status?
  const canUpdateStatus = isSuperAdmin || isHR || isDeptManager || (isEmployee && isAssignee);

  // Can comment or attach?
  const canInteract = isSuperAdmin || isHR || isDeptManager || (isEmployee && isAssignee);

  // Can edit or delete?
  const canEditOrDelete = isSuperAdmin || ((isHR || isDeptManager) && isCreator);

  // Calculate available status targets for this user
  const availableStatuses = STATUS_FLOW.filter((st) => {
    if (st === currentStatus) return false;
    const targetIndex = STATUS_FLOW.indexOf(st);
    if (isSuperAdmin || isHR || isDeptManager) return true; // Leaders can move forward or backward
    if (isEmployee) {
      return targetIndex > currentIndex; // Employee can only move forward
    }
    return false;
  });

  // Deadline 24h warning check
  const isWithin24Hours = (() => {
    if (!task.deadline && !task.dueDate) return false;
    const deadlineStr = task.deadline || task.dueDate;
    const targetDate = new Date(deadlineStr!).getTime();
    const now = Date.now();
    const diff = targetDate - now;
    return diff > 0 && diff <= 24 * 60 * 60 * 1000 && currentStatus !== 'completed' && currentStatus !== 'closed';
  })();

  const isOverdue = (() => {
    if (!task.deadline && !task.dueDate) return false;
    const deadlineStr = task.deadline || task.dueDate;
    const targetDate = new Date(deadlineStr!).getTime();
    return targetDate < Date.now() && currentStatus !== 'completed' && currentStatus !== 'closed';
  })();

  const handleStatusChange = async (newStatus: TaskStatus) => {
    try {
      await updateTaskStatus(task.id, newStatus);
    } catch (err: any) {
      showToast(err.message || 'Failed to update status');
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentInput.trim() || isSubmittingComment) return;

    setIsSubmittingComment(true);
    try {
      await addTaskComment(task.id, commentInput);
      setCommentInput('');
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      await uploadTaskAttachment(task.id, file);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteTask = async () => {
    if (!window.confirm(`Are you sure you want to delete task "${task.title}"?`)) return;
    try {
      await deleteTask(task.id);
      setModalState((prev) => ({ ...prev, taskDetail: null }));
    } catch (err: any) {
      showToast(err.message || 'Failed to delete task');
    }
  };

  return (
    <Modal
      isOpen={!!modalState.taskDetail}
      onClose={() => setModalState((prev) => ({ ...prev, taskDetail: null }))}
      title={task.title}
      subtitle={`Task ID: ${task.id} • Assigned in ${task.department || 'Operations'}`}
      maxWidth="3xl"
    >
      <div className="space-y-6 text-xs">
        {/* Top Badges and Warnings */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-50 dark:bg-white/5 rounded-2xl border border-slate-200 dark:border-white/10">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={STATUS_COLORS[currentStatus] || 'neutral'}>
              {STATUS_LABELS[currentStatus] || currentStatus}
            </Badge>
            <Badge variant={PRIORITY_COLORS[task.priority] || 'neutral'}>
              Priority: {task.priority.toUpperCase()}
            </Badge>
            <span className="flex items-center gap-1 text-slate-500 font-medium">
              <Building2 className="w-3.5 h-3.5" />
              {task.department || 'General'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isWithin24Hours && (
              <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-semibold border border-amber-500/20">
                <AlertCircle className="w-3.5 h-3.5" />
                Due within 24 hours
              </span>
            )}
            {isOverdue && (
              <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 font-semibold border border-rose-500/20">
                <AlertCircle className="w-3.5 h-3.5" />
                Overdue
              </span>
            )}
            {canEditOrDelete && (
              <Button
                variant="danger"
                size="sm"
                onClick={handleDeleteTask}
                className="py-1 px-2.5 gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </Button>
            )}
          </div>
        </div>

        {/* Status Linear Stepper */}
        <div>
          <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-2">
            Status Progression Flow
          </label>
          <div className="grid grid-cols-5 gap-1.5 p-1.5 bg-slate-100 dark:bg-white/5 rounded-2xl">
            {STATUS_FLOW.map((st, idx) => {
              const isPast = idx < currentIndex;
              const isCurrent = idx === currentIndex;
              return (
                <div
                  key={st}
                  className={`py-2 px-1 text-center rounded-xl font-bold text-[10px] transition-all flex flex-col items-center gap-1 ${
                    isCurrent
                      ? 'bg-brand-600 text-white shadow-xs'
                      : isPast
                      ? 'bg-white dark:bg-white/10 text-slate-800 dark:text-slate-200'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full flex items-center justify-center text-[9px] border">
                    {isPast ? <CheckCircle2 className="w-3 h-3 text-emerald-500" /> : idx + 1}
                  </span>
                  <span className="truncate max-w-full">{STATUS_LABELS[st]}</span>
                </div>
              );
            })}
          </div>

          {/* Status Change Selector if permitted */}
          {canUpdateStatus && availableStatuses.length > 0 && (
            <div className="mt-3 flex items-center gap-2">
              <span className="text-slate-500 font-medium">Update status to:</span>
              <div className="flex flex-wrap gap-1.5">
                {availableStatuses.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => handleStatusChange(st)}
                    className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-white dark:bg-white/10 hover:bg-slate-100 dark:hover:bg-white/15 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 transition-colors flex items-center gap-1"
                  >
                    <span>{STATUS_LABELS[st]}</span>
                    <ArrowRight className="w-3 h-3 text-slate-400" />
                  </button>
                ))}
              </div>
            </div>
          )}
          {!canUpdateStatus && (
            <p className="mt-2 text-[11px] text-slate-400 italic">
              Status changes are restricted to the task assignee or leadership.
            </p>
          )}
        </div>

        {/* Description & Metadata Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 space-y-4">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                Description
              </label>
              <div className="p-3.5 bg-slate-50 dark:bg-white/5 rounded-2xl border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 leading-relaxed min-h-[80px]">
                {task.description ? task.description : <span className="text-slate-400 italic">No description provided for this task.</span>}
              </div>
            </div>

            {/* Attachments Section */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5" />
                  Attachments ({task.attachments?.length || 0})
                </label>
                {canInteract && (
                  <div>
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      className="py-1 px-2.5 text-[11px] gap-1"
                    >
                      <Upload className="w-3 h-3" />
                      {isUploading ? 'Uploading...' : 'Attach File'}
                    </Button>
                  </div>
                )}
              </div>

              {task.attachments && task.attachments.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {task.attachments.map((url, i) => (
                    <a
                      key={i}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 transition-colors flex items-center justify-between gap-2 group"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="w-4 h-4 text-brand-500 shrink-0" />
                        <span className="truncate text-slate-700 dark:text-slate-200 font-medium">
                          {url.split('/').pop() || `File ${i + 1}`}
                        </span>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-brand-500 shrink-0" />
                    </a>
                  ))}
                </div>
              ) : (
                <div className="p-3 bg-slate-50 dark:bg-white/5 rounded-xl border border-dashed border-slate-200 dark:border-white/10 text-center text-slate-400 text-xs">
                  No attachments yet.
                </div>
              )}
            </div>
          </div>

          {/* Details Sidebar */}
          <div className="space-y-3.5 p-3.5 bg-slate-50 dark:bg-white/5 rounded-2xl border border-slate-200 dark:border-white/10">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Assigned To</span>
              <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200">
                <User className="w-3.5 h-3.5 text-brand-500" />
                <span>{task.assignedTo || 'Unassigned'}</span>
              </div>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Assigned By</span>
              <div className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
                <User className="w-3.5 h-3.5 text-slate-400" />
                <span>{task.assignedBy || task.createdBy || 'Leadership'}</span>
              </div>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Deadline</span>
              <div className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>{task.deadline ? new Date(task.deadline).toLocaleDateString('en-GB') : task.dueDate || 'No deadline'}</span>
              </div>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Department</span>
              <div className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                <span>{task.department || 'Operations'}</span>
              </div>
            </div>

            {task.createdAt && (
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Created At</span>
                <div className="flex items-center gap-2 text-slate-500 text-[11px]">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  <span>{new Date(task.createdAt).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Comments Section */}
        <div className="pt-2 border-t border-slate-100 dark:border-white/10">
          <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5" />
            Comments & Activity ({task.comments?.length || 0})
          </label>

          {/* Comment Thread */}
          <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1 mb-3">
            {task.comments && task.comments.length > 0 ? (
              task.comments.map((cmt) => (
                <div
                  key={cmt.id}
                  className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/10 flex items-start gap-2.5"
                >
                  <div className="w-6 h-6 rounded-full bg-brand-500/20 text-brand-600 dark:text-brand-400 font-bold flex items-center justify-center text-[10px] shrink-0 mt-0.5">
                    {cmt.userName?.charAt(0) || 'U'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold text-slate-800 dark:text-slate-200 truncate">
                        {cmt.userName}
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {new Date(cmt.createdAt).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}
                      </span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed break-words whitespace-pre-wrap">
                      {cmt.message}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-center py-4 text-slate-400 text-xs italic">
                No comments yet. Start the conversation below.
              </p>
            )}
          </div>

          {/* Add Comment Form */}
          {canInteract ? (
            <form onSubmit={handleCommentSubmit} className="flex gap-2">
              <input
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="Write a comment or update..."
                className="flex-1 px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={!commentInput.trim() || isSubmittingComment}
                className="px-4 py-2.5 rounded-2xl gap-1 shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                Post
              </Button>
            </form>
          ) : (
            <p className="text-xs text-slate-400 italic">
              You must be assigned to this task or leadership to comment.
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
};
