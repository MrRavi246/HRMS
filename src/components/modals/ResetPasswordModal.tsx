import React, { useState, useEffect } from 'react';
import { MasterModal } from '../common/MasterModal';
import { BackendEmployee } from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';
import {
  Key,
  Lock,
  Eye,
  EyeOff,
  Copy,
  Check,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  User,
  Mail,
  CheckCircle2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface ResetPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: BackendEmployee | null;
  onSuccess?: (newPassword: string) => void;
}

export const ResetPasswordModal: React.FC<ResetPasswordModalProps> = ({
  isOpen,
  onClose,
  employee,
  onSuccess,
}) => {
  const { resetEmployeePassword, showToast } = useHRMS();

  const [newPassword, setNewPassword] = useState('Employee@2026');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [successInfo, setSuccessInfo] = useState<{ password: string } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setNewPassword('Employee@2026');
      setShowPassword(false);
      setIsSubmitting(false);
      setCopied(false);
      setSuccessInfo(null);
      setErrorMessage(null);
    }
  }, [isOpen, employee?.id]);

  if (!isOpen || !employee) return null;

  const generateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
    let res = 'Cmk@';
    for (let i = 0; i < 4; i++) {
      res += Math.floor(Math.random() * 10);
    }
    const special = ['!', '@', '#', '$', '%', '&', '*'][Math.floor(Math.random() * 7)];
    res += special;
    setNewPassword(res);
    setSuccessInfo(null);
    setErrorMessage(null);
  };

  const handleCopy = () => {
    const textToCopy = successInfo ? successInfo.password : newPassword;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    showToast('Password copied to clipboard!');
    setTimeout(() => setCopied(false), 2500);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newPassword || newPassword.trim().length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const targetId = employee.id || employee.employee_code;
      const res = await resetEmployeePassword(targetId, newPassword.trim());
      if (res.success) {
        const finalPass = res.temporaryPassword || newPassword.trim();
        setSuccessInfo({ password: finalPass });
        if (onSuccess) onSuccess(finalPass);
      } else {
        setErrorMessage(res.message || 'Failed to reset password.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'An unexpected error occurred while resetting password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <MasterModal
      isOpen={isOpen}
      onClose={onClose}
      width="md"
      leadIcon={
        <div className="w-10 h-10 rounded-[8px] bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 flex items-center justify-center">
          <Key className="w-5 h-5 text-amber-600 dark:text-amber-400" />
        </div>
      }
      title="Reset Employee Password"
      description={`Set a new temporary or permanent credential for ${employee.name} (${employee.employee_code || 'EMP'})`}
      footerLeft={
        <span className="text-xs text-[#6E7079] dark:text-[#9DA0AB]">
          Identity: <strong className="text-[#18191E] dark:text-white font-mono">{employee.employee_code}</strong>
        </span>
      }
      footerRight={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="h-9 px-4 text-xs font-semibold rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] bg-[#FAF9F5] dark:bg-[#1C1D22] text-[#18191E] dark:text-zinc-200 hover:bg-[#ECEAE2] transition-colors cursor-pointer"
          >
            {successInfo ? 'Close' : 'Cancel'}
          </button>
          {!successInfo && (
            <button
              type="button"
              onClick={() => handleSubmit()}
              disabled={isSubmitting || newPassword.trim().length < 6}
              className="h-9 px-4 rounded-[8px] bg-[#18191E] hover:bg-[#2A2B33] dark:bg-amber-500 dark:hover:bg-amber-400 dark:text-slate-950 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <Key className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Resetting...' : 'Reset Password'}</span>
            </button>
          )}
        </>
      }
    >
      <div className="space-y-4 text-xs">
        {/* Employee Summary Card */}
        <div className="p-3.5 rounded-[10px] bg-[#F4F3ED] dark:bg-[#1A1C22] border border-[#E5E3DC] dark:border-[#282A33] flex items-center gap-3">
          <img
            src={employee.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'}
            alt={employee.name}
            className="w-11 h-11 rounded-lg object-cover border border-[#E5E3DC] dark:border-[#282A33] bg-white shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h4 className="font-bold text-[#18191E] dark:text-white truncate">{employee.name}</h4>
              <span className="text-[10px] font-mono font-bold bg-white dark:bg-[#121316] px-1.5 py-0.2 rounded border border-[#E5E3DC] dark:border-[#282A33] text-[#4F525B] dark:text-zinc-300">
                #{employee.employee_code}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-[#6E7079] dark:text-zinc-400">
              <span>{employee.designation || 'Staff'}</span>
              <span>•</span>
              <span>{employee.department || 'CMK India'}</span>
            </div>
            <p className="text-[11px] text-[#6E7079] dark:text-zinc-400 flex items-center gap-1 mt-0.5 font-mono truncate">
              <Mail className="w-3 h-3 shrink-0" />
              {employee.email}
            </p>
          </div>
        </div>

        {/* Success Confirmation Banner */}
        {successInfo ? (
          <div className="p-4 rounded-[10px] bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h5 className="font-bold text-emerald-900 dark:text-emerald-200 text-sm">
                  Password Reset Successfully!
                </h5>
                <p className="text-emerald-700 dark:text-emerald-300 text-xs mt-0.5">
                  The employee's login credentials have been updated in the system. Share this new credential with {employee.name}:
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 p-3 bg-white dark:bg-black/30 rounded-lg border border-emerald-200 dark:border-emerald-800/80 font-mono text-sm">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[#6E7079] dark:text-zinc-400 text-xs">New Password:</span>
                <strong className="text-slate-900 dark:text-white font-bold tracking-wider">{successInfo.password}</strong>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="h-7 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-sans text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
              ✓ Ready for immediate login on Web Portal and Mobile Attendance App.
            </p>
          </div>
        ) : (
          /* Form for setting new password */
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {errorMessage && (
              <div className="p-3 rounded-[8px] bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[#18191E] dark:text-zinc-200">
                  New Password <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setNewPassword('Employee@2026')}
                    className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Default (Employee@2026)
                  </button>
                  <span className="text-zinc-400 text-[10px]">•</span>
                  <button
                    type="button"
                    onClick={generateRandomPassword}
                    className="text-[11px] font-semibold text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    Generate Random
                  </button>
                </div>
              </div>

              <div className="relative">
                <Lock className="w-4 h-4 text-[#8A8C94] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setErrorMessage(null);
                  }}
                  placeholder="Enter new password (min. 6 characters)"
                  className="w-full bg-white dark:bg-[#16171B] text-xs font-mono pl-9 pr-20 h-10 rounded-[8px] border border-[#DCD9D0] dark:border-[#282A33] focus:border-[#18191E] dark:focus:border-amber-400 outline-none transition-colors"
                />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="p-1 rounded text-[#8A8C94] hover:text-[#18191E] dark:hover:text-white transition-colors cursor-pointer"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="p-1 rounded text-[#8A8C94] hover:text-[#18191E] dark:hover:text-white transition-colors cursor-pointer"
                    title="Copy password"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-[#6E7079] dark:text-zinc-400 mt-1.5">
                Must be at least 6 characters. Standard organization password is <code className="bg-slate-100 dark:bg-slate-800 px-1 py-0.2 rounded font-mono">Employee@2026</code>.
              </p>
            </div>

            {/* Security notice */}
            <div className="p-3 rounded-[8px] bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 flex items-start gap-2">
              <Key className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
              <span>
                Resetting will immediately update this employee's credentials. They will use their work email or employee code (<strong>{employee.employee_code}</strong>) with this new password to sign in.
              </span>
            </div>
          </form>
        )}
      </div>
    </MasterModal>
  );
};
