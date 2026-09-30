import React, { useState, useEffect } from 'react';
import {
  LogOut,
  AlertTriangle,
  Calendar,
  Clock,
  ShieldAlert,
  UserX,
  FileText,
  AlertOctagon,
  Building,
  CheckCircle2,
  Lock,
  Archive,
  Sparkles,
} from 'lucide-react';
import { useHRMS } from '../../context/HRMSContext';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';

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

  // Initialize dates and defaults when opened or employee selection changes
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

  // Recalculate last working date when notice period changes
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
    } catch (err: any) {
      setError(err?.message || 'Failed to process employee exit');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={!!activeEmployee}
      onClose={closeExitEmployeeModal}
      title="Employee Separation & Exit Processing"
      subtitle={`Offboard ${activeEmployee.name} and manage system credential revocation`}
      maxWidth="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Switch / Select Employee if multiple available */}
        {employees && employees.length > 1 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
              Select Separating Employee:
            </span>
            <select
              value={activeEmployee.id}
              onChange={(e) => setSelectedEmpId(e.target.value)}
              className="bg-white dark:bg-slate-900 text-xs font-bold px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 text-primaryText outline-none w-full sm:w-auto"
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
        <div className="p-3.5 bg-slate-50 dark:bg-slate-900/70 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={activeEmployee.avatar}
              alt={activeEmployee.name}
              className="w-10 h-10 rounded-full object-cover ring-2 ring-slate-200 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h4 className="font-bold text-sm text-primaryText truncate">{activeEmployee.name}</h4>
                <span className="font-mono text-[10px] font-bold bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 rounded text-secondaryText">
                  {activeEmployee.employee_code}
                </span>
              </div>
              <p className="text-[11px] text-secondaryText truncate mt-0.5">
                {activeEmployee.designation} • {activeEmployee.department} • {activeEmployee.branch}
              </p>
            </div>
          </div>

          <div className="text-right shrink-0">
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                activeEmployee.status === 'terminated' || activeEmployee.status === 'resigned'
                  ? 'bg-rose-100 text-rose-800 border border-rose-200'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}
            >
              Current: {activeEmployee.status || 'Active'}
            </span>
          </div>
        </div>

        {/* Exit Mode Selector */}
        <div>
          <label className="block font-bold text-primaryText mb-2">
            Select Separation Type *
          </label>
          <div className="grid grid-cols-2 gap-3">
            {/* Resignation Option */}
            <button
              type="button"
              onClick={() => handleExitTypeChange('resignation')}
              className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                exitType === 'resignation'
                  ? 'bg-amber-50/70 border-amber-400 ring-2 ring-amber-400/20 shadow-xs'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <div
                  className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                    exitType === 'resignation'
                      ? 'bg-amber-500 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                </div>
                <span className="font-bold text-xs text-primaryText">Resignation</span>
              </div>
              <p className="text-[11px] text-secondaryText leading-relaxed">
                Voluntary exit submitted by employee. Record notice period & handover.
              </p>
            </button>

            {/* Termination Option */}
            <button
              type="button"
              onClick={() => handleExitTypeChange('termination')}
              className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                exitType === 'termination'
                  ? 'bg-rose-50/70 border-rose-400 ring-2 ring-rose-400/20 shadow-xs'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <div
                  className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                    exitType === 'termination'
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <AlertOctagon className="w-3.5 h-3.5" />
                </div>
                <span className="font-bold text-xs text-rose-700 dark:text-rose-400">
                  Termination
                </span>
              </div>
              <p className="text-[11px] text-secondaryText leading-relaxed">
                Involuntary separation by management. Record justification & grounds.
              </p>
            </button>
          </div>
        </div>

        {/* Dynamic Fields for Resignation */}
        {exitType === 'resignation' && (
          <div className="p-3.5 bg-amber-50/40 rounded-2xl border border-amber-200/60 space-y-3">
            <h5 className="font-bold text-xs text-amber-900 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              <span>Notice Period & Relieving Details</span>
            </h5>

            {/* Quick Notice Period Selector */}
            <div>
              <label className="block text-[11px] font-semibold text-secondaryText mb-1.5">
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
                      className={`text-[11px] px-2.5 py-1 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-amber-100 border-amber-400 text-amber-900 font-bold shadow-2xs'
                          : 'bg-white hover:bg-slate-50 border-slate-200 text-secondaryText'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-secondaryText mb-1">
                  Notice Term Label
                </label>
                <input
                  type="text"
                  value={selectedNotice}
                  onChange={(e) => setSelectedNotice(e.target.value)}
                  placeholder="e.g. 30 Days Notice, Waived, etc."
                  className="w-full bg-white border border-border p-2 rounded-xl text-primaryText outline-none focus:border-amber-500 font-medium text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-secondaryText mb-1">
                  Last Working Date *
                </label>
                <div className="relative">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="date"
                    value={lastWorkingDate}
                    onChange={(e) => setLastWorkingDate(e.target.value)}
                    className="w-full bg-white border border-border pl-8 pr-2.5 py-2 rounded-xl text-primaryText outline-none focus:border-amber-500 font-medium text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Quick Resignation Reason Chips */}
            <div className="pt-1">
              <label className="block text-[11px] font-semibold text-secondaryText mb-1.5 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-600" />
                <span>Common Resignation Reasons (click to insert):</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {RESIGNATION_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRemarks(preset)}
                    className="text-[10px] px-2 py-0.5 rounded-lg bg-white hover:bg-amber-100 border border-amber-200 text-amber-900 transition-colors cursor-pointer"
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
          <div className="p-3.5 bg-rose-50/40 rounded-2xl border border-rose-200/60 space-y-3">
            <h5 className="font-bold text-xs text-rose-900 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
              <span>Termination Grounds & Severance Terms</span>
            </h5>

            <div>
              <label className="block text-[11px] font-semibold text-secondaryText mb-1">
                Primary Termination Ground *
              </label>
              <select
                value={terminationGround}
                onChange={(e) => setTerminationGround(e.target.value)}
                className="w-full bg-white border border-rose-200 p-2.5 rounded-xl text-primaryText outline-none focus:border-rose-500 font-medium text-xs cursor-pointer"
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
                <label className="block text-[11px] font-semibold text-secondaryText mb-1">
                  Severance / Notice Term
                </label>
                <select
                  value={selectedNotice}
                  onChange={(e) => setSelectedNotice(e.target.value)}
                  className="w-full bg-white border border-border p-2 rounded-xl text-primaryText outline-none focus:border-rose-500 font-medium text-xs cursor-pointer"
                >
                  <option value="Immediate Termination">Immediate Termination (No Notice)</option>
                  <option value="15 Days Severance Pay">15 Days Severance Pay</option>
                  <option value="30 Days Notice In-Lieu">30 Days Notice Pay In-Lieu</option>
                  <option value="Gross Misconduct (No Severance)">Gross Misconduct (Zero Severance)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-secondaryText mb-1">
                  Effective Termination Date *
                </label>
                <div className="relative">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="date"
                    value={lastWorkingDate}
                    onChange={(e) => setLastWorkingDate(e.target.value)}
                    className="w-full bg-white border border-border pl-8 pr-2.5 py-2 rounded-xl text-primaryText outline-none focus:border-rose-500 font-medium text-xs"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Remarks / Justification Textarea */}
        <div>
          <label className="block font-semibold text-primaryText mb-1 flex items-center justify-between">
            <span>
              {exitType === 'resignation' ? 'Resignation Remarks / Notes' : 'Termination Justification / HR Remarks'} *
            </span>
            <span className="text-[10px] text-secondaryText font-normal">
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
            className={`w-full bg-slate-50 dark:bg-slate-900 border ${
              error ? 'border-rose-400' : 'border-border'
            } p-2.5 rounded-xl text-primaryText outline-none focus:bg-white dark:focus:bg-slate-800 font-medium text-xs resize-none transition-colors`}
          />
        </div>

        {/* System Access & Data Retention Assurance Box */}
        <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2 text-[11px]">
          <div className="flex items-start gap-2">
            <Lock className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <strong className="text-slate-900 dark:text-slate-100">
                Immediate Enterprise Access Revocation:
              </strong>
              <p className="text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                The employee's work email login credentials will be suspended. They will be immediately blocked from logging in to the web dashboard and TopCrane mobile application.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2 pt-1.5 border-t border-slate-200/80 dark:border-slate-700">
            <Archive className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <strong className="text-slate-900 dark:text-slate-100">
                100% Data Preservation for HR & Super Admin:
              </strong>
              <p className="text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                All employee attendance history, biometric logs, past payslips, tax forms, statutory KYC documents, and lifecycle audits remain permanently preserved and inspectable by Super Admin and HR Managers.
              </p>
            </div>
          </div>
        </div>

        {/* Confirmation Checkbox */}
        <label className="flex items-start gap-2.5 p-2 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer select-none">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => {
              setConfirmed(e.target.checked);
              if (error) setError(null);
            }}
            className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500 border-slate-300 mt-0.5 cursor-pointer"
          />
          <span className="text-[11px] font-semibold text-primaryText leading-snug">
            I confirm this official employee exit. I understand that web and mobile access will be revoked while all personnel data remains archived for administrative review.
          </span>
        </label>

        {error && (
          <div className="p-2.5 bg-rose-50 rounded-xl border border-rose-200 text-rose-700 text-[11px] font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100 dark:border-slate-800">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={closeExitEmployeeModal}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="danger"
            size="sm"
            disabled={isSubmitting}
            className={`font-bold flex items-center gap-1.5 shadow-xs cursor-pointer ${
              exitType === 'termination' ? 'bg-rose-700 hover:bg-rose-800' : 'bg-amber-600 hover:bg-amber-700'
            } text-white`}
          >
            <UserX className="w-4 h-4 stroke-[2.5]" />
            {isSubmitting
              ? 'Processing Separation...'
              : exitType === 'termination'
              ? 'Confirm Termination & Revoke Access'
              : 'Confirm Resignation & Revoke Access'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
