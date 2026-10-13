import React, { useState, useRef } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { MasterModal } from '../common/MasterModal';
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
  CheckCircle2,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const STATUS_FLOW: TaskStatus[] = ['todo', 'in_progress', 'under_review', 'completed', 'closed'];

const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  under_review: 'Under Review',
  completed: 'Completed',
  closed: 'Closed',
};

export const TaskDetailModal: React.FC = () => {
  const {
    modalState,
    setModalState,
    currentUser,
    activeRole,
    updateTaskStatus,
    updateTaskReviewStatus,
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

  // Review workflow: the reviewer (defaults to the task creator) or a Super Admin
  // signs off a task that is under review.
  const reviewStatus = task.reviewStatus || 'none';
  const isReviewer = isSuperAdmin || Boolean(isCreator);
  const canReview = isReviewer && currentStatus === 'under_review';

  // Calculate available status targets for this user
  const availableStatuses = STATUS_FLOW.filter((st) => {
    if (st === currentStatus) return false;
    const targetIndex = STATUS_FLOW.indexOf(st);
    if (isSuperAdmin || isHR || isDeptManager) return true;
    if (isEmployee) {
      // Employees advance forward only up to "under_review"; completion/closure
      // is a reviewer decision.
      if (st === 'completed' || st === 'closed') return false;
      return targetIndex > currentIndex;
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

  const handleReview = async (decision: 'approved' | 'changes_requested') => {
    try {
      await updateTaskReviewStatus(task.id, decision);
    } catch (err: any) {
      showToast(err.message || 'Failed to submit review decision');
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

  const handleClose = () => {
    setModalState((prev) => ({ ...prev, taskDetail: null }));
  };

  return (
    <MasterModal
      isOpen={!!modalState.taskDetail}
      onClose={handleClose}
      width="lg"
      leadIcon={
        <div className="w-10 h-10 rounded-[8px] bg-[#EDECE4] dark:bg-[#1F2128] text-[#18191E] dark:text-[#F3F3F5] border border-[#E5E3DC] dark:border-[#282A33] flex items-center justify-center">
          <FileText className="w-5 h-5 text-[#24262E] dark:text-[#E2E4EC]" />
        </div>
      }
      title={task.title}
      description={`Task ID: ${task.id} • ${task.department || 'Operations'}`}
      headerActions={
        canEditOrDelete ? (
          <button
            type="button"
            onClick={handleDeleteTask}
            className="h-8 px-2.5 rounded-[8px] text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 border border-transparent hover:border-red-200 dark:hover:border-red-900/50 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
        ) : undefined
      }
      footerLeft={
        <div className="flex items-center gap-2">
          {isWithin24Hours && (
            <span className="flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-amber-500/10 text-amber-700 dark:text-amber-400 text-xs font-semibold border border-amber-500/20">
              <AlertCircle className="w-3.5 h-3.5" />
              Due within 24 hours
            </span>
          )}
          {isOverdue && (
            <span className="flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-red-500/10 text-red-700 dark:text-red-400 text-xs font-semibold border border-red-500/20">
              <AlertCircle className="w-3.5 h-3.5" />
              Overdue
            </span>
          )}
        </div>
      }
      footerRight={
        <button
          type="button"
          onClick={handleClose}
          className="h-10 px-5 text-xs font-semibold rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] bg-[#FAF9F5] dark:bg-[#1C1D22] text-[#18191E] dark:text-zinc-200 hover:bg-[#ECEAE2] transition-colors cursor-pointer"
        >
          Close
        </button>
      }
    >
      <div className="space-y-5 text-xs">
        {/* Top Badges */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-[#F4F3ED] dark:bg-[#1A1C22] rounded-[10px] border border-[#E5E3DC] dark:border-[#282A33]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-[6px] bg-white dark:bg-[#121316] border border-[#E5E3DC] dark:border-[#282A33] font-semibold text-[#18191E] dark:text-white uppercase text-[10px] tracking-wide">
              {STATUS_LABELS[currentStatus] || currentStatus}
            </span>
            {reviewStatus === 'pending_review' && (
              <span className="px-2.5 py-1 rounded-[6px] bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900/60 font-semibold uppercase text-[10px] tracking-wide">
                Pending Review
              </span>
            )}
            {reviewStatus === 'approved' && (
              <span className="px-2.5 py-1 rounded-[6px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/60 font-semibold uppercase text-[10px] tracking-wide">
                Approved
              </span>
            )}
            {reviewStatus === 'changes_requested' && (
              <span className="px-2.5 py-1 rounded-[6px] bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/60 font-semibold uppercase text-[10px] tracking-wide">
                Changes Requested
              </span>
            )}
            <span
              className={cn(
                'px-2.5 py-1 rounded-[6px] font-semibold uppercase text-[10px] tracking-wide border',
                task.priority === 'high'
                  ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border-red-200 dark:border-red-900/60'
                  : task.priority === 'medium'
                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-900/60'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/60'
              )}
            >
              Priority: {task.priority.toUpperCase()}
            </span>
            <span className="flex items-center gap-1 text-[#6E7079] dark:text-[#9DA0AB] font-medium text-xs ml-1">
              <Building2 className="w-3.5 h-3.5" />
              {task.department || 'General'}
            </span>
          </div>
        </div>

        {/* Status Stepper */}
        <div>
          <label className="block text-[11px] font-bold text-[#6E7079] dark:text-[#9DA0AB] uppercase tracking-wider mb-2">
            Status Progression Flow
          </label>
          <div className="grid grid-cols-5 gap-1.5 p-1.5 bg-[#F4F3ED] dark:bg-[#1A1C22] rounded-[10px] border border-[#E5E3DC] dark:border-[#282A33]">
            {STATUS_FLOW.map((st, idx) => {
              const isPast = idx < currentIndex;
              const isCurrent = idx === currentIndex;
              return (
                <div
                  key={st}
                  className={cn(
                    'py-2 px-1 text-center rounded-[8px] font-semibold text-[11px] transition-all flex flex-col items-center gap-1',
                    isCurrent
                      ? 'bg-[#18191E] text-white shadow-xs'
                      : isPast
                      ? 'bg-white dark:bg-[#252731] text-[#18191E] dark:text-zinc-200'
                      : 'text-[#8A8C94] dark:text-zinc-500'
                  )}
                >
                  <span className="w-4 h-4 rounded-full flex items-center justify-center text-[10px]">
                    {isPast ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : idx + 1}
                  </span>
                  <span className="truncate max-w-full text-[10px]">{STATUS_LABELS[st]}</span>
                </div>
              );
            })}
          </div>

          {/* Status Change Selector */}
          {canUpdateStatus && availableStatuses.length > 0 && (
            <div className="mt-3 flex items-center gap-2">
              <span className="text-[#6E7079] dark:text-[#9DA0AB] font-medium">Update status to:</span>
              <div className="flex flex-wrap gap-1.5">
                {availableStatuses.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => handleStatusChange(st)}
                    className="h-8 px-3 rounded-[8px] text-xs font-semibold bg-white dark:bg-[#1A1C22] hover:bg-[#ECEAE2] border border-[#E5E3DC] dark:border-[#282A33] text-[#18191E] dark:text-zinc-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>{STATUS_LABELS[st]}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#8A8C94]" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Reviewer sign-off panel */}
          {canReview && (
            <div className="mt-3 p-3 rounded-[10px] bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/50">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-semibold">
                  <AlertCircle className="w-4 h-4" />
                  <span>This task is awaiting your review sign-off.</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleReview('changes_requested')}
                    className="h-8 px-3 rounded-[8px] text-xs font-semibold bg-white dark:bg-[#1A1C22] hover:bg-red-50 dark:hover:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                    <span>Request Changes</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReview('approved')}
                    className="h-8 px-3 rounded-[8px] text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white border border-emerald-700 transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Approve &amp; Complete</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Assignee waiting-on-review hint */}
          {!canReview && currentStatus === 'under_review' && isEmployee && isAssignee && (
            <div className="mt-3 p-2.5 rounded-[8px] bg-[#F4F3ED] dark:bg-[#1A1C22] border border-[#E5E3DC] dark:border-[#282A33] text-[#6E7079] dark:text-[#9DA0AB] flex items-center gap-2">
              <Clock className="w-3.5 h-3.5" />
              <span>Submitted for review. Awaiting reviewer sign-off before completion.</span>
            </div>
          )}
        </div>

        {/* Description & Details Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 space-y-4">
            <div>
              <label className="block text-[11px] font-bold text-[#6E7079] dark:text-[#9DA0AB] uppercase tracking-wider mb-1.5">
                Description
              </label>
              <div className="p-3.5 bg-white dark:bg-[#16171B] rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] text-[#18191E] dark:text-zinc-200 leading-relaxed min-h-[80px]">
                {task.description ? task.description : <span className="text-[#8A8C94] italic">No description provided for this task.</span>}
              </div>
            </div>

            {/* Attachments Section */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-[11px] font-bold text-[#6E7079] dark:text-[#9DA0AB] uppercase tracking-wider flex items-center gap-1.5">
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
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      className="h-7 px-2.5 rounded-[6px] text-xs font-semibold bg-[#FAF9F5] dark:bg-[#1A1C22] hover:bg-[#ECEAE2] border border-[#E5E3DC] dark:border-[#282A33] text-[#18191E] dark:text-zinc-200 flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Upload className="w-3 h-3" />
                      {isUploading ? 'Uploading...' : 'Attach File'}
                    </button>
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
                      className="p-2.5 rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] bg-white dark:bg-[#16171B] hover:bg-[#FAF9F5] transition-colors flex items-center justify-between gap-2 group"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="w-4 h-4 text-[#18191E] dark:text-zinc-300 shrink-0" />
                        <span className="truncate text-[#18191E] dark:text-zinc-200 font-medium">
                          {url.split('/').pop() || `File ${i + 1}`}
                        </span>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-[#8A8C94] group-hover:text-[#18191E] shrink-0" />
                    </a>
                  ))}
                </div>
              ) : (
                <div className="p-3 bg-[#FAF9F5] dark:bg-[#16171B] rounded-[8px] border border-dashed border-[#E5E3DC] dark:border-[#282A33] text-center text-[#8A8C94] text-xs">
                  No attachments yet.
                </div>
              )}
            </div>
          </div>

          {/* Details Sidebar */}
          <div className="space-y-3 p-3.5 bg-[#F4F3ED] dark:bg-[#1A1C22] rounded-[10px] border border-[#E5E3DC] dark:border-[#282A33]">
            <div>
              <span className="text-[10px] uppercase font-bold text-[#8A8C94] block mb-0.5">Assigned To</span>
              <div className="flex items-center gap-2 font-semibold text-[#18191E] dark:text-white">
                <User className="w-3.5 h-3.5 text-[#18191E] dark:text-zinc-300" />
                <span>{task.assignedTo || 'Unassigned'}</span>
              </div>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold text-[#8A8C94] block mb-0.5">Assigned By</span>
              <div className="flex items-center gap-2 font-medium text-[#4F525B] dark:text-zinc-300">
                <User className="w-3.5 h-3.5 text-[#8A8C94]" />
                <span>{task.assignedBy || task.createdBy || 'Leadership'}</span>
              </div>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold text-[#8A8C94] block mb-0.5">Deadline</span>
              <div className="flex items-center gap-2 font-medium text-[#4F525B] dark:text-zinc-300">
                <Calendar className="w-3.5 h-3.5 text-[#8A8C94]" />
                <span>{task.deadline ? new Date(task.deadline).toLocaleDateString('en-GB') : task.dueDate || 'No deadline'}</span>
              </div>
            </div>

            <div>
              <span className="text-[10px] uppercase font-bold text-[#8A8C94] block mb-0.5">Department</span>
              <div className="flex items-center gap-2 font-medium text-[#4F525B] dark:text-zinc-300">
                <Building2 className="w-3.5 h-3.5 text-[#8A8C94]" />
                <span>{task.department || 'Operations'}</span>
              </div>
            </div>

            {task.projectName && (
              <div>
                <span className="text-[10px] uppercase font-bold text-[#8A8C94] block mb-0.5">Project</span>
                <div className="flex items-center gap-2 font-medium text-[#4F525B] dark:text-zinc-300">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: task.projectColor || '#6366f1' }}
                  />
                  <span className="truncate">{task.projectName}</span>
                </div>
              </div>
            )}

            {task.assignees && task.assignees.length > 0 && (
              <div>
                <span className="text-[10px] uppercase font-bold text-[#8A8C94] block mb-1">
                  Team ({task.assignees.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {task.assignees.map((a) => (
                    <span
                      key={a.employeeId}
                      className={cn(
                        'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border',
                        a.role === 'lead'
                          ? 'bg-brand-500/10 text-brand-700 dark:text-brand-300 border-brand-500/30'
                          : 'bg-white dark:bg-[#16171B] text-[#4F525B] dark:text-zinc-300 border-[#E5E3DC] dark:border-[#282A33]'
                      )}
                      title={a.role === 'lead' ? 'Lead — drives status' : 'Member — collaborator'}
                    >
                      {a.role === 'lead' && <User className="w-3 h-3" />}
                      {a.name}
                      {a.role === 'lead' && <span className="opacity-70">(lead)</span>}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {task.createdAt && (
              <div>
                <span className="text-[10px] uppercase font-bold text-[#8A8C94] block mb-0.5">Created At</span>
                <div className="flex items-center gap-2 text-[#8A8C94] text-[11px]">
                  <Clock className="w-3.5 h-3.5 text-[#8A8C94]" />
                  <span>{new Date(task.createdAt).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Comments Section */}
        <div className="pt-3 border-t border-[#E5E3DC] dark:border-[#282A33]">
          <label className="text-[11px] font-bold text-[#6E7079] dark:text-[#9DA0AB] uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5" />
            Comments & Activity ({task.comments?.length || 0})
          </label>

          {/* Comment Thread */}
          <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1 mb-3">
            {task.comments && task.comments.length > 0 ? (
              task.comments.map((cmt) => (
                <div
                  key={cmt.id}
                  className="p-3 rounded-[8px] bg-[#FAF9F5] dark:bg-[#16171B] border border-[#E5E3DC] dark:border-[#282A33] flex items-start gap-2.5"
                >
                  <div className="w-6 h-6 rounded-full bg-[#EDECE4] dark:bg-[#252731] text-[#18191E] dark:text-zinc-200 font-bold flex items-center justify-center text-[10px] shrink-0 mt-0.5">
                    {cmt.userName?.charAt(0) || 'U'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-semibold text-[#18191E] dark:text-white truncate">
                        {cmt.userName}
                      </span>
                      <span className="text-[10px] text-[#8A8C94] shrink-0">
                        {new Date(cmt.createdAt).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}
                      </span>
                    </div>
                    <p className="text-[#4F525B] dark:text-zinc-300 leading-relaxed break-words whitespace-pre-wrap text-xs">
                      {cmt.message}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-center py-4 text-[#8A8C94] text-xs italic">
                No comments yet. Start the conversation below.
              </p>
            )}
          </div>

          {/* Add Comment Form */}
          {canInteract && (
            <form onSubmit={handleCommentSubmit} className="flex gap-2">
              <input
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="Write a comment or update..."
                className="flex-1 h-10 px-3.5 rounded-[8px] border border-[#DCD9D0] dark:border-[#282A33] bg-white dark:bg-[#16171B] text-[#18191E] dark:text-zinc-100 placeholder:text-[#9EA0A8] focus:outline-none focus:border-[#18191E] text-xs transition-colors"
              />
              <button
                type="submit"
                disabled={!commentInput.trim() || isSubmittingComment}
                className="h-10 px-4 rounded-[8px] bg-[#18191E] hover:bg-[#2A2B33] disabled:opacity-40 text-white font-semibold text-xs flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Post</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </MasterModal>
  );
};
