import React, { useState, useMemo } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { ShiftItem } from '../../types/hrms';
import { shiftService } from '../../services/api';
import { getDiffPayload } from '../../utils/partialUpdate';
import {
  Clock,
  Plus,
  Edit2,
  Trash2,
  Users,
  Search,
  CheckCircle2,
  Timer,
  AlertCircle,
  CalendarCheck,
  ChevronRight,
  X,
  Filter,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
  Info,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Avatar } from '../common/Avatar';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';
import { MASTER_EMPLOYEES } from '../../data/masterEmployees';

// Helper to compute hours difference for user display preview
function calculateDurationPreview(inTime: string, outTime: string): number {
  try {
    const parseTimeToMinutes = (t: string) => {
      const match = t.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
      if (!match) return null;
      let hours = parseInt(match[1], 10);
      const minutes = parseInt(match[2], 10);
      const period = match[3].toUpperCase();
      if (period === 'PM' && hours !== 12) hours += 12;
      if (period === 'AM' && hours === 12) hours = 0;
      return hours * 60 + minutes;
    };

    const inMin = parseTimeToMinutes(inTime);
    const outMin = parseTimeToMinutes(outTime);
    if (inMin === null || outMin === null) return 8.0;

    let diffMin = outMin - inMin;
    if (diffMin <= 0) diffMin += 24 * 60;
    return parseFloat((diffMin / 60).toFixed(1));
  } catch {
    return 8.0;
  }
}

export const ShiftManagementView: React.FC = () => {
  const {
    shifts,
    addShift,
    updateShift,
    deleteShift,
    updateEmployeeShift,
    employees: contextEmployees,
    showToast,
    viewEmployeeDetail,
    setActiveTab,
  } = useHRMS();

  const allEmployees = contextEmployees.length > 0 ? contextEmployees : MASTER_EMPLOYEES;

  // Search & Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Modal states
  const [isAddEditModalOpen, setIsAddEditModalOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<ShiftItem | null>(null);
  const [originalSnapshot, setOriginalSnapshot] = useState<any>(null);
  const [isLoadingRecord, setIsLoadingRecord] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [selectedShiftForAssign, setSelectedShiftForAssign] = useState<ShiftItem | null>(null);
  const [deleteConfirmShift, setDeleteConfirmShift] = useState<ShiftItem | null>(null);

  // Form state for Add/Edit
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    inTime: '08:30 AM',
    outTime: '07:00 PM',
    cutoffTime: '07:30 AM',
    status: 'active' as 'active' | 'inactive',
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Employee assign search
  const [assignSearchQuery, setAssignSearchQuery] = useState('');
  const [selectedEmpIds, setSelectedEmpIds] = useState<string[]>([]);
  const [isSavingAssign, setIsSavingAssign] = useState(false);

  // Calculate live assigned counts per shift
  const assignedCountsByCode = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const emp of allEmployees) {
      const empShift = emp.shift || '';
      for (const s of shifts) {
        if (
          (emp as any).shiftId === s.id ||
          empShift.includes(`Shift ${s.code}`) ||
          empShift.startsWith(`${s.code} `) ||
          empShift === s.code ||
          empShift.includes(s.name)
        ) {
          counts[s.id] = (counts[s.id] || 0) + 1;
        }
      }
    }
    return counts;
  }, [allEmployees, shifts]);

  // Filtered shifts
  const filteredShifts = useMemo(() => {
    return shifts.filter((s) => {
      const matchesSearch =
        s.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.inTime.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.outTime.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [shifts, searchTerm, statusFilter]);

  // Total metrics
  const activeCount = shifts.filter((s) => s.status === 'active').length;
  const totalAssignedStaff = Object.values(assignedCountsByCode).reduce((acc, v) => acc + v, 0);

  // Handle open Add modal
  const handleOpenAddModal = () => {
    setEditingShift(null);
    setOriginalSnapshot(null);
    setFormData({
      code: '',
      name: '',
      inTime: '08:30 AM',
      outTime: '06:00 PM',
      cutoffTime: '07:30 AM',
      status: 'active',
    });
    setFormErrors({});
    setIsAddEditModalOpen(true);
  };

  // Handle open Edit modal with fresh DB fetching and snapshotting
  const handleOpenEditModal = async (shift: ShiftItem) => {
    setEditingShift(shift);
    const initialData = {
      code: shift.code || '',
      name: shift.name || '',
      inTime: shift.inTime || '08:30 AM',
      outTime: shift.outTime || '06:00 PM',
      cutoffTime: shift.cutoffTime || '07:30 AM',
      status: shift.status || 'active',
    };
    setFormData(initialData);
    setOriginalSnapshot(initialData);
    setFormErrors({});
    setIsAddEditModalOpen(true);
    setIsLoadingRecord(true);

    try {
      const res = await shiftService.getShifts();
      if (res.success && Array.isArray(res.data)) {
        const fresh = res.data.find((s) => s.id === shift.id);
        if (fresh) {
          setEditingShift(fresh);
          const freshData = {
            code: fresh.code || '',
            name: fresh.name || '',
            inTime: fresh.inTime || '08:30 AM',
            outTime: fresh.outTime || '06:00 PM',
            cutoffTime: fresh.cutoffTime || '07:30 AM',
            status: fresh.status || 'active',
          };
          setFormData(freshData);
          setOriginalSnapshot(freshData);
        }
      }
    } catch (err) {
      console.warn('Failed to refresh shift from database:', err);
    } finally {
      setIsLoadingRecord(false);
    }
  };

  // Submit Add / Edit (Partial diff update for edit)
  const handleSubmitShift = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};

    if (!formData.code.trim()) errors.code = 'Shift code is required';
    if (!formData.inTime.trim()) errors.inTime = 'In-time is required';
    if (!formData.outTime.trim()) errors.outTime = 'Out-time is required';
    if (!formData.cutoffTime.trim()) errors.cutoffTime = 'Cutoff time is required';

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    const calculatedHours = calculateDurationPreview(formData.inTime, formData.outTime);
    const generatedName =
      formData.name.trim() ||
      `Shift ${formData.code.toUpperCase()} (${formData.inTime} - ${formData.outTime})`;

    try {
      if (editingShift) {
        const orig = originalSnapshot || {};
        const origHours = calculateDurationPreview(orig.inTime || '', orig.outTime || '');
        const origGeneratedName =
          orig.name?.trim() ||
          `Shift ${orig.code?.toUpperCase()} (${orig.inTime} - ${orig.outTime})`;

        const origNormalized = {
          code: orig.code ? String(orig.code).toUpperCase().trim() : '',
          name: origGeneratedName,
          inTime: orig.inTime ? String(orig.inTime).trim() : '',
          outTime: orig.outTime ? String(orig.outTime).trim() : '',
          cutoffTime: orig.cutoffTime ? String(orig.cutoffTime).trim() : '',
          status: orig.status || 'active',
          workingHours: origHours,
        };

        const currentNormalized = {
          code: formData.code ? String(formData.code).toUpperCase().trim() : '',
          name: generatedName,
          inTime: formData.inTime ? String(formData.inTime).trim() : '',
          outTime: formData.outTime ? String(formData.outTime).trim() : '',
          cutoffTime: formData.cutoffTime ? String(formData.cutoffTime).trim() : '',
          status: formData.status || 'active',
          workingHours: calculatedHours,
        };

        const diff = getDiffPayload(origNormalized, currentNormalized);

        if (Object.keys(diff).length === 0) {
          showToast('No modifications detected.');
          setIsAddEditModalOpen(false);
          setEditingShift(null);
          return;
        }

        await updateShift(editingShift.id, diff);
      } else {
        await addShift({
          code: formData.code.toUpperCase().trim(),
          name: generatedName,
          inTime: formData.inTime.trim(),
          outTime: formData.outTime.trim(),
          cutoffTime: formData.cutoffTime.trim(),
          workingHours: calculatedHours,
          status: formData.status,
        });
      }
      setIsAddEditModalOpen(false);
      setEditingShift(null);
      setOriginalSnapshot(null);
    } catch {
      // Toast handled in context
    }
  };

  // Delete shift
  const handleConfirmDelete = async () => {
    if (!deleteConfirmShift) return;
    try {
      await deleteShift(deleteConfirmShift.id);
      setDeleteConfirmShift(null);
    } catch {
      // Error handled in context
    }
  };

  // Open Assign Modal
  const handleOpenAssignModal = (shift: ShiftItem) => {
    setSelectedShiftForAssign(shift);
    // Preselect employees already in this shift
    const currentAssigned = allEmployees
      .filter((emp) => {
        const empShift = emp.shift || '';
        return (
          (emp as any).shiftId === shift.id ||
          empShift.includes(`Shift ${shift.code}`) ||
          empShift.startsWith(`${shift.code} `) ||
          empShift === shift.code ||
          empShift.includes(shift.name)
        );
      })
      .map((e) => e.id);

    setSelectedEmpIds(currentAssigned);
    setAssignSearchQuery('');
    setIsAssignModalOpen(true);
  };

  // Save Bulk Shift Assignment
  const handleSaveBulkAssignment = async () => {
    if (!selectedShiftForAssign) return;
    setIsSavingAssign(true);
    try {
      const shiftString = `Shift ${selectedShiftForAssign.code} (${selectedShiftForAssign.inTime} - ${selectedShiftForAssign.outTime})`;

      // Update each selected employee
      for (const empId of selectedEmpIds) {
        await updateEmployeeShift(empId, shiftString, selectedShiftForAssign.id);
      }
      showToast(`Assigned ${selectedShiftForAssign.code} timing to ${selectedEmpIds.length} staff members!`);
      setIsAssignModalOpen(false);
    } catch (err: any) {
      showToast(err.message || 'Failed to update employee shift assignments');
    } finally {
      setIsSavingAssign(false);
    }
  };

  // Shift badge color mapper
  const getShiftBadgeStyle = (code: string) => {
    switch (code.toUpperCase()) {
      case 'A':
        return 'bg-blue-500/10 text-blue-600 border-blue-200';
      case 'B':
        return 'bg-purple-500/10 text-purple-600 border-purple-200';
      case 'C':
        return 'bg-emerald-500/10 text-emerald-600 border-emerald-200';
      case 'D':
        return 'bg-amber-500/10 text-amber-600 border-amber-200';
      case 'F':
        return 'bg-rose-500/10 text-rose-600 border-rose-200';
      case 'O':
        return 'bg-indigo-500/10 text-indigo-600 border-indigo-200';
      case 'SP':
        return 'bg-teal-500/10 text-teal-600 border-teal-200';
      default:
        return 'bg-slate-500/10 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Top Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-slate-100 dark:bg-[var(--surface-2)] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-[var(--color-border)]">
              <Clock className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Shift Timings & Roster Schedules
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.location.reload()}
            className="rounded-xl text-xs font-medium dark:border-[var(--color-border)] dark:text-slate-200"
            icon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenAddModal}
            icon={<Plus className="w-3.5 h-3.5" />}
            className="rounded-xl text-xs font-medium shadow-2xs bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
          >
            Add Shift Timing
          </Button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Configured Shifts"
          value={shifts.length.toString()}
          subtitle="Total official timing definitions"
          icon={Timer}
          accentColor="purple"
        />
        <MetricCard
          title="Active Schedules"
          value={activeCount.toString()}
          subtitle="Currently active rosters"
          icon={CheckCircle2}
          accentColor="brand"
        />
        <MetricCard
          title="Rostered Employees"
          value={totalAssignedStaff.toString()}
          subtitle={`Across ${allEmployees.length} registered staff`}
          icon={Users}
          accentColor="blue"
        />
        <MetricCard
          title="Factory Standard"
          value="Shift A (10.5h)"
          subtitle="08:30 AM - 07:00 PM (Cutoff 07:30 AM)"
          icon={Clock}
          accentColor="amber"
        />
      </div>

      {/* Main Shift Table Card */}
      <Card className="overflow-hidden p-0 rounded-2xl border border-slate-200/80 dark:border-[var(--color-border)] bg-white dark:bg-[var(--surface-1)] shadow-2xs">
        {/* Table Toolbar */}
        <div className="p-4 lg:p-5 border-b border-slate-200/80 dark:border-[var(--color-border)] bg-slate-50/50 dark:bg-[var(--surface-2)] flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search shift code, name, or timing..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-white dark:bg-[var(--surface-1)] rounded-xl border border-slate-200 dark:border-[var(--color-border)] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={statusFilter}
                onChange={(e: any) => setStatusFilter(e.target.value)}
                className="text-xs bg-white dark:bg-[var(--surface-1)] border border-slate-200 dark:border-[var(--color-border)] rounded-xl px-2.5 py-1.5 focus:outline-none text-slate-700 dark:text-slate-200 font-medium"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Showing <strong>{filteredShifts.length}</strong> of {shifts.length} shift schedules
            </span>
          </div>
        </div>

        {/* Master Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[var(--color-border)] bg-slate-50/80 dark:bg-[var(--surface-2)] text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 w-12 text-center">
                  <input type="checkbox" className="rounded border-slate-300 text-slate-900 focus:ring-slate-500 cursor-pointer" />
                </th>
                <th className="py-3 px-3 w-16 text-center">Edit</th>
                <th className="py-3 px-4">Shift Code</th>
                <th className="py-3 px-4">Shift Name / Description</th>
                <th className="py-3 px-4">In Time</th>
                <th className="py-3 px-4">Out Time</th>
                <th className="py-3 px-4">Cutoff Time</th>
                <th className="py-3 px-4">Duration</th>
                <th className="py-3 px-4 text-center">Assigned Staff</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[var(--color-border)]">
              {filteredShifts.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-500 dark:text-slate-400">
                    <Clock className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                    <p className="font-semibold text-sm text-slate-900 dark:text-white">No shift schedules found</p>
                    <p className="text-xs text-slate-400 mt-0.5">Try searching with another keyword or add a new shift.</p>
                  </td>
                </tr>
              ) : (
                filteredShifts.map((shift) => {
                  const assignedCount = assignedCountsByCode[shift.id] || 0;
                  return (
                    <tr
                      key={shift.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-white/[0.04] transition-colors group"
                    >
                      {/* Checkbox */}
                      <td className="py-3.5 px-4 text-center">
                        <input
                          type="checkbox"
                          className="rounded border-slate-300 text-slate-900 focus:ring-slate-500 cursor-pointer"
                        />
                      </td>

                      {/* Edit Icon */}
                      <td className="py-3.5 px-3 text-center">
                        <button
                          onClick={() => handleOpenEditModal(shift)}
                          title="Edit Shift Timing"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      </td>

                      {/* Shift Code */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center justify-center font-bold px-2.5 py-1 rounded-lg border text-xs tracking-wider shadow-2xs ${getShiftBadgeStyle(
                            shift.code
                          )}`}
                        >
                          {shift.code}
                        </span>
                      </td>

                      {/* Shift Name / Label */}
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900 dark:text-white text-xs">
                          {shift.name}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          Official biometric schedule
                        </div>
                      </td>

                      {/* In Time */}
                      <td className="py-3.5 px-4">
                        <div className="inline-flex items-center gap-1.5 font-mono font-medium text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-400 px-2 py-0.5 rounded-md border border-emerald-200/60 dark:border-emerald-800/60 tabular-nums">
                          <Clock className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          <span>{shift.inTime}</span>
                        </div>
                      </td>

                      {/* Out Time */}
                      <td className="py-3.5 px-4">
                        <div className="inline-flex items-center gap-1.5 font-mono font-medium text-blue-700 bg-blue-50 dark:bg-blue-950/40 dark:text-blue-400 px-2 py-0.5 rounded-md border border-blue-200/60 dark:border-blue-800/60 tabular-nums">
                          <Clock className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                          <span>{shift.outTime}</span>
                        </div>
                      </td>

                      {/* Cutoff Time */}
                      <td className="py-3.5 px-4">
                        <div className="inline-flex items-center gap-1.5 font-mono font-medium text-amber-700 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-400 px-2 py-0.5 rounded-md border border-amber-200/60 dark:border-amber-800/60 tabular-nums" title="Grace & punch cutoff threshold">
                          <Timer className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                          <span>{shift.cutoffTime}</span>
                        </div>
                      </td>

                      {/* Duration */}
                      <td className="py-3.5 px-4">
                        <span className="font-semibold font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {shift.workingHours} hrs
                        </span>
                      </td>

                      {/* Assigned Employees */}
                      <td className="py-3.5 px-4 text-center">
                        <button
                          onClick={() => handleOpenAssignModal(shift)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-200 dark:hover:bg-white/20 border border-slate-200 dark:border-white/10 transition-colors cursor-pointer"
                        >
                          <Users className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                          <span>{assignedCount} Staff</span>
                          <ChevronRight className="w-3 h-3 opacity-60" />
                        </button>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        <Badge
                          variant={shift.status === 'active' ? 'success' : 'neutral'}
                          dot
                        >
                          {shift.status === 'active' ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenAssignModal(shift)}
                            title="Assign to Staff"
                            className="px-2 py-1 rounded-lg text-[10px] font-medium bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/20 transition-colors cursor-pointer"
                          >
                            Assign Staff
                          </button>
                          <button
                            onClick={() => setDeleteConfirmShift(shift)}
                            title="Delete Shift"
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer info note */}
        <div className="p-3 bg-slate-50 dark:bg-[var(--surface-2)] border-t border-slate-100 dark:border-[var(--color-border)] flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 px-4">
          <div className="flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-blue-500" />
            <span>
              Shifts configured here automatically populate the employee edit modal and biometric attendance calculations.
            </span>
          </div>
          <span className="font-medium text-slate-500 dark:text-slate-400">CMK Electricals HR Policy</span>
        </div>
      </Card>

      {/* ADD / EDIT SHIFT MODAL */}
      {isAddEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="relative w-full max-w-md bg-white dark:bg-[var(--surface-1)] rounded-2xl shadow-xl border border-slate-200/90 dark:border-[var(--color-border)] overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                  {editingShift ? `Edit Shift ${editingShift.code}` : 'Add New Shift Timing'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Set shift code, in/out punch thresholds, and daily cutoff
                </p>
              </div>
              <button
                onClick={() => setIsAddEditModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-200 dark:hover:bg-white/10 text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmitShift} className="p-5 space-y-4">
              {isLoadingRecord && (
                <div className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/40 text-amber-700 dark:text-amber-300 text-xs animate-pulse">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Fetching latest shift configuration from database...</span>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                {/* Shift Code */}
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-200 uppercase mb-1">
                    Shift Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. A, B, SP, G"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    className={`w-full px-3 py-2 text-xs rounded-xl border bg-slate-50 dark:bg-[var(--surface-2)] text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-[var(--surface-2)] focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 ${
                      formErrors.code ? 'border-rose-400' : 'border-slate-200 dark:border-[var(--color-border)]'
                    }`}
                  />
                  {formErrors.code && (
                    <span className="text-[10px] text-rose-500 mt-0.5 block">{formErrors.code}</span>
                  )}
                </div>

                {/* Status */}
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-200 uppercase mb-1">
                    Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e: any) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-[var(--surface-2)] focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 font-medium"
                  >
                    <option value="active" className="dark:bg-[#1C1C1E] dark:text-white">Active</option>
                    <option value="inactive" className="dark:bg-[#1C1C1E] dark:text-white">Inactive</option>
                  </select>
                </div>
              </div>

              {/* Shift Name */}
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-200 uppercase mb-1">
                  Shift Description / Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Shift A (08:30 AM - 07:00 PM)"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-[var(--surface-2)] focus:outline-none focus:border-slate-400 dark:focus:border-slate-500"
                />
                <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 block">
                  Leave blank to auto-generate standard format
                </span>
              </div>

              {/* In Time, Out Time, Cutoff Time */}
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[10px] font-medium text-emerald-800 dark:text-emerald-400 uppercase mb-1">
                    In Time <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="08:30 AM"
                    value={formData.inTime}
                    onChange={(e) => setFormData({ ...formData, inTime: e.target.value })}
                    className={`w-full px-2.5 py-1.5 text-xs rounded-xl border bg-slate-50 dark:bg-[var(--surface-2)] text-slate-900 dark:text-slate-100 font-mono tabular-nums focus:bg-white dark:focus:bg-[var(--surface-2)] focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 ${
                      formErrors.inTime ? 'border-rose-400' : 'border-slate-200 dark:border-[var(--color-border)]'
                    }`}
                  />
                  {formErrors.inTime && (
                    <span className="text-[9px] text-rose-500">{formErrors.inTime}</span>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-medium text-blue-800 dark:text-blue-400 uppercase mb-1">
                    Out Time <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="07:00 PM"
                    value={formData.outTime}
                    onChange={(e) => setFormData({ ...formData, outTime: e.target.value })}
                    className={`w-full px-2.5 py-1.5 text-xs rounded-xl border bg-slate-50 dark:bg-[var(--surface-2)] text-slate-900 dark:text-slate-100 font-mono tabular-nums focus:bg-white dark:focus:bg-[var(--surface-2)] focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 ${
                      formErrors.outTime ? 'border-rose-400' : 'border-slate-200 dark:border-[var(--color-border)]'
                    }`}
                  />
                  {formErrors.outTime && (
                    <span className="text-[9px] text-rose-500">{formErrors.outTime}</span>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-medium text-amber-800 dark:text-amber-400 uppercase mb-1">
                    Cutoff Time <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="07:30 AM"
                    value={formData.cutoffTime}
                    onChange={(e) => setFormData({ ...formData, cutoffTime: e.target.value })}
                    className={`w-full px-2.5 py-1.5 text-xs rounded-xl border bg-slate-50 dark:bg-[var(--surface-2)] text-slate-900 dark:text-slate-100 font-mono tabular-nums focus:bg-white dark:focus:bg-[var(--surface-2)] focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 ${
                      formErrors.cutoffTime ? 'border-rose-400' : 'border-slate-200 dark:border-[var(--color-border)]'
                    }`}
                  />
                  {formErrors.cutoffTime && (
                    <span className="text-[9px] text-rose-500">{formErrors.cutoffTime}</span>
                  )}
                </div>
              </div>

              {/* Working Hours Live Preview Card */}
              <div className="p-3 bg-slate-50 dark:bg-[var(--surface-2)] rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <Timer className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                  <span className="text-slate-700 dark:text-slate-300 font-medium">Calculated Duration:</span>
                </div>
                <strong className="text-slate-900 dark:text-white font-mono font-bold text-sm">
                  {calculateDurationPreview(formData.inTime, formData.outTime)} Hours
                </strong>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-xl text-xs font-medium dark:border-[var(--color-border)] dark:text-slate-200"
                  onClick={() => setIsAddEditModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  className="rounded-xl text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
                >
                  {editingShift ? 'Save Changes' : 'Create Shift'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ASSIGN SHIFT TO EMPLOYEES MODAL */}
      {isAssignModalOpen && selectedShiftForAssign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="relative w-full max-w-lg bg-white dark:bg-[var(--surface-1)] rounded-2xl shadow-xl border border-slate-200/90 dark:border-[var(--color-border)] overflow-hidden flex flex-col max-h-[85vh]">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] shrink-0 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-mono font-bold">
                    Shift {selectedShiftForAssign.code}
                  </span>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">Assign Staff to Shift</h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {selectedShiftForAssign.inTime} - {selectedShiftForAssign.outTime} (Cutoff: {selectedShiftForAssign.cutoffTime})
                </p>
              </div>
              <button
                onClick={() => setIsAssignModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-200 dark:hover:bg-white/10 text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Search and Selection Summary */}
            <div className="p-4 border-b border-slate-100 dark:border-[var(--color-border)] bg-slate-50/50 dark:bg-[var(--surface-2)] shrink-0 space-y-2.5">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter staff by name, employee code, or department..."
                  value={assignSearchQuery}
                  onChange={(e) => setAssignSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-slate-100 rounded-xl border border-slate-200 dark:border-[var(--color-border)] focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-400 font-medium">
                  <strong>{selectedEmpIds.length}</strong> staff selected for Shift {selectedShiftForAssign.code}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const allIds = allEmployees.map((e) => e.id);
                      setSelectedEmpIds(allIds);
                    }}
                    className="text-[11px] font-semibold text-slate-900 dark:text-white hover:underline cursor-pointer"
                  >
                    Select All
                  </button>
                  <span className="text-slate-300 dark:text-slate-600">|</span>
                  <button
                    type="button"
                    onClick={() => setSelectedEmpIds([])}
                    className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:underline cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>
              </div>
            </div>

            {/* Employees List */}
            <div className="p-4 overflow-y-auto space-y-2 divide-y divide-slate-100 dark:divide-[var(--color-border)] grow">
              {allEmployees
                .filter((emp) => {
                  const q = assignSearchQuery.toLowerCase();
                  return (
                    emp.name.toLowerCase().includes(q) ||
                    emp.employee_code.toLowerCase().includes(q) ||
                    emp.department.toLowerCase().includes(q)
                  );
                })
                .map((emp) => {
                  const isChecked = selectedEmpIds.includes(emp.id);
                  const currentShiftLabel = emp.shift || 'Not Assigned';
                  return (
                    <label
                      key={emp.id}
                      className={`flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-colors ${
                        isChecked ? 'bg-slate-100 dark:bg-[var(--surface-2)]' : 'hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedEmpIds([...selectedEmpIds, emp.id]);
                            } else {
                              setSelectedEmpIds(selectedEmpIds.filter((id) => id !== emp.id));
                            }
                          }}
                          className="rounded border-slate-300 text-slate-900 focus:ring-slate-500 cursor-pointer"
                        />
                        <Avatar
                          src={emp.avatar}
                          name={emp.name}
                          className="w-8 h-8 rounded-full border border-slate-200 dark:border-white/10"
                        />
                        <div>
                          <div className="font-medium text-slate-900 dark:text-white text-xs leading-tight">
                            {emp.name}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {emp.employee_code} • {emp.department} • {emp.designation}
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 block">
                          Current Shift:
                        </span>
                        <span
                          className={`text-[11px] font-medium ${
                            isChecked ? 'text-slate-900 dark:text-white font-semibold' : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {currentShiftLabel}
                        </span>
                      </div>
                    </label>
                  );
                })}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-200 dark:border-[var(--color-border)] bg-slate-50 dark:bg-[var(--surface-2)] shrink-0 flex items-center justify-between">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Changes take effect immediately on attendance logs.
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-xl text-xs font-medium dark:border-[var(--color-border)] dark:text-slate-200"
                  onClick={() => setIsAssignModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={isSavingAssign}
                  onClick={handleSaveBulkAssignment}
                  className="rounded-xl text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
                >
                  {isSavingAssign ? 'Updating...' : `Assign (${selectedEmpIds.length})`}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteConfirmShift && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="relative w-full max-w-sm bg-white dark:bg-[var(--surface-1)] rounded-2xl shadow-xl border border-slate-200 dark:border-[var(--color-border)] p-5 text-center">
            <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto mb-3">
              <AlertCircle className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">
              Delete Shift {deleteConfirmShift.code}?
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
              Are you sure you want to delete <strong>{deleteConfirmShift.name}</strong>? Any employees assigned to this shift will need to be reassigned.
            </p>
            <div className="flex items-center justify-center gap-2.5">
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl text-xs font-medium dark:border-[var(--color-border)] dark:text-slate-200"
                onClick={() => setDeleteConfirmShift(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                className="rounded-xl text-xs font-medium"
                onClick={handleConfirmDelete}
              >
                Yes, Delete Shift
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
