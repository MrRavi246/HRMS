import React, { useState, useEffect, useMemo } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { MasterModal } from '../common/MasterModal';
import { TaskPriority } from '../../types/hrms';
import { taskService } from '../../services/api';
import { getDiffPayload } from '../../utils/partialUpdate';
import {
  CheckSquare,
  UserCheck,
  Calendar,
  AlertCircle,
  Plus,
  Trash2,
  Upload,
  Paperclip,
  ShieldAlert,
  Search,
  RefreshCw,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export const CreateTaskModal: React.FC = () => {
  const {
    modalState,
    setModalState,
    addTask,
    editTaskItem,
    currentUser,
    activeRole,
    employees,
    projects,
    createProject,
    showToast,
  } = useHRMS();

  const isEditing = !!modalState.editTask;
  const editingTask = modalState.editTask;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [deadline, setDeadline] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 5);
    return d.toISOString().split('T')[0];
  });
  const [assigneeId, setAssigneeId] = useState('');
  const [attachments, setAttachments] = useState<string[]>([]);
  const [subtasks, setSubtasks] = useState<string[]>([]);
  const [newSubtaskInput, setNewSubtaskInput] = useState('');
  const [projectId, setProjectId] = useState('');
  const [showNewProject, setShowNewProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [originalSnapshot, setOriginalSnapshot] = useState<any>(null);
  const [isLoadingRecord, setIsLoadingRecord] = useState(false);

  // Normalize role helper
  const normalizeRoleName = (role?: string) => {
    if (!role) return 'employee';
    const r = role.toLowerCase().replace(/[\s-]/g, '_');
    if (r === 'superadmin' || r === 'super_admin' || r === 'admin') return 'super_admin';
    if (r === 'hr' || r === 'hr_manager' || r === 'hrmanager') return 'hr_manager';
    if (r === 'departmentmanager' || r === 'department_manager' || r === 'manager' || r === 'dept_manager') return 'department_manager';
    return 'employee';
  };

  const currentRoleNorm = normalizeRoleName(activeRole);
  const userDept = (currentUser.department || '').trim().toLowerCase();

  // Local (not UTC) YYYY-MM-DD so the date picker's minimum matches the user's calendar day
  const toLocalDateStr = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  const todayStr = toLocalDateStr(new Date());
  // When editing a task whose deadline is already in the past, still allow keeping
  // that earlier date; otherwise the minimum selectable date is today.
  const minDeadline = isEditing && deadline && deadline < todayStr ? deadline : todayStr;

  // Filter assignees per strict rules:
  const allowedAssignees = useMemo(() => {
    if (currentRoleNorm === 'employee') return [];

    return (employees || []).filter((emp) => {
      const empRoleNorm = normalizeRoleName(emp.role);
      const empDept = (emp.department || '').trim().toLowerCase();

      if (currentRoleNorm === 'super_admin') {
        return empRoleNorm !== 'super_admin';
      }

      if (currentRoleNorm === 'hr_manager') {
        return empRoleNorm !== 'super_admin';
      }

      if (currentRoleNorm === 'department_manager') {
        return empRoleNorm === 'employee' && (!userDept || empDept === userDept);
      }

      return false;
    });
  }, [employees, currentRoleNorm, userDept]);

  // Pre-fill when editing or opening with DB sync
  useEffect(() => {
    let isMounted = true;
    if (isEditing && editingTask) {
      const initialDeadline = editingTask.deadline
        ? editingTask.deadline.split('T')[0]
        : editingTask.dueDate || new Date().toISOString().split('T')[0];

      const initialAssignee = editingTask.assignedToId || editingTask.assignedTo;

      setTitle(editingTask.title);
      setDescription(editingTask.description || '');
      setPriority(editingTask.priority || 'medium');
      setDeadline(initialDeadline);
      setAssigneeId(initialAssignee);
      setAttachments(editingTask.attachments || []);
      setSubtasks((editingTask.subtasks || []).map((s) => s.title));
      setProjectId(editingTask.projectId || '');
      setMemberIds([]);
      setMemberSearch('');
      setShowNewProject(false);
      setNewProjectName('');

      const snapshot = {
        title: editingTask.title?.trim() || '',
        description: editingTask.description?.trim() || '',
        priority: editingTask.priority || 'medium',
        deadline: initialDeadline,
        assigneeId: initialAssignee,
        attachments: editingTask.attachments || [],
      };
      setOriginalSnapshot(snapshot);
      setIsLoadingRecord(true);

      // Fetch fresh database record
      taskService
        .getTask(editingTask.id)
        .then((res) => {
          if (!isMounted) return;
          if (res.success && res.data) {
            const t = res.data;
            const freshDeadline = t.deadline
              ? t.deadline.split('T')[0]
              : t.dueDate || initialDeadline;
            const freshAssignee = t.assignedToId || t.assignedTo || initialAssignee;

            setTitle(t.title || '');
            setDescription(t.description || '');
            setPriority(t.priority || 'medium');
            setDeadline(freshDeadline);
            setAssigneeId(freshAssignee);
            setAttachments(t.attachments || []);
            setSubtasks((t.subtasks || []).map((s: any) => s.title));
            setProjectId(t.projectId || '');

            setOriginalSnapshot({
              title: t.title?.trim() || '',
              description: t.description?.trim() || '',
              priority: t.priority || 'medium',
              deadline: freshDeadline,
              assigneeId: freshAssignee,
              attachments: t.attachments || [],
            });
          }
        })
        .catch((err) => {
          console.warn('Could not refresh task from database:', err);
        })
        .finally(() => {
          if (isMounted) setIsLoadingRecord(false);
        });
    } else {
      setTitle('');
      setDescription('');
      setPriority('medium');
      const d = new Date();
      d.setDate(d.getDate() + 5);
      setDeadline(d.toISOString().split('T')[0]);
      if (allowedAssignees.length > 0) {
        setAssigneeId(allowedAssignees[0].id);
      }
      setAttachments([]);
      setSubtasks([]);
      setProjectId('');
      setMemberIds([]);
      setMemberSearch('');
      setShowNewProject(false);
      setNewProjectName('');
      setOriginalSnapshot(null);
    }

    return () => {
      isMounted = false;
    };
  }, [isEditing, editingTask, allowedAssignees]);

  // Set default assignee if not set
  useEffect(() => {
    if (!assigneeId && allowedAssignees.length > 0) {
      setAssigneeId(allowedAssignees[0].id);
    }
  }, [allowedAssignees, assigneeId]);

  const handleAddSubtask = () => {
    if (newSubtaskInput.trim()) {
      setSubtasks([...subtasks, newSubtaskInput.trim()]);
      setNewSubtaskInput('');
    }
  };

  const handleRemoveSubtask = (idx: number) => {
    setSubtasks(subtasks.filter((_, i) => i !== idx));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const newUrls = Array.from(files).map((f) => `/uploads/${f.name}`);
      setAttachments((prev) => [...prev, ...newUrls]);
    }
  };

  const handleClose = () => {
    setModalState((prev) => ({ ...prev, createTask: false, editTask: null }));
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!title.trim()) {
      showToast('Task title is required');
      return;
    }

    if (!assigneeId) {
      showToast('Please select a valid assignee');
      return;
    }

    // Guard against past deadlines (browsers without native date-picker min support)
    if (deadline && deadline < minDeadline) {
      showToast('Deadline cannot be a past date. Please pick today or a later date.');
      return;
    }

    const selectedEmployee = employees.find((e) => e.id === assigneeId);
    const assignedName = selectedEmployee ? selectedEmployee.name : 'Assignee';
    const dept = selectedEmployee?.department || currentUser.department || 'Operations';

    if (isEditing && editingTask) {
      const orig = originalSnapshot || {};
      const origNorm = {
        title: orig.title?.trim() || '',
        description: orig.description?.trim() || '',
        priority: orig.priority || 'medium',
        deadline: orig.deadline || '',
        assigneeId: orig.assigneeId || '',
        attachments: orig.attachments || [],
      };

      const currNorm = {
        title: title.trim(),
        description: description.trim(),
        priority,
        deadline,
        assigneeId,
        attachments,
      };

      const diff = getDiffPayload(origNorm, currNorm);

      if (Object.keys(diff).length === 0) {
        showToast('No task modifications detected.');
        setModalState((prev) => ({ ...prev, editTask: null }));
        return;
      }

      const partialUpdates: any = {};
      if ('title' in diff) partialUpdates.title = currNorm.title;
      if ('description' in diff) partialUpdates.description = currNorm.description;
      if ('priority' in diff) partialUpdates.priority = currNorm.priority;
      if ('deadline' in diff) {
        partialUpdates.deadline = currNorm.deadline;
        partialUpdates.dueDate = currNorm.deadline;
      }
      if ('assigneeId' in diff) {
        partialUpdates.assignedToId = assigneeId;
        partialUpdates.assignedTo = assignedName;
        partialUpdates.department = dept;
      }
      if ('attachments' in diff) partialUpdates.attachments = attachments;

      await editTaskItem(editingTask.id, partialUpdates);
      setModalState((prev) => ({ ...prev, editTask: null }));
    } else {
      // Resolve the project: either a newly-created one or an existing selection
      let finalProjectId: string | null = projectId || null;
      if (showNewProject && newProjectName.trim()) {
        const created = await createProject({
          name: newProjectName.trim(),
          department: dept,
          deadline,
          memberIds: [assigneeId, ...memberIds].filter(Boolean),
        });
        if (created) finalProjectId = created.id;
      }

      const cleanMembers = memberIds.filter((id) => id && id !== assigneeId);

      addTask({
        title: title.trim(),
        description: description.trim(),
        priority,
        status: 'todo',
        deadline,
        dueDate: deadline,
        assignedTo: assignedName,
        assignedToId: assigneeId,
        department: dept,
        attachments,
        projectId: finalProjectId,
        memberIds: cleanMembers,
        subtasks: subtasks.map((st, i) => ({
          id: `st-${Date.now()}-${i}`,
          title: st,
          done: false,
        })),
      });
      setModalState((prev) => ({ ...prev, createTask: false }));
    }
  };

  const isOpen = modalState.createTask || !!modalState.editTask;
  if (!isOpen) return null;

  // Block employee role from creating tasks
  if (currentRoleNorm === 'employee' && !isEditing) {
    return (
      <MasterModal
        isOpen={isOpen}
        onClose={handleClose}
        width="sm"
        leadIcon={
          <div className="w-10 h-10 rounded-[8px] bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 border border-red-200/80 dark:border-red-900/60 flex items-center justify-center">
            <ShieldAlert className="w-5 h-5" />
          </div>
        }
        title="Permission Denied"
        description="Task assignment authority restriction"
        footerRight={
          <button
            type="button"
            onClick={handleClose}
            className="h-10 px-4 text-xs font-semibold rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] bg-[#FAF9F5] dark:bg-[#1C1D22] text-[#18191E] dark:text-zinc-200 hover:bg-[#ECEAE2] transition-colors"
          >
            Close
          </button>
        }
      >
        <div className="text-[13px] text-[#52535A] dark:text-zinc-300 leading-relaxed">
          In CMK HRMS, tasks may only be initiated and delegated by leadership (Super Admin, HR, or Department Managers).
        </div>
      </MasterModal>
    );
  }

  return (
    <MasterModal
      isOpen={isOpen}
      onClose={handleClose}
      width="lg"
      leadIcon={
        <div className="w-10 h-10 rounded-[8px] bg-[#EDECE4] dark:bg-[#1F2128] text-[#18191E] dark:text-[#F3F3F5] border border-[#E5E3DC] dark:border-[#282A33] flex items-center justify-center">
          <CheckSquare className="w-5 h-5 text-[#24262E] dark:text-[#E2E4EC]" />
        </div>
      }
      title={isEditing ? 'Edit Task Deliverable' : 'Create & Assign Task'}
      description={
        isEditing
          ? 'Update task details, deadline, priority, or reassign'
          : `Assign responsibility to team members per role hierarchy rules (${activeRole.replace('_', ' ')})`
      }
      footerLeft={
        <div className="text-xs text-[#6E7079] dark:text-[#9DA0AB]">
          Eligible Assignees: <span className="font-semibold text-[#18191E] dark:text-white">{allowedAssignees.length} members</span>
        </div>
      }
      footerRight={
        <>
          <button
            type="button"
            onClick={handleClose}
            className="h-10 px-4 text-xs font-semibold rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] bg-[#FAF9F5] dark:bg-[#1C1D22] text-[#18191E] dark:text-zinc-200 hover:bg-[#ECEAE2] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => handleSubmit()}
            disabled={allowedAssignees.length === 0}
            className="h-10 px-5 text-xs font-semibold rounded-[8px] bg-[#18191E] hover:bg-[#2A2B33] disabled:opacity-40 text-white transition-colors shadow-xs cursor-pointer"
          >
            {isEditing ? 'Save Changes' : 'Create & Assign Task'}
          </button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4.5 text-xs">
        {isLoadingRecord && (
          <div className="flex items-center gap-2 p-2.5 rounded-[8px] bg-amber-50 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/40 text-amber-700 dark:text-amber-300 text-xs animate-pulse">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>Fetching latest task details from database...</span>
          </div>
        )}
        {/* Title */}
        <div>
          <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-1.5">
            Task Title <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Enter Task Title"
            className="w-full h-10 px-3.5 rounded-[8px] border border-[#DCD9D0] dark:border-[#282A33] bg-white dark:bg-[#16171B] text-[#18191E] dark:text-zinc-100 placeholder:text-[#9EA0A8] focus:outline-none focus:border-[#18191E] dark:focus:border-white text-xs transition-colors"
          />
        </div>

        {/* Description */}
        <div>
          <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-1.5">
            Description
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Enter Task Description"
            className="w-full p-3 rounded-[8px] border border-[#DCD9D0] dark:border-[#282A33] bg-white dark:bg-[#16171B] text-[#18191E] dark:text-zinc-100 placeholder:text-[#9EA0A8] focus:outline-none focus:border-[#18191E] dark:focus:border-white text-xs transition-colors"
          />
        </div>

        {/* Assignee & Priority Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Assignee Dropdown */}
          <div>
            <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-1.5">
              Assign To {!isEditing && <span className="text-[#8A8C94] font-normal">(Lead)</span>} <span className="text-red-500">*</span>
            </label>
            {allowedAssignees.length > 0 ? (
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full h-10 px-3 rounded-[8px] border border-[#DCD9D0] dark:border-[#282A33] bg-white dark:bg-[#16171B] text-[#18191E] dark:text-zinc-100 focus:outline-none focus:border-[#18191E] text-xs transition-colors cursor-pointer"
              >
                {allowedAssignees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} • {emp.department} ({emp.role ? emp.role.replace('_', ' ') : 'Employee'})
                  </option>
                ))}
              </select>
            ) : (
              <div className="p-2.5 rounded-[8px] bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 text-xs">
                No eligible candidates available under your department scope.
              </div>
            )}
            <p className="mt-1 text-[11px] text-[#8A8C94]">
              Filtered per role assignment hierarchy ({activeRole.replace('_', ' ')})
            </p>
          </div>

          {/* Priority */}
          <div>
            <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-1.5">
              Priority
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['low', 'medium', 'high'] as const).map((p) => {
                const isSelected = priority === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={cn(
                      'h-10 rounded-[8px] font-semibold uppercase text-[11px] border transition-all cursor-pointer',
                      isSelected
                        ? p === 'high'
                          ? 'bg-[#A31D1D] text-white border-[#A31D1D] shadow-xs'
                          : p === 'medium'
                          ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                          : 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                        : 'bg-[#F4F3ED] dark:bg-[#1A1C22] text-[#4F525B] dark:text-zinc-300 border-[#E5E3DC] dark:border-[#282A33] hover:bg-[#ECEAE2]'
                    )}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Project (group) & Team Members — create mode only */}
        {!isEditing && (
          <div className="space-y-4 p-3.5 rounded-[10px] bg-[#F4F3ED] dark:bg-[#1A1C22] border border-[#E5E3DC] dark:border-[#282A33]">
            <div>
              <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-1.5">
                Project / Group (Optional)
              </label>
              {!showNewProject ? (
                <div className="flex gap-2">
                  <select
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                    className="flex-1 h-10 px-3 rounded-[8px] border border-[#DCD9D0] dark:border-[#282A33] bg-white dark:bg-[#16171B] text-[#18191E] dark:text-zinc-100 focus:outline-none focus:border-[#18191E] text-xs transition-colors cursor-pointer"
                  >
                    <option value="">— No project —</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewProject(true);
                      setProjectId('');
                    }}
                    className="h-10 px-3 rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] bg-white dark:bg-[#1F2128] text-[#18191E] dark:text-zinc-200 hover:bg-[#ECEAE2] transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" /> New
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    placeholder="New project name"
                    className="flex-1 h-10 px-3 rounded-[8px] border border-[#DCD9D0] dark:border-[#282A33] bg-white dark:bg-[#16171B] text-[#18191E] dark:text-zinc-100 placeholder:text-[#9EA0A8] focus:outline-none focus:border-[#18191E] text-xs transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewProject(false);
                      setNewProjectName('');
                    }}
                    className="h-10 px-3 rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] bg-white dark:bg-[#1F2128] text-[#4F525B] dark:text-zinc-300 hover:bg-[#ECEAE2] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-1.5">
                Team Members (Collaborators)
              </label>
              {(() => {
                const q = memberSearch.trim().toLowerCase();
                const base = allowedAssignees.filter((emp) => emp.id !== assigneeId);
                const candidates = base.filter(
                  (emp) =>
                    !q ||
                    emp.name.toLowerCase().includes(q) ||
                    (emp.department || '').toLowerCase().includes(q)
                );

                if (base.length === 0) {
                  return (
                    <p className="text-[11px] text-[#8A8C94]">No additional members available in your scope.</p>
                  );
                }

                return (
                  <>
                    {/* Member search */}
                    <div className="relative mb-2">
                      <Search className="w-3.5 h-3.5 text-[#8A8C94] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={memberSearch}
                        onChange={(e) => setMemberSearch(e.target.value)}
                        placeholder="Search members"
                        className="w-full h-9 pl-9 pr-3 rounded-[8px] border border-[#DCD9D0] dark:border-[#282A33] bg-white dark:bg-[#16171B] text-[#18191E] dark:text-zinc-100 placeholder:text-[#9EA0A8] focus:outline-none focus:border-[#18191E] text-xs transition-colors"
                      />
                    </div>

                    {candidates.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[140px] overflow-y-auto pr-1">
                        {candidates.map((emp) => {
                          const checked = memberIds.includes(emp.id);
                          return (
                            <label
                              key={emp.id}
                              className={cn(
                                'flex items-center gap-2 px-2.5 py-2 rounded-[8px] border cursor-pointer transition-colors',
                                checked
                                  ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60'
                                  : 'bg-white dark:bg-[#16171B] border-[#E5E3DC] dark:border-[#282A33] hover:bg-[#ECEAE2] dark:hover:bg-[#1F2128]'
                              )}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setMemberIds((prev) =>
                                    prev.includes(emp.id)
                                      ? prev.filter((id) => id !== emp.id)
                                      : [...prev, emp.id]
                                  )
                                }
                                className="accent-emerald-600"
                              />
                              <span className="truncate text-[#18191E] dark:text-zinc-200">
                                {emp.name}
                                <span className="text-[#8A8C94]"> • {emp.department}</span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#8A8C94] py-1">
                        No members match “{memberSearch}”.
                      </p>
                    )}

                    {memberIds.length > 0 && (
                      <p className="mt-1.5 text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                        {memberIds.length} member{memberIds.length > 1 ? 's' : ''} selected
                      </p>
                    )}
                  </>
                );
              })()}
              <p className="mt-1.5 text-[11px] text-[#8A8C94]">
                The assignee above is the <span className="font-semibold">lead</span> (drives status &amp; submits for review). Members collaborate via comments, files &amp; checklist.
              </p>
            </div>
          </div>
        )}

        {/* Deadline & Attachments */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-1.5">
              Target Deadline
            </label>
            <input
              type="date"
              value={deadline}
              min={minDeadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="w-full h-10 px-3 rounded-[8px] border border-[#DCD9D0] dark:border-[#282A33] bg-white dark:bg-[#16171B] text-[#18191E] dark:text-zinc-100 focus:outline-none focus:border-[#18191E] text-xs transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-1.5">
              File Attachments
            </label>
            <label className="flex items-center justify-center gap-2 h-10 px-3.5 rounded-[8px] border border-dashed border-[#DCD9D0] dark:border-[#333642] bg-[#FAF9F5] dark:bg-[#1A1C22] hover:bg-[#F3F2EB] cursor-pointer text-[#4F525B] dark:text-zinc-300 transition-colors">
              <Upload className="w-3.5 h-3.5 text-[#18191E] dark:text-zinc-200" />
              <span>{attachments.length > 0 ? `${attachments.length} files attached` : 'Upload documents / PDFs'}</span>
              <input
                type="file"
                multiple
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* Subtasks Checklist */}
        <div className="pt-2">
          <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-1.5">
            Deliverable Checklist / Subtasks (Optional)
          </label>
          <div className="flex gap-2 mb-2">
            <input
              type="text"
              value={newSubtaskInput}
              onChange={(e) => setNewSubtaskInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSubtask();
                }
              }}
              placeholder="Add check item"
              className="flex-1 h-10 px-3 rounded-[8px] border border-[#DCD9D0] dark:border-[#282A33] bg-white dark:bg-[#16171B] text-[#18191E] dark:text-zinc-100 text-xs focus:outline-none focus:border-[#18191E]"
            />
            <button
              type="button"
              onClick={handleAddSubtask}
              className="h-10 px-3.5 rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] bg-[#FAF9F5] dark:bg-[#1F2128] text-[#18191E] dark:text-zinc-200 hover:bg-[#ECEAE2] transition-colors cursor-pointer flex items-center justify-center"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {subtasks.length > 0 && (
            <div className="space-y-1.5 max-h-[120px] overflow-y-auto pr-1">
              {subtasks.map((st, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between px-3 py-2 rounded-[8px] bg-[#F4F3ED] dark:bg-[#1A1C22] border border-[#E5E3DC] dark:border-[#282A33]"
                >
                  <span className="text-[#18191E] dark:text-zinc-200 truncate">{st}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveSubtask(idx)}
                    className="text-[#8A8C94] hover:text-red-600 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </form>
    </MasterModal>
  );
};
