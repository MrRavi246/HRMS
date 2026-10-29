import React, { useState, useEffect } from 'react';
import {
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
  RefreshCw,
} from 'lucide-react';
import { adminService } from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';
import { MasterModal } from '../common/MasterModal';
import { Avatar } from '../common/Avatar';
import { getDiffPayload } from '../../utils/partialUpdate';
import { cn } from '@/lib/utils';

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
    icon: ShieldAlert,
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
    icon: Users,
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
    icon: Building2,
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
    tagColor: 'bg-[#F4F3ED] text-[#4F525B] dark:bg-[#1A1C22] dark:text-zinc-300 border-[#E5E3DC] dark:border-[#282A33]',
    icon: UserCheck,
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
  const [originalSnapshot, setOriginalSnapshot] = useState<{ role: string; permissions: Record<string, boolean> } | null>(null);
  const [isLoadingRecord, setIsLoadingRecord] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    if (user && isOpen) {
      const initialRole = user.role_name || user.role || 'employee';
      setSelectedRole(initialRole);

      const roleDef = ROLE_OPTIONS.find((r) => r.id === initialRole);
      const defaults = roleDef ? { ...roleDef.defaultPermissions } : {};

      const initialPerms =
        user.custom_permissions && typeof user.custom_permissions === 'object'
          ? { ...defaults, ...user.custom_permissions }
          : defaults;

      setPermissions(initialPerms);
      setOriginalSnapshot({ role: initialRole, permissions: initialPerms });
      setErrorMsg(null);
      setIsLoadingRecord(true);

      // Automatically fetch fresh user record from DB
      adminService
        .getUsers()
        .then((res) => {
          if (!isMounted) return;
          if (res.success && Array.isArray(res.data)) {
            const freshUser = res.data.find(
              (u: any) => u.id === user.id || u.email?.toLowerCase() === user.email?.toLowerCase()
            );
            if (freshUser) {
              const freshRole = freshUser.role_name || freshUser.role || 'employee';
              const freshRoleDef = ROLE_OPTIONS.find((r) => r.id === freshRole);
              const freshDefaults = freshRoleDef ? { ...freshRoleDef.defaultPermissions } : {};
              const freshPerms =
                freshUser.custom_permissions && typeof freshUser.custom_permissions === 'object'
                  ? { ...freshDefaults, ...freshUser.custom_permissions }
                  : freshDefaults;

              setSelectedRole(freshRole);
              setPermissions(freshPerms);
              setOriginalSnapshot({ role: freshRole, permissions: freshPerms });
            }
          }
        })
        .catch((err) => {
          console.warn('Failed to refresh user permissions from database:', err);
        })
        .finally(() => {
          if (isMounted) setIsLoadingRecord(false);
        });
    }

    return () => {
      isMounted = false;
    };
  }, [user, isOpen]);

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
    } else {
      const none: Record<string, boolean> = {};
      MODULE_PERMISSIONS.forEach((m) => {
        none[m.key] = false;
      });
      setPermissions(none);
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isDemotingSelfSuperAdmin) {
      setErrorMsg('You cannot remove your own Super Admin access');
      return;
    }

    // Check dirty diff against original snapshot
    const orig = originalSnapshot || { role: '', permissions: {} };
    const diff = getDiffPayload(orig, { role: selectedRole, permissions });

    if (Object.keys(diff).length === 0) {
      showToast('No role or permission changes detected.');
      onClose();
      return;
    }

    const payload: { role_name?: string; permissions?: Record<string, boolean> } = {};
    if ('role' in diff) {
      payload.role_name = selectedRole;
    }
    if ('permissions' in diff) {
      payload.permissions = permissions;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await adminService.updateUserRole(user.id, payload);

      if (res.success) {
        showToast(`Permissions and role updated successfully for ${user.name}`);
        setOriginalSnapshot({ role: selectedRole, permissions });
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
    <MasterModal
      isOpen={isOpen}
      onClose={onClose}
      width="xl"
      leadIcon={
        <div className="w-10 h-10 rounded-[8px] bg-[#EDECE4] dark:bg-[#1F2128] text-[#18191E] dark:text-[#F3F3F5] border border-[#E5E3DC] dark:border-[#282A33] flex items-center justify-center">
          <ShieldCheck className="w-5 h-5 text-[#24262E] dark:text-[#E2E4EC]" />
        </div>
      }
      title="User Access & Permissions (RBAC)"
      description="Assign administrative security roles, HR rights, and granular module permissions"
      footerLeft={
        <span className="text-xs text-[#6E7079] dark:text-[#9DA0AB]">
          Assigned to: <strong className="text-[#18191E] dark:text-white">{user.name}</strong> ({selectedRoleDef?.name})
        </span>
      }
      footerRight={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="h-10 px-4 text-xs font-semibold rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] bg-[#FAF9F5] dark:bg-[#1C1D22] text-[#18191E] dark:text-zinc-200 hover:bg-[#ECEAE2] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => handleSubmit()}
            disabled={isSubmitting || isDemotingSelfSuperAdmin}
            className="h-10 px-5 rounded-[8px] text-xs font-semibold text-white bg-[#18191E] hover:bg-[#2A2B33] disabled:opacity-50 transition-colors flex items-center gap-2 cursor-pointer shadow-xs"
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
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5 text-xs">
        {isLoadingRecord && (
          <div className="flex items-center gap-2 p-2.5 rounded-[8px] bg-amber-50 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/40 text-amber-700 dark:text-amber-300 text-xs animate-pulse">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>Fetching latest permissions from database...</span>
          </div>
        )}
        {/* User Identity Banner */}
        <div className="p-3.5 bg-[#F4F3ED] dark:bg-[#1A1C22] rounded-[10px] border border-[#E5E3DC] dark:border-[#282A33] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <Avatar
              src={user.avatar}
              name={user.name}
              className="w-10 h-10 rounded-full ring-1 ring-[#E5E3DC]"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#18191E] dark:text-white text-sm">{user.name}</span>
                {user.employee_code && (
                  <span className="px-2 py-0.5 rounded-[4px] font-mono text-[10px] font-bold bg-white dark:bg-[#121316] text-[#4F525B] dark:text-zinc-300 border border-[#E5E3DC] dark:border-[#282A33]">
                    {user.employee_code}
                  </span>
                )}
              </div>
              <p className="text-[#6E7079] dark:text-[#9DA0AB] font-mono text-[11px] mt-0.5">{user.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-[#6E7079] dark:text-[#9DA0AB]">Current Role:</span>
            <span className="px-2.5 py-1 rounded-[6px] text-[11px] font-bold uppercase tracking-wide bg-white dark:bg-[#121316] border border-[#E5E3DC] dark:border-[#282A33] text-[#18191E] dark:text-zinc-200">
              {user.role_display || user.role_name || user.role}
            </span>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-[8px] bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs flex items-center gap-2.5 font-medium">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {isDemotingSelfSuperAdmin && (
          <div className="p-3 rounded-[8px] bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2.5">
            <Lock className="w-4 h-4 shrink-0" />
            <span>You cannot revoke your own Super Admin access to avoid platform lockout.</span>
          </div>
        )}

        {/* Section 1: Security Role Selection */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#6E7079] dark:text-[#9DA0AB] flex items-center gap-1.5">
              <Key className="w-3.5 h-3.5 text-[#18191E] dark:text-zinc-300" /> 1. Select Primary Security Role
            </h3>
            <span className="text-[11px] text-[#8A8C94]">Determines default permissions & navigation</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {ROLE_OPTIONS.map((role) => {
              const Icon = role.icon;
              const isSelected = selectedRole === role.id;

              return (
                <div
                  key={role.id}
                  onClick={() => handleRoleChange(role.id)}
                  className={cn(
                    'relative flex flex-col justify-between p-3.5 rounded-[10px] border transition-all cursor-pointer',
                    isSelected
                      ? 'border-[#18191E] dark:border-white bg-[#FAF9F5] dark:bg-[#1A1C22] shadow-xs'
                      : 'border-[#E5E3DC] dark:border-[#282A33] hover:border-[#DCD9D0] bg-white dark:bg-[#16171B]'
                  )}
                >
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={cn(
                          'w-9 h-9 rounded-[8px] flex items-center justify-center shrink-0 border',
                          isSelected
                            ? 'bg-[#18191E] text-white border-[#18191E]'
                            : 'bg-[#EDECE4] dark:bg-[#252731] text-[#4F525B] dark:text-zinc-300 border-[#E5E3DC] dark:border-[#282A33]'
                        )}
                      >
                        <Icon className="w-4.5 h-4.5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-[#18191E] dark:text-white">
                            {role.name}
                          </span>
                        </div>
                        <span
                          className={cn(
                            'inline-block text-[10px] font-bold px-2 py-0.5 rounded-[4px] border mt-0.5',
                            role.tagColor
                          )}
                        >
                          {role.tag}
                        </span>
                      </div>
                    </div>

                    <div
                      className={cn(
                        'w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors',
                        isSelected
                          ? 'bg-[#18191E] border-[#18191E] text-white'
                          : 'border-[#DCD9D0] dark:border-zinc-700'
                      )}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                  </div>

                  <p className="text-[11px] text-[#6E7079] dark:text-[#9DA0AB] leading-relaxed mt-1">
                    {role.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Section 2: Granular Module Capabilities */}
        <div className="space-y-3 pt-3 border-t border-[#E5E3DC] dark:border-[#282A33]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#6E7079] dark:text-[#9DA0AB] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#18191E] dark:text-zinc-300" /> 2. Granular Module Capabilities
              </h3>
              <p className="text-[11px] text-[#8A8C94] mt-0.5">
                Fine-tune functional authorities or grant specific operational overrides
              </p>
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => handleApplyPreset('default')}
                className="h-7 px-2.5 rounded-[6px] bg-white dark:bg-[#16171B] hover:bg-[#FAF9F5] border border-[#E5E3DC] dark:border-[#282A33] text-[#18191E] dark:text-zinc-300 text-[11px] font-semibold transition-colors cursor-pointer"
              >
                Reset Defaults
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset('all')}
                className="h-7 px-2.5 rounded-[6px] bg-white dark:bg-[#16171B] hover:bg-[#FAF9F5] border border-[#E5E3DC] dark:border-[#282A33] text-[#18191E] dark:text-zinc-300 text-[11px] font-semibold transition-colors cursor-pointer"
              >
                Grant All
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset('none')}
                className="h-7 px-2.5 rounded-[6px] bg-white dark:bg-[#16171B] hover:bg-[#FAF9F5] border border-[#E5E3DC] dark:border-[#282A33] text-[#18191E] dark:text-zinc-300 text-[11px] font-semibold transition-colors cursor-pointer"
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
                  className={cn(
                    'p-3 rounded-[8px] border transition-all cursor-pointer flex items-start gap-2.5',
                    isChecked
                      ? 'border-[#18191E] dark:border-white bg-[#FAF9F5] dark:bg-[#1A1C22] text-[#18191E] dark:text-white'
                      : 'border-[#E5E3DC] dark:border-[#282A33] bg-white dark:bg-[#16171B] text-[#6E7079] dark:text-[#9DA0AB]'
                  )}
                >
                  <div
                    className={cn(
                      'w-4 h-4 mt-0.5 rounded-[4px] border flex items-center justify-center shrink-0 transition-colors',
                      isChecked
                        ? 'bg-[#18191E] border-[#18191E] text-white'
                        : 'border-[#DCD9D0] dark:border-zinc-700 bg-white dark:bg-[#16171B]'
                    )}
                  >
                    {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Icon className={cn('w-3.5 h-3.5 shrink-0', isChecked ? 'text-[#18191E] dark:text-white' : 'text-[#8A8C94]')} />
                      <span className="font-bold text-xs truncate leading-snug">{perm.title}</span>
                    </div>
                    <p className="text-[10px] text-[#8A8C94] mt-0.5 leading-tight">
                      {perm.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Operational Impact Notice */}
        <div className="p-3.5 rounded-[8px] bg-[#F4F3ED] dark:bg-[#1A1C22] border border-[#E5E3DC] dark:border-[#282A33] text-xs text-[#4F525B] dark:text-zinc-300 flex items-start gap-2.5">
          <Info className="w-4 h-4 shrink-0 text-[#18191E] dark:text-zinc-300 mt-0.5" />
          <div className="leading-relaxed">
            <span className="font-bold text-[#18191E] dark:text-white">Privilege Impact: </span>
            Assigning <span className="font-semibold text-[#18191E] dark:text-white">{selectedRoleDef?.name}</span> to{' '}
            <span className="font-bold text-[#18191E] dark:text-white">{user.name}</span> will take effect immediately across all active sessions and REST API endpoints.
          </div>
        </div>
      </form>
    </MasterModal>
  );
};
