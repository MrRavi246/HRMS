import React, { useState, useMemo } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { ShiftItem } from '../../types/hrms';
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

  // Handle open Edit modal
  const handleOpenEditModal = (shift: ShiftItem) => {
    setEditingShift(shift);
    setFormData({
      code: shift.code,
      name: shift.name,
      inTime: shift.inTime,
      outTime: shift.outTime,
      cutoffTime: shift.cutoffTime,
      status: shift.status,
    });
    setFormErrors({});
    setIsAddEditModalOpen(true);
  };

  // Submit Add / Edit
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
        await updateShift(editingShift.id, {
          code: formData.code.toUpperCase().trim(),
          name: generatedName,
          inTime: formData.inTime.trim(),
          outTime: formData.outTime.trim(),
          cutoffTime: formData.cutoffTime.trim(),
          workingHours: calculatedHours,
          status: formData.status,
        });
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
            <span className="p-2 rounded-xl bg-brand-500/10 text-brand-600 border border-brand-500/20">
              <Clock className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-primaryText tracking-tight">
              Shift Timings & Roster Schedules
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-secondaryText mt-1">
            Configure official biometric work shifts, in/out punch times, cutoff limits, and assign rosters to staff.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.location.reload()}
            icon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={handleOpenAddModal}
            icon={<Plus className="w-4 h-4" />}
            className="shadow-sm"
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
      <Card className="overflow-hidden p-0 border border-border">
        {/* Table Toolbar */}
        <div className="p-4 lg:p-5 border-b border-border bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search shift code, name, or timing..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              />
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={statusFilter}
                onChange={(e: any) => setStatusFilter(e.target.value)}
                className="text-xs bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-brand-500/20 text-slate-700"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <span className="text-xs text-secondaryText font-medium">
              Showing <strong>{filteredShifts.length}</strong> of {shifts.length} shift schedules
            </span>
          </div>
        </div>

        {/* Master Table styled matching user screenshot */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-black uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4 w-12 text-center">
                  <input type="checkbox" className="rounded text-brand-600 focus:ring-brand-500 cursor-pointer" />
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
            <tbody className="divide-y divide-slate-100">
              {filteredShifts.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-secondaryText">
                    <Clock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="font-bold text-sm">No shift schedules found</p>
                    <p className="text-xs text-slate-400 mt-0.5">Try searching with another keyword or add a new shift.</p>
                  </td>
                </tr>
              ) : (
                filteredShifts.map((shift) => {
                  const assignedCount = assignedCountsByCode[shift.id] || 0;
                  return (
                    <tr
                      key={shift.id}
                      className="hover:bg-slate-50/80 transition-colors group"
                    >
                      {/* Checkbox */}
                      <td className="py-3.5 px-4 text-center">
                        <input
                          type="checkbox"
                          className="rounded text-brand-600 focus:ring-brand-500 cursor-pointer"
                        />
                      </td>

                      {/* Edit Icon */}
                      <td className="py-3.5 px-3 text-center">
                        <button
                          onClick={() => handleOpenEditModal(shift)}
                          title="Edit Shift Timing"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      </td>

                      {/* Shift Code */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center justify-center font-black px-2.5 py-1 rounded-lg border text-xs tracking-wider shadow-2xs ${getShiftBadgeStyle(
                            shift.code
                          )}`}
                        >
                          {shift.code}
                        </span>
                      </td>

                      {/* Shift Name / Label */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-primaryText text-xs">
                          {shift.name}
                        </div>
                        <div className="text-[10px] text-secondaryText">
                          Official biometric schedule
                        </div>
                      </td>

                      {/* In Time */}
                      <td className="py-3.5 px-4">
                        <div className="inline-flex items-center gap-1.5 font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/60">
                          <Clock className="w-3 h-3 text-emerald-600" />
                          <span>{shift.inTime}</span>
                        </div>
                      </td>

                      {/* Out Time */}
                      <td className="py-3.5 px-4">
                        <div className="inline-flex items-center gap-1.5 font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200/60">
                          <Clock className="w-3 h-3 text-blue-600" />
                          <span>{shift.outTime}</span>
                        </div>
                      </td>

                      {/* Cutoff Time */}
                      <td className="py-3.5 px-4">
                        <div className="inline-flex items-center gap-1.5 font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200/60" title="Grace & punch cutoff threshold">
                          <Timer className="w-3 h-3 text-amber-600" />
                          <span>{shift.cutoffTime}</span>
                        </div>
                      </td>

                      {/* Duration */}
                      <td className="py-3.5 px-4">
                        <span className="font-extrabold text-slate-800">
                          {shift.workingHours} hrs
                        </span>
                      </td>

                      {/* Assigned Employees */}
                      <td className="py-3.5 px-4 text-center">
                        <button
                          onClick={() => handleOpenAssignModal(shift)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-slate-100 hover:bg-brand-50 hover:text-brand-700 text-slate-700 border border-slate-200 transition-colors cursor-pointer"
                        >
                          <Users className="w-3 h-3 text-slate-500" />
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
                            className="px-2 py-1 rounded-lg text-[10px] font-bold bg-brand-50 text-brand-700 hover:bg-brand-100 transition-colors cursor-pointer"
                          >
                            Assign Staff
                          </button>
                          <button
                            onClick={() => setDeleteConfirmShift(shift)}
                            title="Delete Shift"
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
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
        <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-secondaryText px-4">
          <div className="flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-blue-500" />
            <span>
              Shifts configured here automatically populate the employee edit modal and biometric attendance calculations.
            </span>
          </div>
          <span className="font-semibold text-slate-500">CMK Electricals HR Policy</span>
        </div>
      </Card>

      {/* ADD / EDIT SHIFT MODAL */}
      {isAddEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-fadeIn">
          <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 bg-gradient-to-r from-slate-900 to-slate-800 text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-black tracking-tight">
                  {editingShift ? `Edit Shift ${editingShift.code}` : 'Add New Shift Timing'}
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Set shift code, in/out punch thresholds, and daily cutoff
                </p>
              </div>
              <button
                onClick={() => setIsAddEditModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmitShift} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                {/* Shift Code */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Shift Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. A, B, SP, G"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    className={`w-full px-3 py-2 text-xs rounded-xl border bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 ${
                      formErrors.code ? 'border-rose-400' : 'border-slate-200'
                    }`}
                  />
                  {formErrors.code && (
                    <span className="text-[10px] text-rose-500 mt-0.5 block">{formErrors.code}</span>
                  )}
                </div>

                {/* Status */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e: any) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              {/* Shift Name */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Shift Description / Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Shift A (08:30 AM - 07:00 PM)"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
                <span className="text-[10px] text-secondaryText mt-0.5 block">
                  Leave blank to auto-generate standard format
                </span>
              </div>

              {/* In Time, Out Time, Cutoff Time */}
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold text-emerald-800 uppercase mb-1">
                    In Time <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="08:30 AM"
                    value={formData.inTime}
                    onChange={(e) => setFormData({ ...formData, inTime: e.target.value })}
                    className={`w-full px-2.5 py-1.5 text-xs rounded-xl border bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 ${
                      formErrors.inTime ? 'border-rose-400' : 'border-slate-200'
                    }`}
                  />
                  {formErrors.inTime && (
                    <span className="text-[9px] text-rose-500">{formErrors.inTime}</span>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-blue-800 uppercase mb-1">
                    Out Time <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="07:00 PM"
                    value={formData.outTime}
                    onChange={(e) => setFormData({ ...formData, outTime: e.target.value })}
                    className={`w-full px-2.5 py-1.5 text-xs rounded-xl border bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 ${
                      formErrors.outTime ? 'border-rose-400' : 'border-slate-200'
                    }`}
                  />
                  {formErrors.outTime && (
                    <span className="text-[9px] text-rose-500">{formErrors.outTime}</span>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-amber-800 uppercase mb-1">
                    Cutoff Time <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="07:30 AM"
                    value={formData.cutoffTime}
                    onChange={(e) => setFormData({ ...formData, cutoffTime: e.target.value })}
                    className={`w-full px-2.5 py-1.5 text-xs rounded-xl border bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 ${
                      formErrors.cutoffTime ? 'border-rose-400' : 'border-slate-200'
                    }`}
                  />
                  {formErrors.cutoffTime && (
                    <span className="text-[9px] text-rose-500">{formErrors.cutoffTime}</span>
                  )}
                </div>
              </div>

              {/* Working Hours Live Preview Card */}
              <div className="p-3 bg-brand-50/50 rounded-2xl border border-brand-100 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <Timer className="w-4 h-4 text-brand-600" />
                  <span className="text-slate-700 font-semibold">Calculated Duration:</span>
                </div>
                <strong className="text-brand-700 font-black text-sm">
                  {calculateDurationPreview(formData.inTime, formData.outTime)} Hours
                </strong>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => setIsAddEditModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="md">
                  {editingShift ? 'Save Changes' : 'Create Shift'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ASSIGN SHIFT TO EMPLOYEES MODAL */}
      {isAssignModalOpen && selectedShiftForAssign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-fadeIn">
          <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh]">
            {/* Modal Header */}
            <div className="p-5 bg-gradient-to-r from-slate-900 to-slate-800 text-white shrink-0 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-white/20 text-white text-xs font-black">
                    Shift {selectedShiftForAssign.code}
                  </span>
                  <h3 className="text-base font-black tracking-tight">Assign Staff to Shift</h3>
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  {selectedShiftForAssign.inTime} - {selectedShiftForAssign.outTime} (Cutoff: {selectedShiftForAssign.cutoffTime})
                </p>
              </div>
              <button
                onClick={() => setIsAssignModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Search and Selection Summary */}
            <div className="p-4 border-b border-slate-100 bg-slate-50 shrink-0 space-y-2.5">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter staff by name, employee code, or department..."
                  value={assignSearchQuery}
                  onChange={(e) => setAssignSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 font-medium">
                  <strong>{selectedEmpIds.length}</strong> staff selected for Shift {selectedShiftForAssign.code}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const allIds = allEmployees.map((e) => e.id);
                      setSelectedEmpIds(allIds);
                    }}
                    className="text-[11px] font-bold text-brand-600 hover:underline cursor-pointer"
                  >
                    Select All
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => setSelectedEmpIds([])}
                    className="text-[11px] font-bold text-slate-500 hover:underline cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>
              </div>
            </div>

            {/* Employees List */}
            <div className="p-4 overflow-y-auto space-y-2 divide-y divide-slate-100 grow">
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
                      className={`flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-all ${
                        isChecked ? 'bg-brand-50/60 border border-brand-200/60' : 'hover:bg-slate-50'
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
                          className="rounded text-brand-600 focus:ring-brand-500 cursor-pointer"
                        />
                        <img
                          src={emp.avatar}
                          alt={emp.name}
                          className="w-8 h-8 rounded-full object-cover border border-slate-200"
                        />
                        <div>
                          <div className="font-bold text-primaryText text-xs leading-tight">
                            {emp.name}
                          </div>
                          <div className="text-[10px] text-secondaryText">
                            {emp.employee_code} • {emp.department} • {emp.designation}
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] font-semibold text-slate-500 block">
                          Current Shift:
                        </span>
                        <span
                          className={`text-[11px] font-bold ${
                            isChecked ? 'text-brand-700' : 'text-slate-700'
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
            <div className="p-4 border-t border-slate-200 bg-slate-50 shrink-0 flex items-center justify-between">
              <span className="text-xs text-secondaryText">
                Changes take effect immediately on attendance logs.
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="md"
                  onClick={() => setIsAssignModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  disabled={isSavingAssign}
                  onClick={handleSaveBulkAssignment}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-fadeIn">
          <div className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-slate-200 p-5 text-center">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="text-base font-black text-primaryText mb-1">
              Delete Shift {deleteConfirmShift.code}?
            </h3>
            <p className="text-xs text-secondaryText mb-5">
              Are you sure you want to delete <strong>{deleteConfirmShift.name}</strong>? Any employees assigned to this shift will need to be reassigned.
            </p>
            <div className="flex items-center justify-center gap-2.5">
              <Button
                variant="outline"
                size="md"
                onClick={() => setDeleteConfirmShift(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="md"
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
