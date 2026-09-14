import React, { useState } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { TaskType } from '../../types/hrms';
import {
  CheckSquare,
  Sparkles,
  UserCheck,
  ShieldAlert,
  ArrowRight,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';

export const CreateTaskModal: React.FC = () => {
  const { modalState, setModalState, addTask, currentUser, activeRole } = useHRMS();
  const [taskType, setTaskType] = useState<TaskType>('review_request');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<'urgent' | 'high' | 'medium' | 'low'>('high');
  const [dueDate, setDueDate] = useState('08 Sep 2026');
  const [assignee, setAssignee] = useState('Deshani Nikunj Ashokbhai');
  const [subtasks, setSubtasks] = useState<string[]>([
    'Review architecture & Figma specification',
    'Verify acceptance criteria & security test results',
  ]);
  const [newSubtaskInput, setNewSubtaskInput] = useState('');

  const teamAndLeadership = [
    { name: 'Ghanshyambhai Chovatiya', role: 'Director (Super Admin)', group: 'Leadership & Above Authorities' },
    { name: 'Riddhi Yogesh Puranik', role: 'HR Executive / HR Manager', group: 'Leadership & Above Authorities' },
    { name: 'Deshani Nikunj Ashokbhai', role: 'Purchase Manager', group: 'Leadership & Above Authorities' },
    { name: 'Malaviya Nitinkumar Vishnubhai', role: 'Operation Head (PRODUCTION)', group: 'Department Heads' },
    { name: 'Raviraj Mandaliya', role: 'Account Manager', group: 'Department Heads' },
    { name: 'Jayeshkumar Premajibhai Chaudhari', role: 'QC/QA Manager', group: 'Department Heads' },
    { name: 'Rathod Aavesh Sazidbhai', role: 'Dispatch Manager', group: 'Department Heads' },
    { name: 'Ronak Rajeshbhai Chavda', role: 'Account Sr Executive', group: 'Staff & Operations' },
    { name: 'Niraj Yadav', role: 'Dispatch Office Executive', group: 'Staff & Operations' },
  ];

  const handleAddSubtask = () => {
    if (newSubtaskInput.trim()) {
      setSubtasks([...subtasks, newSubtaskInput.trim()]);
      setNewSubtaskInput('');
    }
  };

  const handleRemoveSubtask = (idx: number) => {
    setSubtasks(subtasks.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    addTask({
      title,
      description,
      priority,
      dueDate,
      assignedTo: assignee,
      taskType,
      reviewer: taskType === 'review_request' || taskType === 'approval_request' ? assignee : undefined,
      subtasks: subtasks.map((st, i) => ({
        id: `st-${Date.now()}-${i}`,
        title: st,
        done: false,
      })),
    });

    setTitle('');
    setDescription('');
    setModalState((prev) => ({ ...prev, createTask: false }));
  };

  return (
    <Modal
      isOpen={modalState.createTask}
      onClose={() => setModalState((prev) => ({ ...prev, createTask: false }))}
      title="Create Deliverable or Request Authority Review"
      subtitle="Assign tasks to team members or escalate deliverables for leadership sign-off"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Task Mode Selector */}
        <div>
          <label className="block font-bold text-primaryText mb-1.5">Action Purpose</label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setTaskType('review_request');
                if (!title) setTitle('Request Review from Director on ');
              }}
              className={`p-3 rounded-2xl border text-left transition-all flex flex-col justify-between ${
                taskType === 'review_request'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-xs">
                <UserCheck className={`w-3.5 h-3.5 ${taskType === 'review_request' ? 'text-[#A3E635]' : 'text-slate-500'}`} />
                <span>Director Review</span>
              </div>
              <span className={`text-[10px] mt-1 ${taskType === 'review_request' ? 'text-slate-300' : 'text-slate-400'}`}>
                Request feedback from manager/director
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTaskType('approval_request');
                if (!title) setTitle('Request Executive Sign-off for ');
              }}
              className={`p-3 rounded-2xl border text-left transition-all flex flex-col justify-between ${
                taskType === 'approval_request'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-xs">
                <ShieldAlert className={`w-3.5 h-3.5 ${taskType === 'approval_request' ? 'text-[#A3E635]' : 'text-slate-500'}`} />
                <span>Formal Sign-off</span>
              </div>
              <span className={`text-[10px] mt-1 ${taskType === 'approval_request' ? 'text-slate-300' : 'text-slate-400'}`}>
                Escalate for executive approval
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTaskType('task')}
              className={`p-3 rounded-2xl border text-left transition-all flex flex-col justify-between ${
                taskType === 'task'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-xs">
                <Users className={`w-3.5 h-3.5 ${taskType === 'task' ? 'text-[#A3E635]' : 'text-slate-500'}`} />
                <span>Assign to Team</span>
              </div>
              <span className={`text-[10px] mt-1 ${taskType === 'task' ? 'text-slate-300' : 'text-slate-400'}`}>
                Delegate task to colleague/peer
              </span>
            </button>
          </div>
        </div>

        {/* Task Title */}
        <div>
          <label className="block font-bold text-primaryText mb-1">
            {taskType === 'review_request'
              ? 'Review Subject / Deliverable Title'
              : taskType === 'approval_request'
              ? 'Approval Request Title'
              : 'Task Title'}
          </label>
          <input
            type="text"
            placeholder={
              taskType === 'review_request'
                ? 'e.g. Need Review from Director on Q3 Mobile Redesign Wireframes'
                : 'e.g. Backend API Schema migration and indexing validation'
            }
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="w-full bg-slate-50 border border-slate-200 p-3 rounded-2xl text-primaryText outline-none focus:bg-white focus:border-[#111214] font-medium"
          />
        </div>

        {/* Assignee / Target Authority Selection */}
        <div>
          <label className="block font-bold text-primaryText mb-1">
            {taskType === 'review_request'
              ? 'Select Reviewer / Above Authority (Director, Lead, Manager)'
              : taskType === 'approval_request'
              ? 'Select Approving Authority'
              : 'Assign to Colleague / Team Member'}
          </label>
          <select
            value={assignee}
            onChange={(e) => setAssignee(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 p-3 rounded-2xl text-primaryText outline-none focus:bg-white focus:border-[#111214] font-bold"
          >
            <optgroup label="Leadership & Above Authorities">
              {teamAndLeadership
                .filter((p) => p.group === 'Leadership & Above Authorities')
                .map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name} ({p.role})
                  </option>
                ))}
            </optgroup>
            <optgroup label="Team Members & Peers">
              {teamAndLeadership
                .filter((p) => p.group !== 'Leadership & Above Authorities')
                .map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name} ({p.role})
                  </option>
                ))}
            </optgroup>
          </select>
        </div>

        {/* Description / Review Notes */}
        <div>
          <label className="block font-bold text-primaryText mb-1">
            {taskType === 'review_request'
              ? 'Deliverable Context & What needs review'
              : 'Detailed Description & Acceptance Criteria'}
          </label>
          <textarea
            rows={3}
            placeholder={
              taskType === 'review_request'
                ? 'Please review the updated Figma wireframes and UX flows. Need sign-off before sprint execution starts on Monday...'
                : 'Provide specifications, requirements, and reference links...'
            }
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 p-3 rounded-2xl text-primaryText outline-none focus:bg-white focus:border-[#111214]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block font-bold text-primaryText mb-1">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as any)}
              className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-2xl text-primaryText outline-none focus:bg-white font-medium"
            >
              <option value="urgent">Urgent / Blocker</option>
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>
          </div>

          <div>
            <label className="block font-bold text-primaryText mb-1">Due / Target Date</label>
            <input
              type="text"
              placeholder="e.g. 08 Sep 2026"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-2xl text-primaryText outline-none focus:bg-white font-medium"
            />
          </div>
        </div>

        {/* Subtask / Review Criteria Checklist */}
        <div>
          <label className="block font-bold text-primaryText mb-1">
            Checklist / Verification Steps ({subtasks.length})
          </label>
          <div className="space-y-1.5 mb-2">
            {subtasks.map((st, idx) => (
              <div key={idx} className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <span>{st}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveSubtask(idx)}
                  className="text-slate-400 hover:text-rose-600 p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Add verification checklist item..."
              value={newSubtaskInput}
              onChange={(e) => setNewSubtaskInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSubtask();
                }
              }}
              className="flex-1 bg-slate-50 border border-slate-200 p-2 rounded-xl text-xs outline-none focus:bg-white"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddSubtask}
              className="text-xs"
            >
              Add Item
            </Button>
          </div>
        </div>

        <div className="pt-3 flex items-center justify-between border-t border-slate-100">
          <p className="text-[11px] text-slate-400">
            Request will notify <strong className="text-slate-700">{assignee}</strong> immediately.
          </p>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setModalState((prev) => ({ ...prev, createTask: false }))}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              {taskType === 'review_request'
                ? 'Send Review Request'
                : taskType === 'approval_request'
                ? 'Submit for Approval'
                : 'Assign Task'}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
