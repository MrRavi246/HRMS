import React, { useState, useEffect, useMemo } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { TaskPriority, TaskType } from '../../types/hrms';
import {
  CheckSquare,
  UserCheck,
  Building2,
  Calendar,
  AlertCircle,
  Plus,
  Trash2,
  Upload,
  Paperclip,
  ShieldAlert,
} from 'lucide-react';

export const CreateTaskModal: React.FC = () => {
  const {
    modalState,
    setModalState,
    addTask,
    editTaskItem,
    currentUser,
    activeRole,
    employees,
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

  // Filter assignees per strict rules:
  // superAdmin -> hr, departmentManager, employee
  // hr -> departmentManager, employee (CANNOT assign to superAdmin)
  // departmentManager -> employee (own department only) (CANNOT assign to superAdmin, hr)
  // employee -> CANNOT assign tasks to anyone
  const allowedAssignees = useMemo(() => {
    if (currentRoleNorm === 'employee') return [];

    return (employees || []).filter((emp) => {
      const empRoleNorm = normalizeRoleName(emp.role);
      const empDept = (emp.department || '').trim().toLowerCase();

      if (currentRoleNorm === 'super_admin') {
        // Can assign to hr, departmentManager, employee
        return empRoleNorm !== 'super_admin';
      }

      if (currentRoleNorm === 'hr_manager') {
        // Can assign to departmentManager, employee (cannot assign to superAdmin)
        return empRoleNorm !== 'super_admin';
      }

      if (currentRoleNorm === 'department_manager') {
        // Can assign to employee in own department only
        return empRoleNorm === 'employee' && (!userDept || empDept === userDept);
      }

      return false;
    });
  }, [employees, currentRoleNorm, userDept]);

  // Pre-fill when editing or opening
  useEffect(() => {
    if (isEditing && editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description || '');
      setPriority(editingTask.priority || 'medium');
      setDeadline(
        editingTask.deadline
          ? editingTask.deadline.split('T')[0]
          : editingTask.dueDate || new Date().toISOString().split('T')[0]
      );
      setAssigneeId(editingTask.assignedToId || editingTask.assignedTo);
      setAttachments(editingTask.attachments || []);
      setSubtasks((editingTask.subtasks || []).map((s) => s.title));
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
    }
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('Task title is required');
      return;
    }

    if (!assigneeId) {
      showToast('Please select a valid assignee');
      return;
    }

    const selectedEmployee = employees.find((e) => e.id === assigneeId);
    const assignedName = selectedEmployee ? selectedEmployee.name : 'Assignee';
    const dept = selectedEmployee?.department || currentUser.department || 'Operations';

    if (isEditing && editingTask) {
      await editTaskItem(editingTask.id, {
        title: title.trim(),
        description: description.trim(),
        priority,
        deadline,
        dueDate: deadline,
        assignedTo: assignedName,
        assignedToId: assigneeId,
        department: dept,
        attachments,
      });
      setModalState((prev) => ({ ...prev, editTask: null }));
    } else {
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
      <Modal
        isOpen={isOpen}
        onClose={() => setModalState((prev) => ({ ...prev, createTask: false, editTask: null }))}
        title="Permission Denied"
        subtitle="Task assignment authority restriction"
      >
        <div className="p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-rose-500/10 text-rose-500 mx-auto flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
            Employees cannot create or assign tasks
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            In CMK HRMS, tasks may only be initiated and delegated by leadership (Super Admin, HR, or Department Managers).
          </p>
          <Button
            variant="secondary"
            onClick={() => setModalState((prev) => ({ ...prev, createTask: false, editTask: null }))}
            className="w-full"
          >
            Close
          </Button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => setModalState((prev) => ({ ...prev, createTask: false, editTask: null }))}
      title={isEditing ? 'Edit Task Deliverable' : 'Create & Assign Task'}
      subtitle={
        isEditing
          ? 'Update task details, deadline, priority, or reassign'
          : `Assign responsibility to team members per role hierarchy rules (${activeRole.replace('_', ' ')})`
      }
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Title */}
        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            Task Title <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Audit Q3 Plant Attendance & Generate Discrepancy Dossier"
            className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs"
          />
        </div>

        {/* Description */}
        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            Description
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Specify deliverables, verification criteria, and guidelines..."
            className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs"
          />
        </div>

        {/* Assignee & Priority Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Assigned To Dropdown (strictly filtered by role rules) */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Assign To <span className="text-rose-500">*</span>
            </label>
            {allowedAssignees.length > 0 ? (
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#1C1C1E] text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs"
              >
                {allowedAssignees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} • {emp.department} ({emp.role ? emp.role.replace('_', ' ') : 'Employee'})
                  </option>
                ))}
              </select>
            ) : (
              <div className="p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-xs">
                No eligible candidates available under your department scope.
              </div>
            )}
            <p className="mt-1 text-[10px] text-slate-400">
              Filtered per role assignment hierarchy ({activeRole.replace('_', ' ')})
            </p>
          </div>

          {/* Priority */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Priority
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(['low', 'medium', 'high'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={`py-2 px-2 rounded-xl font-bold uppercase text-[10px] border transition-all ${
                    priority === p
                      ? p === 'high'
                        ? 'bg-rose-500 text-white border-rose-500 shadow-xs'
                        : p === 'medium'
                        ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                        : 'bg-emerald-500 text-white border-emerald-500 shadow-xs'
                      : 'bg-slate-50 dark:bg-white/5 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:bg-slate-100'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Deadline & Attachments */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Target Deadline
            </label>
            <div className="relative">
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#1C1C1E] text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              File Attachments
            </label>
            <label className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-2xl border border-dashed border-slate-300 dark:border-white/20 bg-slate-50 dark:bg-white/5 hover:bg-slate-100 cursor-pointer text-slate-600 dark:text-slate-300 transition-colors">
              <Upload className="w-3.5 h-3.5 text-brand-500" />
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
        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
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
              placeholder="Add check item (e.g. Verify payroll bank slips)"
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleAddSubtask}
              className="py-1 px-3"
            >
              <Plus className="w-3.5 h-3.5" />
            </Button>
          </div>

          {subtasks.length > 0 && (
            <div className="space-y-1.5 max-h-[120px] overflow-y-auto pr-1">
              {subtasks.map((st, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10"
                >
                  <span className="text-slate-700 dark:text-slate-200 truncate">{st}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveSubtask(idx)}
                    className="text-slate-400 hover:text-rose-500 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-white/10">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setModalState((prev) => ({ ...prev, createTask: false, editTask: null }))}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={allowedAssignees.length === 0}
          >
            {isEditing ? 'Save Changes' : 'Create & Assign Task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
