import React, { useState, useMemo } from 'react';
import {
  Smartphone,
  Search,
  Check,
  X,
  ShieldCheck,
  ShieldAlert,
  Users,
  Building2,
  CheckSquare,
  Square,
  RefreshCw,
} from 'lucide-react';
import { MasterModal } from '../common/MasterModal';
import { Avatar } from '../common/Avatar';
import { ButtonLoader } from '../common/Loader';
import { employeeService } from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';
import { cn } from '@/lib/utils';

export interface MobilePunchAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  employees: any[];
  onUpdated?: () => void;
}

export const MobilePunchAccessModal: React.FC<MobilePunchAccessModalProps> = ({
  isOpen,
  onClose,
  employees,
  onUpdated,
}) => {
  const { showToast } = useHRMS();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRole, setSelectedRole] = useState('all');
  const [selectedDept, setSelectedDept] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rowUpdatingId, setRowUpdatingId] = useState<string | null>(null);

  // Departments list
  const departments = useMemo(() => {
    const set = new Set<string>();
    employees.forEach((e) => {
      if (e.department) set.add(e.department);
    });
    return Array.from(set).sort();
  }, [employees]);

  // Filtered employees
  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      const matchesSearch =
        !searchTerm.trim() ||
        (emp.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (emp.employeeCode || emp.employee_code || '').toLowerCase().includes(searchTerm.toLowerCase());

      const empRole = (emp.role?.name || emp.role || '').toLowerCase();
      const matchesRole = selectedRole === 'all' || empRole === selectedRole.toLowerCase();

      const matchesDept = selectedDept === 'all' || emp.department === selectedDept;

      const isAllowed = Boolean(emp.allowMobilePunch);
      const matchesStatus =
        selectedStatus === 'all' ||
        (selectedStatus === 'allowed' && isAllowed) ||
        (selectedStatus === 'locked' && !isAllowed);

      return matchesSearch && matchesRole && matchesDept && matchesStatus;
    });
  }, [employees, searchTerm, selectedRole, selectedDept, selectedStatus]);

  const allFilteredSelected =
    filteredEmployees.length > 0 &&
    filteredEmployees.every((e) => selectedIds.includes(e.id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      const filteredIdSet = new Set(filteredEmployees.map((e) => e.id));
      setSelectedIds((prev) => prev.filter((id) => !filteredIdSet.has(id)));
    } else {
      const newIds = new Set([...selectedIds, ...filteredEmployees.map((e) => e.id)]);
      setSelectedIds(Array.from(newIds));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleBulkUpdate = async (allowMobilePunch: boolean) => {
    if (selectedIds.length === 0) {
      showToast('Please select at least one employee to update.');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await employeeService.bulkUpdateMobilePunch({
        employeeIds: selectedIds,
        allowMobilePunch,
      });
      showToast(
        res.message ||
          `Mobile punch ${allowMobilePunch ? 'authorized' : 'revoked'} for ${res.data?.count || selectedIds.length} employees.`
      );
      setSelectedIds([]);
      onUpdated?.();
    } catch (err: any) {
      showToast(err.message || 'Failed to bulk update mobile punch permissions');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSingleToggle = async (emp: any) => {
    const newStatus = !emp.allowMobilePunch;
    setRowUpdatingId(emp.id);
    try {
      await employeeService.updateEmployee(emp.id, { allowMobilePunch: newStatus });
      showToast(
        newStatus
          ? `TopCrane mobile check-in authorized for ${emp.name}`
          : `TopCrane mobile check-in revoked for ${emp.name}`
      );
      onUpdated?.();
    } catch (err: any) {
      showToast(err.message || 'Failed to update mobile punch permission');
    } finally {
      setRowUpdatingId(null);
    }
  };

  const totalAllowed = employees.filter((e) => e.allowMobilePunch).length;

  return (
    <MasterModal
      isOpen={isOpen}
      onClose={onClose}
      width="xl"
      leadIcon={
        <div className="w-10 h-10 rounded-[8px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50 flex items-center justify-center">
          <Smartphone className="w-5 h-5" />
        </div>
      }
      title="Mobile Punch Access Control"
      description="Authorize or revoke TopCrane mobile app check-in access for employees across all departments and roles."
    >
      <div className="space-y-4">
        {/* Summary Card */}
        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 text-xs">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-slate-700 dark:text-zinc-200">
              Total Authorized:
            </span>
            <span className="px-2 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
              {totalAllowed} of {employees.length} employees
            </span>
          </div>
          <div className="text-slate-500 dark:text-zinc-400">
            {selectedIds.length > 0 && `${selectedIds.length} selected`}
          </div>
        </div>

        {/* Filters Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <div className="relative sm:col-span-1">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search employee..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            aria-label="Filter by department"
            className="text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            aria-label="Filter by role"
            className="text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          >
            <option value="all">All Roles</option>
            <option value="employee">Employee</option>
            <option value="department_manager">Department Manager</option>
            <option value="hr_manager">HR Manager</option>
            <option value="super_admin">Super Admin</option>
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            aria-label="Filter by punch status"
            className="text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          >
            <option value="all">All Statuses</option>
            <option value="allowed">Allowed (Active)</option>
            <option value="locked">Locked (Disabled)</option>
          </select>
        </div>

        {/* Bulk Actions Header */}
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={toggleSelectAll}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            {allFilteredSelected ? (
              <CheckSquare className="w-4 h-4 text-emerald-600" />
            ) : (
              <Square className="w-4 h-4 text-slate-400" />
            )}
            <span>Select All Visible ({filteredEmployees.length})</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={selectedIds.length === 0 || isSubmitting}
              onClick={() => handleBulkUpdate(true)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer',
                selectedIds.length > 0 && !isSubmitting
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs'
                  : 'bg-slate-100 dark:bg-zinc-800 text-slate-400 dark:text-zinc-500 cursor-not-allowed'
              )}
            >
              {isSubmitting ? (
                <ButtonLoader text="Updating..." />
              ) : (
                <>
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Authorize Selected ({selectedIds.length})</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={selectedIds.length === 0 || isSubmitting}
              onClick={() => handleBulkUpdate(false)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer',
                selectedIds.length > 0 && !isSubmitting
                  ? 'bg-rose-600 text-white hover:bg-rose-700 shadow-xs'
                  : 'bg-slate-100 dark:bg-zinc-800 text-slate-400 dark:text-zinc-500 cursor-not-allowed'
              )}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Revoke Selected ({selectedIds.length})</span>
            </button>
          </div>
        </div>

        {/* Employee List Table */}
        <div className="max-h-[380px] overflow-y-auto border border-slate-200 dark:border-zinc-800 rounded-xl divide-y divide-slate-100 dark:divide-zinc-800">
          {filteredEmployees.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-zinc-400">
              No employees match the selected filters.
            </div>
          ) : (
            filteredEmployees.map((emp) => {
              const isSelected = selectedIds.includes(emp.id);
              const isAllowed = Boolean(emp.allowMobilePunch);
              const isRowUpdating = rowUpdatingId === emp.id;
              const roleName = emp.role?.name || emp.role || 'employee';

              return (
                <div
                  key={emp.id}
                  className={cn(
                    'flex items-center justify-between p-3 text-xs transition-colors',
                    isSelected
                      ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'hover:bg-slate-50/60 dark:hover:bg-zinc-800/40'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleSelectOne(emp.id)}
                      className="cursor-pointer text-slate-400 hover:text-emerald-600"
                    >
                      {isSelected ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>

                    <Avatar
                      src={emp.avatar}
                      name={emp.name}
                      className="w-8 h-8 rounded-full shrink-0"
                    />

                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white truncate flex items-center gap-2">
                        <span>{emp.name}</span>
                        <span className="text-[10px] font-mono text-slate-400 dark:text-zinc-500">
                          {emp.employeeCode || emp.employee_code}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-zinc-400 flex items-center gap-2 mt-0.5">
                        <span>{emp.department || 'General'}</span>
                        <span>•</span>
                        <span className="capitalize px-1.5 py-0.2 rounded font-medium bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300">
                          {roleName.replace(/_/g, ' ')}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 ml-3">
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded-full text-[10px] font-bold border',
                        isAllowed
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                          : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700'
                      )}
                    >
                      {isAllowed ? 'Allowed' : 'Locked'}
                    </span>

                    <button
                      type="button"
                      disabled={isRowUpdating}
                      onClick={() => handleSingleToggle(emp)}
                      className={cn(
                        'px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1',
                        isAllowed
                          ? 'border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/40'
                          : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-950/40'
                      )}
                      title={
                        isAllowed
                          ? 'Click to revoke mobile punch'
                          : 'Click to authorize mobile punch'
                      }
                    >
                      {isRowUpdating ? (
                        <RefreshCw className="w-3 h-3 animate-spin" />
                      ) : (
                        <Smartphone className="w-3 h-3" />
                      )}
                      <span>{isAllowed ? 'Revoke' : 'Authorize'}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <div className="pt-2 border-t border-slate-200 dark:border-zinc-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </MasterModal>
  );
};
export default MobilePunchAccessModal;
