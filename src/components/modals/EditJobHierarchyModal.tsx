import React, { useState, useEffect, useMemo } from 'react';
import {
  Briefcase,
  Building2,
  Users,
  Clock,
  Calendar,
  Shield,
  Smartphone,
  Factory,
  Laptop,
  MapPin,
  Layers,
  ChevronDown,
  Check,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { MasterModal } from '../common/MasterModal';
import { Button } from '../common/Button';
import { ModalLoader } from '../common/Loader';
import { BackendEmployee, employeeService, adminService, dailyWageService } from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';
import { BranchItem } from '../../types/hrms';
import { getDiffPayload } from '../../utils/partialUpdate';
import { DEFAULT_WORKER_JOB_ROLES, doesDesignationMatchWorkerRoles } from '../../utils/workerRoleMatch';
import { generateAvailablePeriods, getISTCurrentPeriodKey } from '../../utils/istDate';

export interface EditJobHierarchyModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: BackendEmployee;
  onSuccess: (updated: BackendEmployee) => void;
  initialFocusField?:
    | 'department'
    | 'designation'
    | 'manager'
    | 'branch'
    | 'workingSite'
    | 'shift'
    | 'category'
    | 'joiningDate'
    | 'role'
    | 'mobilePunch';
}

const EMPLOYMENT_CATEGORIES = [
  'Full-Time Permanent',
  'Probationary Staff',
  'Fixed-Term Contract',
  'Graduate / Trainee Intern',
  'External Consultant',
  'Apprentice / Helper',
  'Part-Time',
];

const SYSTEM_ROLES = [
  { id: 'employee', label: 'Employee', desc: 'Standard staff self-service portal' },
  { id: 'department_manager', label: 'Department Manager', desc: 'Team attendance, leaves & DAR' },
  { id: 'hr_manager', label: 'HR Manager', desc: 'Workforce compliance, hiring & operations' },
  { id: 'super_admin', label: 'Super Admin', desc: 'Complete enterprise administration' },
];

const FALLBACK_DEPARTMENTS = [
  'IT',
  'PRODUCTION',
  'QUALITY',
  'ACCOUNT',
  'HR',
  'PURCHASE',
  'SALES',
  'MARKETING',
  'MAINTENANCE',
  'DISPATCH',
  'STORE',
  'ADMINISTRATION',
  'MANAGEMENT',
];

const FALLBACK_BRANCHES = [
  'Head Office (Corporate Campus)',
  'Head Office',
  'Bengaluru Tech Park (HQ)',
  'Plant 1 (Manufacturing Unit)',
  'Plant 2 (Assembly Unit)',
  'Ahmedabad Regional Office',
  'Surat Branch',
  'Mumbai Corporate Hub',
];

const DESIGNATION_SUGGESTIONS = [
  'Developer',
  'Software Engineer',
  'Senior Executive',
  'Executive',
  'Assistant Manager',
  'Manager',
  'Department Head',
  'Director',
  'Officer',
  'Lead Engineer',
  'Quality Inspector',
  'CNC Operator',
  'Plant Supervisor',
  'Technician',
  'Operator',
  'Helper',
];

export const EditJobHierarchyModal: React.FC<EditJobHierarchyModalProps> = ({
  isOpen,
  onClose,
  employee,
  onSuccess,
  initialFocusField,
}) => {
  const { employees: allEmployees, shifts, showToast, refreshEmployees } = useHRMS();

  // Departments & branches state
  const [departmentsList, setDepartmentsList] = useState<string[]>(FALLBACK_DEPARTMENTS);
  const [branchesList, setBranchesList] = useState<string[]>(FALLBACK_BRANCHES);
  const [systemBranches, setSystemBranches] = useState<BranchItem[]>([]);

  // Form state
  const [department, setDepartment] = useState('');
  const [isCustomDept, setIsCustomDept] = useState(false);
  const [designation, setDesignation] = useState('');
  const [branch, setBranch] = useState('');
  const [isCustomBranch, setIsCustomBranch] = useState(false);
  const [workingSite, setWorkingSite] = useState('Head Office');
  const [reportingManagerId, setReportingManagerId] = useState('');
  const [reportingManagerName, setReportingManagerName] = useState('');
  const [shift, setShift] = useState('');
  const [shiftId, setShiftId] = useState('');
  const [employmentCategory, setEmploymentCategory] = useState('Full-Time Permanent');
  const [joiningDate, setJoiningDate] = useState('');
  const [role, setRole] = useState('employee');
  const [allowMobilePunch, setAllowMobilePunch] = useState(false);

  // Worker Pay Type Switching State
  const [workerRoles, setWorkerRoles] = useState<string[]>(DEFAULT_WORKER_JOB_ROLES);
  const [switchMonthlyCtc, setSwitchMonthlyCtc] = useState<string>('');
  const [effectiveFromMonth, setEffectiveFromMonth] = useState<string>(getISTCurrentPeriodKey());
  const [payTypeOverride, setPayTypeOverride] = useState<'' | 'monthly' | 'daily_wage'>('');
  const [payTypeChangeReason, setPayTypeChangeReason] = useState<string>('');
  const availablePeriods = useMemo(() => generateAvailablePeriods('2026-01'), []);

  // UI state
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingRecord, setIsLoadingRecord] = useState(false);
  const [originalSnapshot, setOriginalSnapshot] = useState<any>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Load department & branch lists
  useEffect(() => {
    let isMounted = true;
    async function loadMetadata() {
      try {
        const [deptRes, branchRes] = await Promise.allSettled([
          adminService.getDepartments(),
          adminService.getBranches(),
        ]);

        if (isMounted) {
          if (deptRes.status === 'fulfilled' && deptRes.value?.success && Array.isArray(deptRes.value.data)) {
            const fetched = deptRes.value.data.map((d: any) => d.name).filter(Boolean);
            const combined = Array.from(new Set([...fetched, ...FALLBACK_DEPARTMENTS]));
            setDepartmentsList(combined);
          } else {
            // Deduplicate from existing employees
            const fromEmps = allEmployees.map((e) => e.department).filter(Boolean);
            setDepartmentsList(Array.from(new Set([...fromEmps, ...FALLBACK_DEPARTMENTS])));
          }

          if (branchRes.status === 'fulfilled' && branchRes.value?.success && Array.isArray(branchRes.value.data)) {
            setSystemBranches(branchRes.value.data);
            const fetched = branchRes.value.data.map((b: any) => b.name).filter(Boolean);
            const combined = Array.from(new Set([...fetched, ...FALLBACK_BRANCHES]));
            setBranchesList(combined);
          } else {
            const fromEmps = allEmployees.map((e) => e.branch).filter(Boolean);
            setBranchesList(Array.from(new Set([...fromEmps, ...FALLBACK_BRANCHES])));
          }
        }
      } catch {
        // Fallbacks already initialized
      }
    }
    loadMetadata();
    return () => {
      isMounted = false;
    };
  }, [allEmployees]);

  // Automatically fetch fresh employee record from database when modal opens
  useEffect(() => {
    if (!isOpen || !employee?.id) return;

    let isMounted = true;
    setIsLoadingRecord(true);

    employeeService
      .getEmployeeById(employee.id)
      .then((res) => {
        if (!isMounted) return;
        const empToUse: any = res?.success && res.data ? res.data : employee;

        const curDept = empToUse.department || '';
        setDepartment(curDept);
        setIsCustomDept(Boolean(curDept && !FALLBACK_DEPARTMENTS.includes(curDept)));

        setDesignation(empToUse.designation || '');

        const curBranch = empToUse.branch || '';
        setBranch(curBranch);
        setIsCustomBranch(Boolean(curBranch && !FALLBACK_BRANCHES.includes(curBranch)));

        const rawWs = empToUse.workingSite || empToUse.workMode || '';
        const curWorkingSite =
          rawWs && !['office', 'plant'].includes(rawWs.toLowerCase().trim())
            ? rawWs
            : curBranch || 'Head Office';
        setWorkingSite(curWorkingSite);

        const mgrId = empToUse.reportingManagerId || empToUse.reporting_manager_id || '';
        const mgrName = empToUse.reporting_manager || empToUse.reportingManagerName || '';
        setReportingManagerId(mgrId);
        setReportingManagerName(mgrName);

        const matchingShift = shifts.find(
          (s) =>
            s.id === empToUse.shiftId ||
            (s.code && empToUse.shift?.toLowerCase().includes(`shift ${s.code.toLowerCase()}`)) ||
            (s.name && empToUse.shift?.toLowerCase().includes(s.name.toLowerCase()))
        );
        setShift(empToUse.shift || '');
        setShiftId(empToUse.shiftId || matchingShift?.id || '');

        const master = empToUse.master;
        const curCat =
          master?.employmentCategory ||
          master?.employmentType ||
          empToUse.employmentCategory ||
          'Full-Time Permanent';
        setEmploymentCategory(curCat);

        const rawJoinDate = empToUse.joining_date || empToUse.joiningDate || '';
        let joinDateStr = '';
        if (rawJoinDate) {
          try {
            joinDateStr = String(rawJoinDate).split('T')[0];
          } catch {}
        }
        setJoiningDate(joinDateStr);

        setRole(empToUse.role || 'employee');
        setAllowMobilePunch(Boolean(empToUse.allowMobilePunch));
        setErrorMessage(null);

        // Store authoritative baseline snapshot for partial updates
        setOriginalSnapshot({
          department: curDept,
          designation: empToUse.designation || '',
          branch: curBranch,
          workingSite: curWorkingSite,
          reportingManager: mgrName || 'None',
          reportingManagerId: mgrId || null,
          shift: empToUse.shift || '',
          shiftId: empToUse.shiftId || undefined,
          employmentCategory: curCat,
          employmentType: curCat,
          joiningDate: joinDateStr || undefined,
          role: empToUse.role || 'employee',
          allowMobilePunch: Boolean(empToUse.allowMobilePunch),
        });
      })
      .catch((err) => {
        if (!isMounted) return;
        console.warn('Could not fetch fresh employee, using prop:', err);
      })
      .finally(() => {
        if (isMounted) setIsLoadingRecord(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, employee?.id]);

  // Filter eligible managers (exclude this employee)
  const eligibleManagers = useMemo(() => {
    const list = allEmployees.filter(
      (m) => m.id !== employee.id && m.employee_code !== employee.employee_code
    );
    // Sort with managers and admins first
    return list.sort((a, b) => {
      const aIsMgr = ['super_admin', 'hr_manager', 'department_manager'].includes(a.role || '');
      const bIsMgr = ['super_admin', 'hr_manager', 'department_manager'].includes(b.role || '');
      if (aIsMgr && !bIsMgr) return -1;
      if (!aIsMgr && bIsMgr) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [allEmployees, employee]);

  const handleManagerChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (!val) {
      setReportingManagerId('');
      setReportingManagerName('');
      return;
    }
    const found = eligibleManagers.find((m) => m.id === val || m.employee_code === val);
    if (found) {
      setReportingManagerId(found.id);
      setReportingManagerName(found.name);
    } else {
      setReportingManagerId(val);
      setReportingManagerName(val);
    }
  };

  const handleShiftChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (!val) {
      setShift('');
      setShiftId('');
      return;
    }
    const found = shifts.find((s) => s.id === val || s.code === val || s.name === val);
    if (found) {
      setShiftId(found.id);
      const cleanShiftName = found.name.includes(found.code)
        ? found.name
        : `Shift ${found.code}: ${found.name} (${found.inTime} - ${found.outTime})`;
      setShift(cleanShiftName);
    } else {
      setShiftId('');
      setShift(val);
    }
  };

  const isCurrentlyDailyWage = (employee as any)?.payType === 'daily_wage';
  const nextMatchesWorker = doesDesignationMatchWorkerRoles(designation, workerRoles);
  const willSwitchToMonthly =
    (isCurrentlyDailyWage && !nextMatchesWorker && payTypeOverride !== 'daily_wage') ||
    (payTypeOverride === 'monthly' && isCurrentlyDailyWage);
  const willSwitchToDailyWage =
    (!isCurrentlyDailyWage && nextMatchesWorker && payTypeOverride !== 'monthly') ||
    (payTypeOverride === 'daily_wage' && !isCurrentlyDailyWage);

  useEffect(() => {
    if (!isOpen) return;
    dailyWageService.getPolicy().then((r) => {
      if (r?.success && Array.isArray(r.data?.WORKER_JOB_ROLES)) {
        setWorkerRoles(r.data.WORKER_JOB_ROLES);
      }
    }).catch(() => {});
  }, [isOpen]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employee?.id) return;

    if (!department.trim()) {
      setErrorMessage('Official Department is required.');
      return;
    }

    if (!designation.trim()) {
      setErrorMessage('Corporate Designation is required.');
      return;
    }

    if (willSwitchToMonthly && !(Number(switchMonthlyCtc) > 0)) {
      setErrorMessage('Monthly CTC (₹) is required before switching an employee away from Worker / Daily Wage.');
      return;
    }

    if (payTypeOverride && !payTypeChangeReason.trim()) {
      setErrorMessage('Reason is required when manually overriding pay type.');
      return;
    }

    try {
      const resolvedBranch = branch.trim() || workingSite.trim();
      const resolvedWorkingSite = workingSite.trim() || branch.trim();

      const payload: any = {
        department: department.trim(),
        designation: designation.trim(),
        branch: resolvedBranch,
        workingSite: resolvedWorkingSite,
        reportingManager: reportingManagerName || 'None',
        reportingManagerId: reportingManagerId || null,
        shift: shift.trim(),
        shiftId: shiftId || undefined,
        employmentCategory,
        employmentType: employmentCategory,
        joiningDate: joiningDate || undefined,
        role,
        allowMobilePunch,
      };

      // Compute diff payload against original snapshot
      const diffPayload = originalSnapshot
        ? getDiffPayload(payload, originalSnapshot)
        : payload;

      if (willSwitchToMonthly) {
        diffPayload.monthlyCtc = Number(switchMonthlyCtc);
        diffPayload.effectiveFromMonth = effectiveFromMonth;
      } else if (willSwitchToDailyWage) {
        diffPayload.effectiveFromMonth = effectiveFromMonth;
      }
      if (payTypeOverride) {
        diffPayload.payTypeOverride = payTypeOverride;
        diffPayload.payTypeChangeReason = payTypeChangeReason.trim();
        diffPayload.effectiveFromMonth = effectiveFromMonth;
      }

      if (Object.keys(diffPayload).length === 0) {
        showToast('ℹ️ No changes were made to save');
        onClose();
        return;
      }

      setIsSaving(true);
      setErrorMessage(null);

      const res = await employeeService.updateEmployee(employee.id, diffPayload);

      if (res.success && res.data) {
        const updated: BackendEmployee = {
          ...employee,
          ...res.data,
          department: payload.department,
          designation: payload.designation,
          branch: payload.branch,
          workingSite: payload.workingSite,
          reporting_manager: payload.reportingManager,
          reportingManager: payload.reportingManager,
          reportingManagerName: payload.reportingManager,
          reporting_manager_id: payload.reportingManagerId,
          reportingManagerId: payload.reportingManagerId,
          shift: payload.shift,
          shiftId: payload.shiftId,
          role: payload.role,
          allowMobilePunch: payload.allowMobilePunch,
          joining_date: payload.joiningDate || employee.joining_date,
          master: {
            ...((employee as any)?.master || {}),
            ...((res.data as any)?.master || {}),
            employmentCategory: payload.employmentCategory,
            employmentType: payload.employmentCategory,
            workMode: payload.workingSite,
          },
        };

        try {
          sessionStorage.setItem('selected_employee_data', JSON.stringify(updated));
        } catch {}

        showToast(`✅ Job & organizational hierarchy updated for ${employee.name}`);
        onSuccess(updated);
        if (refreshEmployees) refreshEmployees();
        onClose();
      } else {
        setErrorMessage((res as any)?.error?.message || (res as any)?.message || 'Failed to update job details');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'An error occurred while saving job details');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <MasterModal
      isOpen={isOpen}
      onClose={onClose}
      width="lg"
      leadIcon={
        <div className="w-10 h-10 rounded-[10px] bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60 flex items-center justify-center">
          <Briefcase className="w-5 h-5 stroke-[1.8]" />
        </div>
      }
      title="Edit Job & Organizational Hierarchy"
      description={`Manage organizational placement, shift, reporting line & permissions for ${employee.name} (${employee.employee_code})`}
      hideFooter={true}
    >
      <form onSubmit={handleSave} className="flex flex-col -mx-6 sm:-mx-8 -mb-6 sm:-mb-8">
        {errorMessage && (
          <div className="mx-6 sm:mx-8 mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="px-6 sm:px-8 py-2 overflow-y-auto max-h-[calc(78vh-130px)] space-y-5">
          {isLoadingRecord && (
            <ModalLoader
              text="Fetching latest hierarchy details from database..."
              subtext="Syncing current designation, department, and campus"
            />
          )}

          {/* Section 1: Department & Designation */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              <Building2 className="w-4 h-4 text-blue-600" />
              <span>Department & Corporate Designation</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Department */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Official Department <span className="text-rose-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsCustomDept(!isCustomDept)}
                    className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline font-bold"
                  >
                    {isCustomDept ? 'Choose from list' : '+ Custom department'}
                  </button>
                </div>

                {isCustomDept ? (
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value.toUpperCase())}
                    placeholder="e.g. RESEARCH & DEVELOPMENT"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-hidden"
                    autoFocus={initialFocusField === 'department'}
                  />
                ) : (
                  <div className="relative">
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full appearance-none px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-hidden cursor-pointer"
                      autoFocus={initialFocusField === 'department'}
                    >
                      <option value="">Select Department</option>
                      {departmentsList.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
                  </div>
                )}
              </div>

              {/* Designation */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Corporate Designation <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="e.g. Senior Software Engineer"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-hidden"
                  autoFocus={initialFocusField === 'designation'}
                />
                {/* Suggestions chip row */}
                <div className="flex flex-wrap items-center gap-1 mt-1.5">
                  <span className="text-[10px] text-slate-400">Suggestions:</span>
                  {['Worker', ...DESIGNATION_SUGGESTIONS.slice(0, 4)].map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => setDesignation(sug)}
                      className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                    >
                      {sug}
                    </button>
                  ))}
                </div>

                {/* Daily Wage <-> Monthly Auto-Switch Notice & Required CTC Prompt */}
                {(willSwitchToDailyWage || willSwitchToMonthly || isCurrentlyDailyWage) && (
                  <div className="mt-3 p-3 rounded-xl border border-teal-200 dark:border-teal-800/50 bg-teal-50/60 dark:bg-teal-950/20 space-y-2.5 text-xs">
                    {willSwitchToDailyWage || (isCurrentlyDailyWage && nextMatchesWorker && !willSwitchToMonthly) ? (
                      <p className="text-[11px] font-semibold text-teal-800 dark:text-teal-200">
                        Daily wage worker: wage is entered per month in Salary Processing (monthly CTC structure is omitted).
                      </p>
                    ) : null}

                    {willSwitchToMonthly && (
                      <div className="space-y-2">
                        <p className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                          Switching to Monthly Salaried: enter Monthly CTC below before saving.
                        </p>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Monthly CTC / Gross Salary (₹) <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={switchMonthlyCtc}
                            onChange={(e) => setSwitchMonthlyCtc(e.target.value)}
                            placeholder="e.g. 26000"
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                          />
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          Effective From Month
                        </label>
                        <select
                          value={effectiveFromMonth}
                          onChange={(e) => setEffectiveFromMonth(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px]"
                        >
                          {availablePeriods.map((p) => (
                            <option key={p.key} value={p.key}>
                              {p.label} ({p.key})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          Manual Pay-Type Override
                        </label>
                        <select
                          value={payTypeOverride}
                          onChange={(e) => setPayTypeOverride(e.target.value as any)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px]"
                        >
                          <option value="">Auto (Follow Job Role)</option>
                          <option value="daily_wage">Force Daily Wage</option>
                          <option value="monthly">Force Monthly CTC</option>
                        </select>
                      </div>
                    </div>

                    {payTypeOverride && (
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          Override Reason <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={payTypeChangeReason}
                          onChange={(e) => setPayTypeChangeReason(e.target.value)}
                          placeholder="Reason for manual exception..."
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px]"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Section 2: Reporting Hierarchy & Campus */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              <Users className="w-4 h-4 text-purple-600" />
              <span>Reporting Line & Branch Campus</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Reporting Manager */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Reporting Manager
                </label>
                <div className="relative">
                  <select
                    value={reportingManagerId}
                    onChange={handleManagerChange}
                    className="w-full appearance-none px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-hidden cursor-pointer"
                    autoFocus={initialFocusField === 'manager'}
                  >
                    <option value="">None / Top Level (Executive Direct)</option>
                    {eligibleManagers.map((m) => {
                      const roleTag =
                        m.role === 'super_admin'
                          ? 'Admin'
                          : m.role === 'hr_manager'
                          ? 'HR'
                          : m.role === 'department_manager'
                          ? 'Manager'
                          : 'Staff';
                      return (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.employee_code}) · {m.designation} [{roleTag}]
                        </option>
                      );
                    })}
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
                </div>
                {reportingManagerName && (
                  <span className="text-[10px] text-purple-600 dark:text-purple-400 font-semibold mt-1 block">
                    Current: {reportingManagerName}
                  </span>
                )}
              </div>

              {/* Campus / Branch */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Assigned Campus / Branch
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsCustomBranch(!isCustomBranch)}
                    className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline font-bold"
                  >
                    {isCustomBranch ? 'Choose from list' : '+ Custom campus'}
                  </button>
                </div>

                {isCustomBranch ? (
                  <input
                    type="text"
                    value={branch}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBranch(val);
                      setWorkingSite(val);
                    }}
                    placeholder="e.g. Plant 3 - Export Zone"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-hidden"
                    autoFocus={initialFocusField === 'branch'}
                  />
                ) : (
                  <div className="relative">
                    <select
                      value={branch}
                      onChange={(e) => {
                        const val = e.target.value;
                        setBranch(val);
                        setWorkingSite(val);
                      }}
                      className="w-full appearance-none px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-hidden cursor-pointer"
                      autoFocus={initialFocusField === 'branch'}
                    >
                      <option value="">Select Branch Campus</option>
                      {branchesList.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Section 3: Working Site & Shift Schedule */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              <Clock className="w-4 h-4 text-emerald-600" />
              <span>Working Site & Shift Schedule</span>
            </div>

            {/* Working Site Pill Selector */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Assigned Working Site (Branches in System)
                </label>
                <span className="text-[10px] text-slate-400 font-medium">
                  {systemBranches.length > 0
                    ? `${systemBranches.length} active system branches`
                    : 'System branches'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {systemBranches.length > 0 ? (
                  systemBranches.map((site) => {
                    const isSelected =
                      workingSite.toLowerCase() === site.name.toLowerCase() ||
                      workingSite.toLowerCase() === site.code.toLowerCase() ||
                      branch.toLowerCase() === site.name.toLowerCase();
                    return (
                      <button
                        key={site.id || site.code}
                        type="button"
                        onClick={() => {
                          setWorkingSite(site.name);
                          setBranch(site.name);
                        }}
                        className={`p-2.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 dark:border-blue-500 shadow-2xs ring-1 ring-blue-500/20'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-900/30'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <Building2 className={`w-4 h-4 ${isSelected ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}`} />
                            <span className="text-[10px] font-mono font-bold uppercase px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              {site.code}
                            </span>
                          </div>
                          {isSelected && <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />}
                        </div>
                        <div className="mt-2">
                          <span className={`text-xs font-bold block ${isSelected ? 'text-blue-950 dark:text-white' : 'text-slate-700 dark:text-slate-300'}`}>
                            {site.name}
                          </span>
                          <div className="flex flex-wrap items-center gap-1 text-[10px] text-slate-400 mt-0.5">
                            {site.city && <span>📍 {site.city}</span>}
                            {site.weeklyOff && <span>• Off: {site.weeklyOff}</span>}
                          </div>
                        </div>
                      </button>
                    );
                  })
                ) : (
                  branchesList.map((branchName) => {
                    const isSelected =
                      workingSite.toLowerCase() === branchName.toLowerCase() ||
                      branch.toLowerCase() === branchName.toLowerCase();
                    return (
                      <button
                        key={branchName}
                        type="button"
                        onClick={() => {
                          setWorkingSite(branchName);
                          setBranch(branchName);
                        }}
                        className={`p-2.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 dark:border-blue-500 shadow-2xs ring-1 ring-blue-500/20'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-900/30'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Building2 className={`w-4 h-4 ${isSelected ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}`} />
                          {isSelected && <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />}
                        </div>
                        <div className="mt-2">
                          <span className={`text-xs font-bold block ${isSelected ? 'text-blue-950 dark:text-white' : 'text-slate-700 dark:text-slate-300'}`}>
                            {branchName}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}

                {/* Additional option for Remote / WFH */}
                <button
                  type="button"
                  onClick={() => {
                    setWorkingSite('Remote');
                  }}
                  className={`p-2.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                    workingSite.toLowerCase() === 'remote'
                      ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 dark:border-indigo-500 shadow-2xs ring-1 ring-indigo-500/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-900/30'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Laptop className={`w-4 h-4 ${workingSite.toLowerCase() === 'remote' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`} />
                      <span className="text-[10px] font-mono font-bold uppercase px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        WFH
                      </span>
                    </div>
                    {workingSite.toLowerCase() === 'remote' && <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />}
                  </div>
                  <div className="mt-2">
                    <span className={`text-xs font-bold block ${workingSite.toLowerCase() === 'remote' ? 'text-indigo-950 dark:text-white' : 'text-slate-700 dark:text-slate-300'}`}>
                      Remote / WFH
                    </span>
                    <span className="text-[10px] text-slate-400 mt-0.5 block">Telecommute & Home</span>
                  </div>
                </button>
              </div>
            </div>

            {/* Shift Schedule */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Work Shift Schedule (Biometric Roster)
              </label>
              <div className="relative">
                <select
                  value={shiftId || shift}
                  onChange={handleShiftChange}
                  className="w-full appearance-none px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-hidden cursor-pointer"
                  autoFocus={initialFocusField === 'shift'}
                >
                  <option value="">Select Official Shift Timing</option>
                  {shifts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name.includes(s.code) ? s.name : `Shift ${s.code}: ${s.name} (${s.inTime} - ${s.outTime})`}
                    </option>
                  ))}
                  {/* Fallback to custom text if shift is not in shifts list */}
                  {shift && !shifts.some((s) => s.id === shiftId || shift.includes(s.name)) && (
                    <option value={shift}>{shift}</option>
                  )}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
              </div>
              <span className="text-[10px] text-slate-400 mt-1 block">
                Shift determines automatic late mark penalties and punch in/out attendance windows.
              </span>
            </div>
          </div>

          {/* Section 4: Employment Category & Joining Date */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              <Calendar className="w-4 h-4 text-amber-600" />
              <span>Employment Category & Joining Date</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Employment Category */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Employment Category
                </label>
                <div className="relative">
                  <select
                    value={employmentCategory}
                    onChange={(e) => setEmploymentCategory(e.target.value)}
                    className="w-full appearance-none px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-hidden cursor-pointer"
                    autoFocus={initialFocusField === 'category'}
                  >
                    {EMPLOYMENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
                </div>
              </div>

              {/* Joining Date */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Date of Formal Joining
                </label>
                <input
                  type="date"
                  value={joiningDate}
                  onChange={(e) => setJoiningDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-hidden"
                  autoFocus={initialFocusField === 'joiningDate'}
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Used for employment tenure and statutory service length calculation.
                </span>
              </div>
            </div>
          </div>

          {/* Section 5: Security Role & Mobile Punch Permissions */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              <Shield className="w-4 h-4 text-indigo-600" />
              <span>Security Role & App Access Rights</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Role */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  System Security Role
                </label>
                <div className="relative">
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full appearance-none px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-hidden cursor-pointer"
                    autoFocus={initialFocusField === 'role'}
                  >
                    {SYSTEM_ROLES.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label} - {r.desc}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
                </div>
              </div>

              {/* Mobile Punch Toggle */}
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 text-lime-600 dark:text-lime-400" />
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      CMK Mobile Punch
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 block">
                    Allow clock-in/out from mobile app
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowMobilePunch}
                    onChange={(e) => setAllowMobilePunch(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-hidden rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-slate-600 peer-checked:bg-lime-600"></div>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 sm:px-8 py-4 border-t border-[#E5E3DC] dark:border-[#282A33] bg-white dark:bg-[#121316] flex items-center justify-between gap-3 rounded-b-[14px]">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-blue-500" />
            Changes sync in real-time across staff directory & rosters.
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="md" onClick={onClose} disabled={isSaving}>
              Cancel
            </Button>
            <Button
              variant="dark"
              size="md"
              type="submit"
              isLoading={isSaving}
              loadingText="Saving Changes..."
              className="bg-blue-600 hover:bg-blue-700 text-white min-w-[120px]"
            >
              Save Job Details
            </Button>
          </div>
        </div>
      </form>
    </MasterModal>
  );
};
