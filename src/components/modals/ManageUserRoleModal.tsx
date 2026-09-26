import React, { useState, useEffect } from 'react';
import {
  X,
  ShieldAlert,
  ShieldCheck,
  Building2,
  UserCheck,
  Check,
  Lock,
  Sparkles,
  AlertTriangle,
  Info,
  Key,
  Users,
  CalendarCheck,
  Clock,
  CreditCard,
  UserPlus,
  FileCheck,
} from 'lucide-react';
import { adminService } from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';

export interface UserToManage {
  id: string;
  name: string;
  email: string;
  role: string;
  role_name?: string;
  role_id?: number;
  role_display?: string;
  status: string;
  avatar?: string;
  department?: string;
  designation?: string;
  employee_code?: string;
  custom_permissions?: Record<string, boolean> | null;
}

interface ManageUserRoleModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserToManage | null;
  onSuccess: (updatedUser: any) => void;
}

const MODULE_PERMISSIONS = [
  {
    key: 'manage_users',
    title: 'User Accounts & Provisioning',
    description: 'Create new user logins, suspend or restore system access',
    icon: Users,
    category: 'Administration',
  },
  {
    key: 'assign_roles',
    title: 'Assign Roles & Rights (RBAC)',
    description: 'Grant HR Manager, Super Admin, or Manager rights to other users',
    icon: Key,
    category: 'Administration',
  },
  {
    key: 'manage_master',
    title: 'Employee Master Dossier (8 Sec)',
    description: 'View pending master tracker, edit all 8 sections, verify dossiers',
    icon: FileCheck,
    category: 'People Ops',
  },
  {
    key: 'manage_employees',
    title: 'Staff Directory Management',
    description: 'Create, modify, and manage employee profiles and company rosters',
    icon: UserPlus,
    category: 'People Ops',
  },
  {
    key: 'approve_leaves',
    title: 'Leave Approvals & Quotas',
    description: 'Review and approve/reject employee leave requests and regularizations',
    icon: CalendarCheck,
    category: 'Operations',
  },
  {
    key: 'manage_attendance',
    title: 'Biometric Attendance & Shifts',
    description: 'Audit live attendance, manage shift rosters, and sync biometric punches',
    icon: Clock,
    category: 'Operations',
  },
  {
    key: 'manage_payroll',
    title: 'Payroll Processing & NEFT',
    description: 'Calculate monthly payroll, configure salary structures, and disburse pay',
    icon: CreditCard,
    category: 'Finance',
  },
  {
    key: 'manage_recruitment',
    title: 'Recruitment & ATS Pipeline',
    description: 'Create job postings, manage candidate resumes, and extend offer letters',
    icon: UserCheck,
    category: 'Hiring',
  },
  {
    key: 'view_audit_logs',
    title: 'Enterprise Security Audit Trail',
    description: 'Inspect immutable system event logs, IP addresses, and login history',
    icon: ShieldCheck,
    category: 'Security',
  },
];

const ROLE_OPTIONS = [
  {
    id: 'super_admin',
    name: 'Super Admin',
    roleId: 1,
    tag: 'Enterprise Root',
    tagColor: 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800',
    borderColor: 'hover:border-purple-500 peer-checked:border-purple-600 peer-checked:bg-purple-50/40 dark:peer-checked:bg-purple-950/20',
    icon: ShieldAlert,
    iconColor: 'text-purple-600 dark:text-purple-400',
    description: 'Enterprise Director access. Full unrestricted control across all corporate modules, security policies, and workspace configurations.',
    defaultPermissions: {
      manage_users: true,
      assign_roles: true,
      manage_master: true,
      manage_employees: true,
      approve_leaves: true,
      manage_attendance: true,
      manage_payroll: true,
      manage_recruitment: true,
      view_audit_logs: true,
    },
  },
  {
    id: 'hr_manager',
    name: 'HR Manager',
    roleId: 2,
    tag: 'People Ops Lead',
    tagColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    borderColor: 'hover:border-emerald-500 peer-checked:border-emerald-600 peer-checked:bg-emerald-50/40 dark:peer-checked:bg-emerald-950/20',
    icon: Users,
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    description: 'HR Operations Lead. Manage staff, master dossier tracker, leave approvals, recruitment ATS, payroll processing, and assign roles.',
    defaultPermissions: {
      manage_users: true,
      assign_roles: true,
      manage_master: true,
      manage_employees: true,
      approve_leaves: true,
      manage_attendance: true,
      manage_payroll: true,
      manage_recruitment: true,
      view_audit_logs: true,
    },
  },
  {
    id: 'department_manager',
    name: 'Department Manager',
    roleId: 3,
    tag: 'Squad Lead',
    tagColor: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800',
    borderColor: 'hover:border-blue-500 peer-checked:border-blue-600 peer-checked:bg-blue-50/40 dark:peer-checked:bg-blue-950/20',
    icon: Building2,
    iconColor: 'text-blue-600 dark:text-blue-400',
    description: 'Department Head & Squad Lead. First-line leave approvals, sprint tasks, team attendance oversight, and squad directory.',
    defaultPermissions: {
      manage_users: false,
      assign_roles: false,
      manage_master: false,
      manage_employees: false,
      approve_leaves: true,
      manage_attendance: true,
      manage_payroll: false,
      manage_recruitment: false,
      view_audit_logs: false,
    },
  },
  {
    id: 'employee',
    name: 'Employee (ESS)',
    roleId: 4,
    tag: 'Self-Service',
    tagColor: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    borderColor: 'hover:border-slate-400 peer-checked:border-slate-600 peer-checked:bg-slate-50 dark:peer-checked:bg-slate-900/50',
    icon: UserCheck,
    iconColor: 'text-slate-600 dark:text-slate-400',
    description: 'Standard employee self-service portal. Personal master dossier submission, punch attendance, view payslips, and apply for leaves.',
    defaultPermissions: {
      manage_users: false,
      assign_roles: false,
      manage_master: false,
      manage_employees: false,
      approve_leaves: false,
      manage_attendance: false,
      manage_payroll: false,
      manage_recruitment: false,
      view_audit_logs: false,
    },
  },
];

export const ManageUserRoleModal: React.FC<ManageUserRoleModalProps> = ({
  isOpen,
  onClose,
  user,
  onSuccess,
}) => {
  const { currentUser, showToast } = useHRMS();

  const [selectedRole, setSelectedRole] = useState<string>('employee');
  const [permissions, setPermissions] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sync state whenever selected user changes
  useEffect(() => {
    if (user) {
      const initialRole = user.role_name || user.role || 'employee';
      setSelectedRole(initialRole);

      // Match default permissions for role merged with any custom override
      const roleDef = ROLE_OPTIONS.find((r) => r.id === initialRole);
      const defaults = roleDef ? { ...roleDef.defaultPermissions } : {};

      if (user.custom_permissions && typeof user.custom_permissions === 'object') {
        setPermissions({ ...defaults, ...user.custom_permissions });
      } else {
        setPermissions(defaults);
      }
      setErrorMsg(null);
    }
  }, [user]);

  if (!isOpen || !user) return null;

  const isSelf = user.id === currentUser.id;
  const isTargetSuperAdmin = (user.role_name || user.role) === 'super_admin';
  const isDemotingSelfSuperAdmin = isSelf && isTargetSuperAdmin && selectedRole !== 'super_admin';

  const handleRoleChange = (roleId: string) => {
    setSelectedRole(roleId);
    const roleDef = ROLE_OPTIONS.find((r) => r.id === roleId);
    if (roleDef) {
      setPermissions({ ...roleDef.defaultPermissions });
    }
  };

  const handleTogglePermission = (key: string) => {
    setPermissions((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleApplyPreset = (type: 'default' | 'all' | 'none') => {
    if (type === 'default') {
      const roleDef = ROLE_OPTIONS.find((r) => r.id === selectedRole);
      if (roleDef) setPermissions({ ...roleDef.defaultPermissions });
    } else if (type === 'all') {
      const all: Record<string, boolean> = {};
      MODULE_PERMISSIONS.forEach((m) => {
        all[m.key] = true;
      });
      setPermissions(all);
    } else if (type === 'none') {
      const none: Record<string, boolean> = {};
      MODULE_PERMISSIONS.forEach((m) => {
        none[m.key] = false;
      });
      setPermissions(none);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDemotingSelfSuperAdmin) {
      setErrorMsg('You cannot remove your own Super Admin access');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await adminService.updateUserRole(user.id, {
        role_name: selectedRole,
        permissions,
      });

      if (res.success) {
        showToast(`Permissions and role updated successfully for ${user.name}`);
        onSuccess(res.data);
        onClose();
      } else {
        setErrorMsg(res.message || 'Failed to update user permissions');
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || err.message || 'Server error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedRoleDef = ROLE_OPTIONS.find((r) => r.id === selectedRole);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200 overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-white dark:bg-[#1E1E20] rounded-3xl shadow-2xl border border-slate-200 dark:border-white/10 overflow-hidden my-8 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 dark:border-white/10 flex items-center justify-between bg-slate-50/70 dark:bg-white/[0.02]">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                User Access & Permissions (RBAC)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Assign administrative security roles, HR rights, and granular module permissions
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Target User Banner */}
        <div className="px-6 py-3.5 bg-slate-100/60 dark:bg-white/[0.04] border-b border-slate-200/60 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <img
              src={
                user.avatar ||
                'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'
              }
              alt={user.name}
              className="w-10 h-10 rounded-2xl object-cover ring-2 ring-white dark:ring-white/10 shadow-xs"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900 dark:text-white text-sm">{user.name}</span>
                {user.employee_code && (
                  <span className="px-2 py-0.5 rounded-md font-mono text-[10px] font-bold bg-white dark:bg-white/10 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10">
                    {user.employee_code}
                  </span>
                )}
              </div>
              <p className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">{user.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-400">Current Role:</span>
            <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wide bg-slate-200 dark:bg-white/10 text-slate-800 dark:text-slate-200">
              {user.role_display || user.role_name || user.role}
            </span>
          </div>
        </div>

        {/* Scrollable Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2.5 font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {isDemotingSelfSuperAdmin && (
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2.5">
              <Lock className="w-4 h-4 shrink-0" />
              <span>You cannot revoke your own Super Admin access to avoid platform lockout.</span>
            </div>
          )}

          {/* Section 1: Security Role Selection */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-emerald-500" /> 1. Select Primary Security Role
              </h3>
              <span className="text-[11px] text-slate-400">Determines default permissions & navigation</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {ROLE_OPTIONS.map((role) => {
                const Icon = role.icon;
                const isSelected = selectedRole === role.id;

                return (
                  <label
                    key={role.id}
                    onClick={() => handleRoleChange(role.id)}
                    className={`relative flex flex-col justify-between p-4 rounded-2xl border-2 transition-all cursor-pointer ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20 shadow-xs ring-1 ring-emerald-500/30'
                        : 'border-slate-200/80 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20 bg-slate-50/50 dark:bg-white/[0.02]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            isSelected ? 'bg-emerald-500 text-white' : 'bg-slate-200/80 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                              {role.name}
                            </span>
                          </div>
                          <span
                            className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-md border mt-0.5 ${role.tagColor}`}
                          >
                            {role.tag}
                          </span>
                        </div>
                      </div>

                      <div
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-emerald-500 border-emerald-500 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed mt-1">
                      {role.description}
                    </p>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Section 2: Granular Capabilities & Module Permissions */}
          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-500" /> 2. Granular Module Capabilities
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Fine-tune functional authorities or grant specific operational overrides
                </p>
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => handleApplyPreset('default')}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-700 dark:text-slate-300 text-[11px] font-semibold transition-colors cursor-pointer"
                >
                  Reset Defaults
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyPreset('all')}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-700 dark:text-slate-300 text-[11px] font-semibold transition-colors cursor-pointer"
                >
                  Grant All
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyPreset('none')}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-700 dark:text-slate-300 text-[11px] font-semibold transition-colors cursor-pointer"
                >
                  Clear All
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {MODULE_PERMISSIONS.map((perm) => {
                const Icon = perm.icon;
                const isChecked = !!permissions[perm.key];

                return (
                  <div
                    key={perm.key}
                    onClick={() => handleTogglePermission(perm.key)}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                      isChecked
                        ? 'border-emerald-500/50 bg-emerald-50/30 dark:bg-emerald-950/20 text-slate-900 dark:text-white'
                        : 'border-slate-200/80 dark:border-white/10 bg-white dark:bg-white/[0.01] text-slate-500 dark:text-slate-400 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 mt-0.5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        isChecked
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-white/10'
                      }`}
                    >
                      {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${isChecked ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`} />
                        <span className="font-bold text-xs truncate leading-snug">{perm.title}</span>
                      </div>
                      <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 leading-tight">
                        {perm.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Operational Impact Notice */}
          <div className="p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900 text-xs text-blue-900 dark:text-blue-300 flex items-start gap-3">
            <Info className="w-4 h-4 shrink-0 text-blue-600 dark:text-blue-400 mt-0.5" />
            <div className="leading-relaxed">
              <span className="font-bold">Privilege Impact: </span>
              Assigning <span className="font-extrabold text-blue-800 dark:text-blue-200">{selectedRoleDef?.name}</span> to{' '}
              <span className="font-bold">{user.name}</span> will take effect immediately across all active sessions and REST API endpoints.
            </div>
          </div>
        </form>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-100 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.02] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting || isDemotingSelfSuperAdmin}
              className="px-5 py-2.5 rounded-xl text-xs font-black text-white bg-emerald-600 hover:bg-emerald-500 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-emerald-600/20 transition-all flex items-center gap-2 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Applying Permissions...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Save & Apply Rights</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
