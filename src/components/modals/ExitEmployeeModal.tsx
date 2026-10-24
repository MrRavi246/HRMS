import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  Calendar,
  Clock,
  ShieldAlert,
  UserX,
  FileText,
  AlertOctagon,
  Lock,
  Archive,
  Sparkles,
} from 'lucide-react';
import { useHRMS } from '../../context/HRMSContext';
import { MasterModal } from '../common/MasterModal';
import { Avatar } from '../common/Avatar';
import { cn } from '@/lib/utils';
import { Checkbox } from '@/components/ui/checkbox';
import { LetterWizardModal } from './LetterWizardModal';

const RESIGNATION_PRESETS = [
  'Better career advancement & external opportunity',
  'Personal relocation / family commitments',
  'Pursuing higher education / overseas studies',
  'Health & wellness / personal sabbatical',
  'Starting an independent venture / entrepreneurship',
  'Mutual separation agreement',
];

const TERMINATION_GROUNDS = [
  'Consistent performance shortfall / Unsatisfactory probation',
  'Gross misconduct & company policy violation',
  'Prolonged unauthorized absence (Absconding)',
  'Operational restructuring / Role redundancy',
  'Breach of corporate code of conduct or confidentiality',
  'Contract conclusion / Project completion',
];

const NOTICE_PERIOD_OPTIONS = [
  { label: '30 Days Standard Notice', value: '30 Days Notice', days: 30 },
  { label: '60 Days Managerial Notice', value: '60 Days Notice', days: 60 },
  { label: '15 Days Probation Notice', value: '15 Days Notice', days: 15 },
  { label: 'Immediate Exit (Notice Waived)', value: 'Immediate Exit / Notice Waived', days: 0 },
  { label: 'Serving Notice Period', value: 'Serving Notice', days: 30 },
];

export const ExitEmployeeModal: React.FC = () => {
  const { modalState, closeExitEmployeeModal, processEmployeeExit, employees } = useHRMS();
  const initialEmp = modalState.exitEmployee;
  const [selectedEmpId, setSelectedEmpId] = useState<string>(initialEmp?.id || '');

  const activeEmployee = (employees && employees.find((e) => e.id === selectedEmpId)) || initialEmp;

  const [exitType, setExitType] = useState<'resignation' | 'termination'>('resignation');
  const [selectedNotice, setSelectedNotice] = useState<string>('30 Days Notice');
  const [lastWorkingDate, setLastWorkingDate] = useState<string>('');
  const [remarks, setRemarks] = useState<string>('');
  const [terminationGround, setTerminationGround] = useState<string>(TERMINATION_GROUNDS[0]);
  const [confirmed, setConfirmed] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isLetterModalOpen, setIsLetterModalOpen] = useState<boolean>(false);

  useEffect(() => {
    if (initialEmp) {
      setSelectedEmpId(initialEmp.id);
    }
  }, [initialEmp]);

  useEffect(() => {
    if (activeEmployee) {
      setExitType('resignation');
      setSelectedNotice('30 Days Notice');
      
      const target = new Date();
      target.setDate(target.getDate() + 30);
      setLastWorkingDate(target.toISOString().split('T')[0]);

      setRemarks('');
      setTerminationGround(TERMINATION_GROUNDS[0]);
      setConfirmed(false);
      setError(null);
      setIsSubmitting(false);
    }
  }, [selectedEmpId]);

  const handleNoticeChange = (optionValue: string, days: number) => {
    setSelectedNotice(optionValue);
    const target = new Date();
    target.setDate(target.getDate() + days);
    setLastWorkingDate(target.toISOString().split('T')[0]);
  };

  const handleExitTypeChange = (type: 'resignation' | 'termination') => {
    setExitType(type);
    setError(null);
    if (type === 'termination') {
      setSelectedNotice('Immediate Termination');
      setLastWorkingDate(new Date().toISOString().split('T')[0]);
    } else {
      handleNoticeChange('30 Days Notice', 30);
    }
  };

  if (!activeEmployee) return null;

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);

    const trimmedRemarks = remarks.trim();
    if (!trimmedRemarks) {
      setError('Please provide exit remarks / explanation for this employee separation.');
      return;
    }

    if (!confirmed) {
      setError('Please confirm that you understand this action revokes enterprise access for web and mobile app.');
      return;
    }

    const finalRemarks =
      exitType === 'termination'
        ? `[Ground: ${terminationGround}] ${trimmedRemarks}`
        : trimmedRemarks;

    setIsSubmitting(true);
    try {
      await processEmployeeExit(activeEmployee.id, {
        exitType,
        remarks: finalRemarks,
        noticePeriod: selectedNotice,
        lastWorkingDate: lastWorkingDate || new Date().toISOString().split('T')[0],
      });
      if (exitType === 'termination') {
        setIsLetterModalOpen(true);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to process employee exit');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <MasterModal
        isOpen={!!activeEmployee && !isLetterModalOpen}
        onClose={closeExitEmployeeModal}
        width="lg"
        leadIcon={
          <div
            className={cn(
              'w-10 h-10 rounded-[8px] flex items-center justify-center border',
              exitType === 'termination'
                ? 'bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 border-red-200 dark:border-red-900/60'
                : 'bg-[#EDECE4] dark:bg-[#1F2128] text-[#18191E] dark:text-[#F3F3F5] border-[#E5E3DC] dark:border-[#282A33]'
            )}
          >
            <UserX className="w-5 h-5" />
          </div>
        }
        title="Employee Separation & Exit Processing"
        description={`Offboard ${activeEmployee.name} and manage system credential revocation`}
        footerLeft={
          <span className="text-xs text-[#6E7079] dark:text-[#9DA0AB]">
            Status: <strong className="text-[#18191E] dark:text-white capitalize">{activeEmployee.status || 'Active'}</strong>
          </span>
        }
        footerRight={
          <>
            <button
              type="button"
              onClick={closeExitEmployeeModal}
              disabled={isSubmitting}
              className="h-10 px-4 text-xs font-semibold rounded-[8px] border border-[#E5E3DC] dark:border-[#282A33] bg-[#FAF9F5] dark:bg-[#1C1D22] text-[#18191E] dark:text-zinc-200 hover:bg-[#ECEAE2] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            {exitType === 'termination' && (
              <button
                type="button"
                onClick={() => setIsLetterModalOpen(true)}
                className="h-10 px-3.5 text-xs font-semibold rounded-[8px] border border-red-200 dark:border-red-900 bg-red-50 hover:bg-red-100 text-red-700 dark:text-red-300 transition-colors flex items-center gap-1.5 cursor-pointer"
                title="Preview and generate official Termination Letter"
              >
                <FileText className="w-3.5 h-3.5 text-red-600" />
                <span>Termination Letter</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleSubmit()}
              disabled={isSubmitting}
              className={cn(
                'h-10 px-5 text-xs font-semibold rounded-[8px] text-white transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer',
                exitType === 'termination'
                  ? 'bg-[#A31D1D] hover:bg-[#851616]'
                  : 'bg-[#18191E] hover:bg-[#2A2B33]'
              )}
            >
              <UserX className="w-3.5 h-3.5" />
              <span>
                {isSubmitting
                  ? 'Processing Separation...'
                  : exitType === 'termination'
                  ? 'Confirm Termination & Revoke Access'
                  : 'Confirm Resignation & Revoke Access'}
              </span>
            </button>
          </>
        }
      >
      <form onSubmit={handleSubmit} className="space-y-4.5 text-xs">
        {/* Switch / Select Employee */}
        {employees && employees.length > 1 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-[8px] bg-[#F4F3ED] dark:bg-[#1A1C22] border border-[#E5E3DC] dark:border-[#282A33]">
            <span className="text-[11px] font-bold text-[#6E7079] dark:text-[#9DA0AB]">
              Select Separating Employee:
            </span>
            <select
              value={activeEmployee.id}
              onChange={(e) => setSelectedEmpId(e.target.value)}
              className="bg-white dark:bg-[#16171B] text-xs font-semibold px-3 h-8 rounded-[6px] border border-[#DCD9D0] dark:border-[#282A33] text-[#18191E] dark:text-zinc-100 outline-none w-full sm:w-auto"
            >
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} ({e.employee_code}) - {e.department} [{e.status || 'active'}]
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Employee Summary Card */}
        <div className="p-3.5 bg-white dark:bg-[#16171B] rounded-[10px] border border-[#E5E3DC] dark:border-[#282A33] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar
              src={activeEmployee.avatar}
              name={activeEmployee.name}
              className="w-10 h-10 rounded-full ring-1 ring-[#E5E3DC] shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-sm text-[#18191E] dark:text-white truncate">{activeEmployee.name}</h4>
                <span className="font-mono text-[10px] font-bold bg-[#FAF9F5] dark:bg-[#252731] px-1.5 py-0.5 rounded border border-[#E5E3DC] dark:border-[#282A33] text-[#6E7079] dark:text-zinc-300">
                  {activeEmployee.employee_code}
                </span>
              </div>
              <p className="text-[11px] text-[#6E7079] dark:text-[#9DA0AB] truncate mt-0.5">
                {activeEmployee.designation} • {activeEmployee.department} • {activeEmployee.branch}
              </p>
            </div>
          </div>

          <div className="text-right shrink-0">
            <span
              className={cn(
                'px-2.5 py-1 rounded-[6px] text-[10px] font-bold uppercase tracking-wider border',
                activeEmployee.status === 'terminated' || activeEmployee.status === 'resigned'
                  ? 'bg-red-50 text-red-700 border-red-200'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              )}
            >
              {activeEmployee.status || 'Active'}
            </span>
          </div>
        </div>

        {/* Exit Mode Selector */}
        <div>
          <label className="block text-xs font-semibold text-[#18191E] dark:text-zinc-200 mb-2">
            Select Separation Type *
          </label>
          <div className="grid grid-cols-2 gap-3">
            {/* Resignation Option */}
            <button
              type="button"
              onClick={() => handleExitTypeChange('resignation')}
              className={cn(
                'p-3.5 rounded-[10px] border text-left transition-all cursor-pointer',
                exitType === 'resignation'
                  ? 'bg-[#FAF9F5] border-[#18191E] dark:border-white shadow-xs'
                  : 'bg-white dark:bg-[#16171B] border-[#E5E3DC] dark:border-[#282A33] hover:bg-[#FAF9F5]'
              )}
            >
              <div className="flex items-center gap-2 mb-1">
                <div
                  className={cn(
                    'w-6 h-6 rounded-[6px] flex items-center justify-center',
                    exitType === 'resignation'
                      ? 'bg-[#18191E] text-white'
                      : 'bg-[#EDECE4] text-[#6E7079]'
                  )}
                >
                  <FileText className="w-3.5 h-3.5" />
                </div>
                <span className="font-bold text-xs text-[#18191E] dark:text-white">Resignation</span>
              </div>
              <p className="text-[11px] text-[#6E7079] dark:text-[#9DA0AB] leading-relaxed">
                Voluntary exit submitted by employee. Record notice period & handover.
              </p>
            </button>

            {/* Termination Option */}
            <button
              type="button"
              onClick={() => handleExitTypeChange('termination')}
              className={cn(
                'p-3.5 rounded-[10px] border text-left transition-all cursor-pointer',
                exitType === 'termination'
                  ? 'bg-red-50/50 dark:bg-red-950/30 border-[#A31D1D] shadow-xs'
                  : 'bg-white dark:bg-[#16171B] border-[#E5E3DC] dark:border-[#282A33] hover:bg-red-50/30'
              )}
            >
              <div className="flex items-center gap-2 mb-1">
                <div
                  className={cn(
                    'w-6 h-6 rounded-[6px] flex items-center justify-center',
                    exitType === 'termination'
                      ? 'bg-[#A31D1D] text-white'
                      : 'bg-[#EDECE4] text-[#6E7079]'
                  )}
                >
                  <AlertOctagon className="w-3.5 h-3.5" />
                </div>
                <span className="font-bold text-xs text-[#A31D1D] dark:text-red-400">
                  Termination
                </span>
              </div>
              <p className="text-[11px] text-[#6E7079] dark:text-[#9DA0AB] leading-relaxed">
                Involuntary separation by management. Record justification & grounds.
              </p>
            </button>
          </div>
        </div>

        {/* Dynamic Fields for Resignation */}
        {exitType === 'resignation' && (
          <div className="p-3.5 bg-[#F4F3ED] dark:bg-[#1A1C22] rounded-[10px] border border-[#E5E3DC] dark:border-[#282A33] space-y-3">
            <h5 className="font-bold text-xs text-[#18191E] dark:text-white flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#6E7079]" />
              <span>Notice Period & Relieving Details</span>
            </h5>

            {/* Quick Notice Period Selector */}
            <div>
              <label className="block text-[11px] font-semibold text-[#6E7079] dark:text-[#9DA0AB] mb-1.5">
                Notice Period Terms
              </label>
              <div className="flex flex-wrap gap-1.5">
                {NOTICE_PERIOD_OPTIONS.map((opt) => {
                  const isSelected = selectedNotice === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleNoticeChange(opt.value, opt.days)}
                      className={cn(
                        'text-[11px] px-2.5 py-1 rounded-[6px] border transition-all cursor-pointer font-medium',
                        isSelected
                          ? 'bg-[#18191E] border-[#18191E] text-white'
                          : 'bg-white dark:bg-[#16171B] hover:bg-[#FAF9F5] border-[#E5E3DC] dark:border-[#282A33] text-[#4F525B] dark:text-zinc-300'
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-[#6E7079] dark:text-[#9DA0AB] mb-1">
                  Notice Term Label
                </label>
                <input
                  type="text"
                  value={selectedNotice}
                  onChange={(e) => setSelectedNotice(e.target.value)}
                  placeholder="e.g. 30 Days Notice, Waived, etc."
                  className="w-full bg-white dark:bg-[#16171B] border border-[#DCD9D0] dark:border-[#282A33] h-10 px-3 rounded-[8px] text-[#18191E] dark:text-zinc-100 outline-none focus:border-[#18191E] font-medium text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#6E7079] dark:text-[#9DA0AB] mb-1">
                  Last Working Date *
                </label>
                <input
                  type="date"
                  value={lastWorkingDate}
                  onChange={(e) => setLastWorkingDate(e.target.value)}
                  className="w-full bg-white dark:bg-[#16171B] border border-[#DCD9D0] dark:border-[#282A33] h-10 px-3 rounded-[8px] text-[#18191E] dark:text-zinc-100 outline-none focus:border-[#18191E] font-medium text-xs"
                />
              </div>
            </div>

            {/* Quick Resignation Reason Chips */}
            <div className="pt-1">
              <label className="flex items-center gap-1 text-[11px] font-semibold text-[#6E7079] dark:text-[#9DA0AB] mb-1.5">
                <Sparkles className="w-3 h-3 text-[#18191E] dark:text-zinc-300" />
                <span>Common Resignation Reasons (click to insert):</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {RESIGNATION_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRemarks(preset)}
                    className="text-[10px] px-2 py-0.5 rounded-[6px] bg-white dark:bg-[#16171B] hover:bg-[#FAF9F5] border border-[#E5E3DC] dark:border-[#282A33] text-[#18191E] dark:text-zinc-200 transition-colors cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Dynamic Fields for Termination */}
        {exitType === 'termination' && (
          <div className="p-3.5 bg-red-50/30 dark:bg-red-950/20 rounded-[10px] border border-red-200 dark:border-red-900/50 space-y-3">
            <h5 className="font-bold text-xs text-red-950 dark:text-red-300 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-red-600" />
              <span>Termination Grounds & Severance Terms</span>
            </h5>

            <div>
              <label className="block text-[11px] font-semibold text-[#6E7079] dark:text-[#9DA0AB] mb-1">
                Primary Termination Ground *
              </label>
              <select
                value={terminationGround}
                onChange={(e) => setTerminationGround(e.target.value)}
                className="w-full bg-white dark:bg-[#16171B] border border-red-200 dark:border-red-900/50 h-10 px-3 rounded-[8px] text-[#18191E] dark:text-zinc-100 outline-none focus:border-red-600 font-medium text-xs cursor-pointer"
              >
                {TERMINATION_GROUNDS.map((ground) => (
                  <option key={ground} value={ground}>
                    {ground}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-[#6E7079] dark:text-[#9DA0AB] mb-1">
                  Severance / Notice Term
                </label>
                <select
                  value={selectedNotice}
                  onChange={(e) => setSelectedNotice(e.target.value)}
                  className="w-full bg-white dark:bg-[#16171B] border border-[#DCD9D0] dark:border-[#282A33] h-10 px-3 rounded-[8px] text-[#18191E] dark:text-zinc-100 outline-none font-medium text-xs cursor-pointer"
                >
                  <option value="Immediate Termination">Immediate Termination (No Notice)</option>
                  <option value="15 Days Severance Pay">15 Days Severance Pay</option>
                  <option value="30 Days Notice In-Lieu">30 Days Notice Pay In-Lieu</option>
                  <option value="Gross Misconduct (No Severance)">Gross Misconduct (Zero Severance)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#6E7079] dark:text-[#9DA0AB] mb-1">
                  Effective Termination Date *
                </label>
                <input
                  type="date"
                  value={lastWorkingDate}
                  onChange={(e) => setLastWorkingDate(e.target.value)}
                  className="w-full bg-white dark:bg-[#16171B] border border-[#DCD9D0] dark:border-[#282A33] h-10 px-3 rounded-[8px] text-[#18191E] dark:text-zinc-100 outline-none font-medium text-xs"
                />
              </div>
            </div>
          </div>
        )}

        {/* Remarks */}
        <div>
          <label className="flex items-center justify-between font-semibold text-[#18191E] dark:text-zinc-200 mb-1">
            <span>
              {exitType === 'resignation' ? 'Resignation Remarks / Notes' : 'Termination Justification / HR Remarks'} *
            </span>
            <span className="text-[10px] text-[#8A8C94] font-normal">
              Recorded in audit timeline & exit records
            </span>
          </label>
          <textarea
            rows={3}
            value={remarks}
            onChange={(e) => {
              setRemarks(e.target.value);
              if (error) setError(null);
            }}
            placeholder={
              exitType === 'resignation'
                ? 'Type details regarding the resignation, handover plan, or feedback...'
                : 'Provide comprehensive justification, disciplinary background, or legal rationale...'
            }
            className="w-full bg-white dark:bg-[#16171B] border border-[#DCD9D0] dark:border-[#282A33] p-3 rounded-[8px] text-[#18191E] dark:text-zinc-100 outline-none focus:border-[#18191E] font-medium text-xs resize-none transition-colors"
          />
        </div>

        {/* Policy Box */}
        <div className="p-3.5 rounded-[8px] bg-[#F4F3ED] dark:bg-[#1A1C22] border border-[#E5E3DC] dark:border-[#282A33] space-y-2 text-[11px]">
          <div className="flex items-start gap-2">
            <Lock className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div>
              <strong className="text-[#18191E] dark:text-white">
                Immediate Enterprise Access Revocation:
              </strong>
              <p className="text-[#6E7079] dark:text-[#9DA0AB] mt-0.5 leading-relaxed">
                The employee's work credentials will be suspended. Web and mobile dashboard access is immediately revoked.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2 pt-1.5 border-t border-[#E5E3DC] dark:border-[#282A33]">
            <Archive className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-[#18191E] dark:text-white">
                100% Data Preservation for HR & Super Admin:
              </strong>
              <p className="text-[#6E7079] dark:text-[#9DA0AB] mt-0.5 leading-relaxed">
                All attendance history, past payslips, tax forms, statutory KYC records, and lifecycle audits remain permanently preserved.
              </p>
            </div>
          </div>
        </div>

        {/* Confirmation Checkbox */}
        <label className="flex items-start gap-2.5 p-3 rounded-[8px] bg-red-50/30 dark:bg-red-950/20 border border-red-200/60 dark:border-red-900/40 hover:bg-red-50/50 transition-colors cursor-pointer select-none">
          <Checkbox
            checked={confirmed}
            onCheckedChange={(checked) => {
              setConfirmed(Boolean(checked));
              if (error) setError(null);
            }}
            className="mt-0.5 border-red-300 dark:border-red-800 data-[state=checked]:bg-red-600 data-[state=checked]:border-red-600 data-[state=checked]:text-white"
          />
          <span className="text-[11px] font-semibold text-[#18191E] dark:text-zinc-200 leading-snug">
            I confirm this official employee exit. I understand that web and mobile access will be revoked while all personnel data remains archived for administrative review.
          </span>
        </label>

        {error && (
          <div className="p-2.5 bg-red-50 dark:bg-red-950/40 rounded-[8px] border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 text-[11px] font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}
      </form>
    </MasterModal>

    {isLetterModalOpen && activeEmployee && (
      <LetterWizardModal
        isOpen={isLetterModalOpen}
        onClose={() => {
          setIsLetterModalOpen(false);
          closeExitEmployeeModal();
        }}
        type="termination"
        employeeId={activeEmployee.id}
        candidateName={activeEmployee.name}
        onSuccess={() => {
          setIsLetterModalOpen(false);
          closeExitEmployeeModal();
        }}
      />
    )}
  </>
  );
};
