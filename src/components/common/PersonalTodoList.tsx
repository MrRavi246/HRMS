import React, { useState, useMemo } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  PersonalTodoItem,
  PersonalTodoCategory,
  PersonalTodoPriority,
} from '../../types/hrms';
import {
  HR_TODO_SUGGESTIONS,
  EMPLOYEE_TODO_SUGGESTIONS,
} from '../../data/initialPersonalTodos';
import {
  CheckSquare,
  Plus,
  Trash2,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Zap,
  Check,
  X,
  Clock,
  Tag,
  ChevronDown,
  Edit2,
  Filter,
} from 'lucide-react';
import { Card } from './Card';
import { Badge } from './Badge';

interface PersonalTodoListProps {
  title?: string;
  subtitle?: string;
  compact?: boolean;
  className?: string;
}

export const PersonalTodoList: React.FC<PersonalTodoListProps> = ({
  title,
  subtitle,
  compact = false,
  className = '',
}) => {
  const {
    personalTodos,
    addPersonalTodo,
    togglePersonalTodo,
    updatePersonalTodo,
    deletePersonalTodo,
    clearCompletedPersonalTodos,
    activeRole,
    currentUser,
  } = useHRMS();

  const isHr = activeRole === 'hr_manager' || activeRole === 'super_admin';

  // Form states for quick add
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<PersonalTodoCategory>(isHr ? 'hr' : 'work');
  const [newPriority, setNewPriority] = useState<PersonalTodoPriority>('medium');
  const [newDueDate, setNewDueDate] = useState<string>('');
  const [showOptions, setShowOptions] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Active filter tab
  const [filterTab, setFilterTab] = useState<'all' | 'pending' | 'completed' | 'high_priority'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // Editing state
  const [editingTodoId, setEditingTodoId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPriority, setEditPriority] = useState<PersonalTodoPriority>('medium');
  const [editCategory, setEditCategory] = useState<PersonalTodoCategory>('work');
  const [editDueDate, setEditDueDate] = useState('');

  // Calculate statistics
  const totalCount = personalTodos.length;
  const completedCount = personalTodos.filter((t) => t.completed).length;
  const pendingCount = totalCount - completedCount;
  const completionPercentage = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Filtered todos
  const displayedTodos = useMemo(() => {
    return personalTodos.filter((item) => {
      // Category filter
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }

      // Tab filter
      if (filterTab === 'pending') {
        return !item.completed;
      }
      if (filterTab === 'completed') {
        return item.completed;
      }
      if (filterTab === 'high_priority') {
        return item.priority === 'urgent' || item.priority === 'high';
      }
      return true;
    });
  }, [personalTodos, filterTab, selectedCategory]);

  // Suggestions depending on role
  const suggestions = isHr ? HR_TODO_SUGGESTIONS : EMPLOYEE_TODO_SUGGESTIONS;

  const handleQuickAdd = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed || isSubmitting) return;

    try {
      setIsSubmitting(true);
      await addPersonalTodo({
        title: trimmed,
        category: newCategory,
        priority: newPriority,
        dueDate: newDueDate || undefined,
      });
      setNewTitle('');
      setNewDueDate('');
      setShowOptions(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApplySuggestion = async (s: { title: string; category: string; priority: string }) => {
    await addPersonalTodo({
      title: s.title,
      category: s.category as PersonalTodoCategory,
      priority: s.priority as PersonalTodoPriority,
      dueDate: new Date().toISOString().split('T')[0],
    });
  };

  const startEditing = (todo: PersonalTodoItem) => {
    setEditingTodoId(todo.id);
    setEditTitle(todo.title);
    setEditPriority(todo.priority);
    setEditCategory(todo.category);
    setEditDueDate(todo.dueDate || '');
  };

  const saveEdit = async (id: string) => {
    if (!editTitle.trim()) return;
    await updatePersonalTodo(id, {
      title: editTitle.trim(),
      priority: editPriority,
      category: editCategory,
      dueDate: editDueDate || null,
    });
    setEditingTodoId(null);
  };

  const isDueToday = (dateStr?: string | null) => {
    if (!dateStr) return false;
    const today = new Date().toISOString().split('T')[0];
    return dateStr === today;
  };

  const isOverdue = (dateStr?: string | null) => {
    if (!dateStr) return false;
    const today = new Date().toISOString().split('T')[0];
    return dateStr < today;
  };

  const getPriorityBadge = (priority: PersonalTodoPriority) => {
    switch (priority) {
      case 'urgent':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
            Urgent
          </span>
        );
      case 'high':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            High
          </span>
        );
      case 'medium':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
            Med
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wider bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/10">
            Low
          </span>
        );
    }
  };

  const getCategoryBadge = (category: PersonalTodoCategory) => {
    switch (category) {
      case 'hr':
        return (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
            HR Ops
          </span>
        );
      case 'work':
        return (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
            Work
          </span>
        );
      case 'meeting':
        return (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
            Meeting
          </span>
        );
      case 'urgent':
        return (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
            Urgent
          </span>
        );
      case 'review':
        return (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            Review
          </span>
        );
      case 'follow_up':
        return (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            Follow-up
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20">
            Personal
          </span>
        );
    }
  };

  const defaultTitle = isHr ? 'HR Personal Action Items' : 'My Personal To-Do List';
  const defaultSubtitle = isHr
    ? 'Private daily checklist for staff reviews, payroll follow-ups & people operations'
    : 'Your private daily checklist for shift tasks, DAR items & personal reminders';

  return (
    <Card className={`${className} ${compact ? 'p-3' : 'p-5 sm:p-6'}`}>
      {/* 1. Header & Summary Stats */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#111214] to-slate-800 dark:from-[var(--accent)] dark:to-lime-400 flex items-center justify-center text-white dark:text-[#111214] shadow-md shadow-slate-900/10 shrink-0">
            <CheckSquare className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-black text-primaryText tracking-tight">
                {title || defaultTitle}
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#A3E635]/20 text-[#111214] dark:text-[#A3E635] border border-[#A3E635]/30">
                {pendingCount} Pending
              </span>
            </div>
            <p className="text-xs text-secondaryText mt-0.5 leading-snug">
              {subtitle || defaultSubtitle}
            </p>
          </div>
        </div>

        {/* Progress Pill */}
        <div className="flex items-center gap-3 self-end sm:self-auto shrink-0">
          <div className="flex items-center gap-2 bg-slate-100/80 dark:bg-white/5 px-3 py-1.5 rounded-full border border-slate-200/80 dark:border-white/10">
            <div className="w-14 h-2 bg-slate-200 dark:bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-[#A3E635] transition-all duration-500"
                style={{ width: `${completionPercentage}%` }}
              />
            </div>
            <span className="text-[11px] font-black text-primaryText font-mono">
              {completionPercentage}%
            </span>
          </div>
        </div>
      </div>

      {/* 2. Quick Add Bar */}
      <form onSubmit={handleQuickAdd} className="mt-4 space-y-2.5">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={isHr ? "Add HR action item... e.g. 'Call Priya for offer letter review'" : "Add personal to-do... e.g. 'Submit DAR before 7 PM'"}
              className="w-full bg-slate-50 dark:bg-white/5 border border-slate-200/90 dark:border-white/10 rounded-2xl px-4 py-2.5 text-xs text-primaryText placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#111214] dark:focus:ring-[var(--accent)] transition-all font-medium"
            />
            {newTitle.trim() && (
              <button
                type="button"
                onClick={() => setShowOptions(!showOptions)}
                className={`absolute right-3 top-1/2 -translate-y-1/2 px-2 py-1 rounded-lg text-[10px] font-extrabold flex items-center gap-1 transition-colors ${
                  showOptions ? 'bg-slate-200 dark:bg-white/20 text-primaryText' : 'text-slate-400 hover:text-primaryText'
                }`}
              >
                <span>Options</span>
                <ChevronDown className={`w-3 h-3 transition-transform ${showOptions ? 'rotate-180' : ''}`} />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={!newTitle.trim() || isSubmitting}
            className="px-4 py-2.5 rounded-2xl bg-[#111214] hover:bg-slate-800 dark:bg-[var(--accent)] dark:hover:bg-lime-400 text-white dark:text-[#111214] font-black text-xs flex items-center gap-1.5 transition-all shadow-sm disabled:opacity-40 disabled:cursor-not-allowed shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>Add</span>
          </button>
        </div>

        {/* Expandable Options (Priority, Category, Due Date) */}
        {showOptions && (
          <div className="flex flex-wrap items-center gap-3 p-3 bg-slate-100/60 dark:bg-white/5 rounded-2xl border border-slate-200/70 dark:border-white/10 text-xs animate-in fade-in duration-150">
            {/* Priority Selector */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-secondaryText">Priority:</span>
              <div className="flex items-center gap-1">
                {(['low', 'medium', 'high', 'urgent'] as PersonalTodoPriority[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setNewPriority(p)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase transition-all ${
                      newPriority === p
                        ? 'bg-[#111214] text-white dark:bg-white dark:text-black shadow-xs'
                        : 'bg-white/80 dark:bg-white/10 text-secondaryText hover:text-primaryText'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {/* Category Selector */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-secondaryText">Tag:</span>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as PersonalTodoCategory)}
                className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 rounded-lg px-2 py-1 text-[11px] font-bold text-primaryText focus:outline-none cursor-pointer"
              >
                <option value="work">Work</option>
                <option value="hr">HR Ops</option>
                <option value="personal">Personal</option>
                <option value="meeting">Meeting</option>
                <option value="urgent">Urgent</option>
                <option value="review">Review</option>
                <option value="follow_up">Follow-up</option>
              </select>
            </div>

            {/* Due Date */}
            <div className="flex items-center gap-1.5 ml-auto">
              <Calendar className="w-3.5 h-3.5 text-secondaryText" />
              <input
                type="date"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                className="bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 rounded-lg px-2 py-1 text-[11px] font-bold text-primaryText focus:outline-none"
              />
            </div>
          </div>
        )}
      </form>

      {/* 3. Quick Suggestion Action Chips */}
      <div className="mt-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
        <span className="text-[10px] font-black uppercase tracking-wider text-secondaryText shrink-0 flex items-center gap-1 mr-1">
          <Sparkles className="w-3 h-3 text-[#A3E635]" />
          Suggestions:
        </span>
        {suggestions.slice(0, 4).map((s, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleApplySuggestion(s)}
            className="shrink-0 px-2.5 py-1 rounded-full bg-slate-100 hover:bg-[#A3E635]/15 dark:bg-white/5 dark:hover:bg-[#A3E635]/20 border border-slate-200/80 dark:border-white/10 text-[10px] font-bold text-secondaryText hover:text-primaryText transition-colors flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span className="truncate max-w-[200px]">{s.title}</span>
          </button>
        ))}
      </div>

      {/* 4. Filter Tabs */}
      <div className="mt-4 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar border-b border-slate-100 dark:border-white/10 pb-2.5">
        <div className="flex items-center gap-1">
          {[
            { id: 'all', label: `All (${totalCount})` },
            { id: 'pending', label: `Pending (${pendingCount})` },
            { id: 'high_priority', label: `Urgent & High` },
            { id: 'completed', label: `Done (${completedCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilterTab(tab.id as any)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                filterTab === tab.id
                  ? 'bg-[#111214] text-white dark:bg-white dark:text-black shadow-xs'
                  : 'text-secondaryText hover:text-primaryText hover:bg-slate-100 dark:hover:bg-white/5'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {completedCount > 0 && (
            <button
              type="button"
              onClick={clearCompletedPersonalTodos}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-100 dark:hover:bg-rose-900/50 flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
              title="Clear all completed personal to-dos"
            >
              <Trash2 className="w-3 h-3 text-rose-500" />
              <span>Clear Done ({completedCount})</span>
            </button>
          )}

          {/* Category Pill Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="text-[11px] font-bold bg-slate-100 dark:bg-white/5 text-secondaryText hover:text-primaryText px-2 py-1 rounded-lg border border-slate-200 dark:border-white/10 outline-none cursor-pointer"
          >
            <option value="all">All Tags</option>
            <option value="work">Work</option>
            <option value="hr">HR Ops</option>
            <option value="personal">Personal</option>
            <option value="meeting">Meeting</option>
            <option value="urgent">Urgent</option>
            <option value="review">Review</option>
            <option value="follow_up">Follow-up</option>
          </select>
        </div>
      </div>

      {/* 5. To-Do Items List */}
      <div className="mt-3 space-y-2">
        {displayedTodos.length > 0 ? (
          displayedTodos.map((todo) => {
            const isEditing = editingTodoId === todo.id;
            const dueToday = isDueToday(todo.dueDate);
            const overdue = !todo.completed && isOverdue(todo.dueDate);

            return (
              <div
                key={todo.id}
                className={`group relative p-3 sm:p-3.5 rounded-2xl transition-all border ${
                  todo.completed
                    ? 'bg-slate-50/60 dark:bg-white/[0.02] border-slate-100 dark:border-white/5 opacity-75'
                    : overdue
                    ? 'bg-rose-50/40 dark:bg-rose-500/[0.03] border-rose-200/80 dark:border-rose-500/20'
                    : 'bg-white dark:bg-white/[0.04] border-slate-200/70 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20 shadow-2xs'
                }`}
              >
                {isEditing ? (
                  /* Inline Edit Mode */
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-white/10 border border-slate-300 dark:border-white/20 rounded-xl px-3 py-2 text-xs font-bold text-primaryText focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <select
                          value={editPriority}
                          onChange={(e) => setEditPriority(e.target.value as PersonalTodoPriority)}
                          className="text-xs font-bold bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 rounded-lg px-2 py-1"
                        >
                          <option value="low">Low Priority</option>
                          <option value="medium">Medium Priority</option>
                          <option value="high">High Priority</option>
                          <option value="urgent">Urgent</option>
                        </select>
                        <select
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value as PersonalTodoCategory)}
                          className="text-xs font-bold bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 rounded-lg px-2 py-1"
                        >
                          <option value="work">Work</option>
                          <option value="hr">HR Ops</option>
                          <option value="personal">Personal</option>
                          <option value="meeting">Meeting</option>
                          <option value="urgent">Urgent</option>
                          <option value="review">Review</option>
                          <option value="follow_up">Follow-up</option>
                        </select>
                        <input
                          type="date"
                          value={editDueDate}
                          onChange={(e) => setEditDueDate(e.target.value)}
                          className="text-xs font-bold bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 rounded-lg px-2 py-1"
                        />
                      </div>
                      <div className="flex items-center gap-1.5 ml-auto">
                        <button
                          type="button"
                          onClick={() => setEditingTodoId(null)}
                          className="px-3 py-1 rounded-lg text-xs font-bold text-secondaryText hover:bg-slate-100 dark:hover:bg-white/10"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => saveEdit(todo.id)}
                          className="px-3 py-1 rounded-lg text-xs font-bold bg-[#111214] text-white dark:bg-[var(--accent)] dark:text-black"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Standard View Mode */
                  <div className="flex items-start justify-between gap-3">
                    {/* Checkbox & Details */}
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => togglePersonalTodo(todo.id)}
                        className={`w-5 h-5 rounded-lg border flex items-center justify-center transition-all mt-0.5 shrink-0 cursor-pointer ${
                          todo.completed
                            ? 'bg-emerald-500 border-emerald-500 text-white shadow-xs'
                            : 'border-slate-300 dark:border-white/20 hover:border-[#111214] dark:hover:border-white/50 bg-white dark:bg-white/5'
                        }`}
                        title={todo.completed ? 'Mark as incomplete' : 'Mark as completed'}
                      >
                        {todo.completed && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          {getPriorityBadge(todo.priority)}
                          {getCategoryBadge(todo.category)}

                          {dueToday && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 flex items-center gap-1">
                              <Clock className="w-2.5 h-2.5" />
                              Due Today
                            </span>
                          )}

                          {overdue && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30 flex items-center gap-1">
                              <AlertCircle className="w-2.5 h-2.5" />
                              Overdue
                            </span>
                          )}

                          {todo.dueDate && !dueToday && !overdue && (
                            <span className="text-[10px] font-mono text-secondaryText flex items-center gap-1 bg-slate-100 dark:bg-white/5 px-1.5 py-0.5 rounded">
                              <Calendar className="w-2.5 h-2.5" />
                              {todo.dueDate}
                            </span>
                          )}
                        </div>

                        <p
                          className={`text-xs font-bold leading-snug transition-all ${
                            todo.completed
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-primaryText'
                          }`}
                        >
                          {todo.title}
                        </p>

                        {todo.description && (
                          <p className="text-[11px] text-secondaryText mt-0.5 leading-relaxed line-clamp-2">
                            {todo.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Action buttons on hover or persistent if completed */}
                    <div className={`flex items-center gap-1 ${todo.completed ? 'opacity-100' : 'opacity-80 sm:opacity-0 group-hover:opacity-100'} transition-opacity shrink-0`}>
                      {!todo.completed && (
                        <button
                          type="button"
                          onClick={() => startEditing(todo)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-primaryText hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                          title="Edit to-do"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deletePersonalTodo(todo.id)}
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                          todo.completed
                            ? 'text-rose-500 hover:text-rose-600 bg-rose-50/60 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50'
                            : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10'
                        }`}
                        title="Delete to-do"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        ) : (
          /* Empty State */
          <div className="text-center py-8 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.02]">
            <div className="w-10 h-10 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center mb-2">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <p className="text-xs font-extrabold text-primaryText">
              {filterTab === 'completed'
                ? 'No completed to-dos yet'
                : 'All caught up! 🎉'}
            </p>
            <p className="text-[11px] text-secondaryText mt-0.5 max-w-xs mx-auto">
              {filterTab === 'completed'
                ? 'Check off tasks above to see your accomplishments here.'
                : 'No pending action items right now. Add a new task or click a suggestion above to get started!'}
            </p>
          </div>
        )}
      </div>
    </Card>
  );
};
