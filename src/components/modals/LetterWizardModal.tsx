import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  FileText,
  Award,
  CheckCircle2,
  AlertOctagon,
  Download,
  Eye,
  RefreshCw,
  Sparkles,
  Info,
  Calendar,
  Building,
  User,
  Briefcase,
  DollarSign,
  AlertTriangle,
  FileCheck,
  Check,
} from 'lucide-react';
import { useLetterPrefillQuery, useGenerateLetterMutation } from '../../hooks/useHRMSQueries';
import { letterService } from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';

export type LetterType = 'offer' | 'appointment' | 'confirmation' | 'termination';

interface LetterWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: LetterType;
  applicationId?: string;
  employeeId?: string;
  candidateName?: string;
  onSuccess?: (generatedLetter: any) => void;
}

export const LetterWizardModal: React.FC<LetterWizardModalProps> = ({
  isOpen,
  onClose,
  type,
  applicationId,
  employeeId,
  candidateName,
  onSuccess,
}) => {
  const { showToast } = useHRMS();
  const [step, setStep] = useState<1 | 2>(1); // 1 = Details form, 2 = PDF Preview

  // Fetch prefill data from backend
  const {
    data: prefillData,
    isLoading: isPrefillLoading,
    refetch: refetchPrefill,
  } = useLetterPrefillQuery({ type, applicationId, employeeId }, isOpen);

  const generateLetterMutation = useGenerateLetterMutation();

  // Form Fields State
  const [fields, setFields] = useState<Record<string, any>>({});
  const [generatedLetter, setGeneratedLetter] = useState<any>(null);

  // Sync prefill data when loaded
  useEffect(() => {
    if (prefillData?.fields) {
      setFields({ ...prefillData.fields });
    }
  }, [prefillData]);

  // Reset modal state on open
  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setGeneratedLetter(null);
    }
  }, [isOpen, type, applicationId, employeeId]);

  // Handle salary recalculation when Annual CTC changes
  const handleAnnualCtcChange = (ctcVal: number) => {
    const annualCtc = Math.max(0, ctcVal);
    const monthlyCtc = Math.round(annualCtc / 12);
    const basic = Math.round(monthlyCtc * 0.5);
    const hra = Math.round(basic * 0.4);
    const conveyance = 1600;
    const specialAllowance = Math.max(0, monthlyCtc - basic - hra - conveyance);
    const grossSalary = basic + hra + conveyance + specialAllowance;

    // Standard PF: 12% of basic up to ceiling 15,000 -> max 1800
    const pfBase = Math.min(basic, 15000);
    const employeePf = pfBase > 0 ? Math.round(pfBase * 0.12) : 0;
    const pt = 200;
    const totalDeduction = employeePf + pt;
    const netSalary = Math.max(0, grossSalary - totalDeduction);

    const employerPf = pfBase > 0 ? Math.round(pfBase * 0.12) : 0;
    const bonus = Math.round(basic * 0.0833);
    const totalEmployerContrib = employerPf + bonus;

    setFields((prev) => ({
      ...prev,
      annualCtc,
      monthlyCtc,
      basic,
      hra,
      conveyance,
      specialAllowance,
      grossSalary,
      employeePf,
      pt,
      totalDeduction,
      netSalary,
      employerPf,
      bonus,
      totalEmployerContrib,
    }));
  };

  const handleFieldChange = (key: string, value: any) => {
    setFields((prev) => ({ ...prev, [key]: value }));
  };

  // Submit & Generate PDF
  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const result = await generateLetterMutation.mutateAsync({
        type,
        applicationId,
        employeeId,
        fields,
      });

      if (result?.data) {
        setGeneratedLetter(result.data);
        setStep(2);
        showToast(
          `✓ ${type.charAt(0).toUpperCase() + type.slice(1)} Letter generated successfully!`
        );
        if (onSuccess) {
          onSuccess(result.data);
        }
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to generate letter PDF');
    }
  };

  if (!isOpen) return null;

  // Title & Icon configuration
  const config = {
    offer: {
      title: 'Offer Letter Generator',
      subtitle: 'Candidate employment offer with terms, conditions & full CTC Annexure',
      icon: FileText,
      accentColor: 'indigo',
    },
    appointment: {
      title: 'Appointment Letter Generator',
      subtitle: 'Comprehensive 9-clause formal employment agreement with remuneration details',
      icon: Award,
      accentColor: 'emerald',
    },
    confirmation: {
      title: 'Confirmation Letter Generator',
      subtitle: 'Formal confirmation of probation completion and permanent staff appointment',
      icon: CheckCircle2,
      accentColor: 'sky',
    },
    termination: {
      title: 'Termination Letter Generator',
      subtitle: 'Official separation and exit notification with HR justification',
      icon: AlertOctagon,
      accentColor: 'rose',
    },
  }[type];

  const IconComponent = config.icon;

  const downloadUrl = generatedLetter?.id
    ? letterService.getDownloadUrl(generatedLetter.id)
    : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200 dark:border-zinc-800 shadow-2xl overflow-hidden my-6 animate-in fade-in zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-800/40">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
                type === 'offer'
                  ? 'bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400'
                  : type === 'appointment'
                  ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                  : type === 'confirmation'
                  ? 'bg-sky-100 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400'
                  : 'bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
              }`}
            >
              <IconComponent className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {config.title}
                </h3>
                <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-slate-300">
                  Step {step} of 2
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {config.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Content */}
        {isPrefillLoading ? (
          <div className="p-12 flex flex-col items-center justify-center space-y-3">
            <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin" />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Prefilling candidate and corporate details from master records...
            </p>
          </div>
        ) : step === 1 ? (
          /* ================= STEP 1: CUSTOMIZE DETAILS ================= */
          <form onSubmit={handleGenerate} className="p-5 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto">
            {/* Sequence & Date Banner */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50/80 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-700/60">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Reference Sequence Number <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={fields.refNo || ''}
                    onChange={(e) => handleFieldChange('refNo', e.target.value)}
                    placeholder="CMK/HR/Rjk/1"
                    className="w-full px-3 py-2 text-xs font-mono font-medium rounded-xl bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    required
                  />
                  <span className="absolute right-3 top-2.5 text-[10px] text-slate-400">
                    Auto Assigned
                  </span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Letter Issue Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={fields.date || ''}
                  onChange={(e) => handleFieldChange('date', e.target.value)}
                  placeholder="24-Oct-2026"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                />
              </div>
            </div>

            {/* TYPE SPECIFIC FORM SECTIONS */}
            {type === 'offer' && (
              <>
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Candidate & Appointment Particulars
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Candidate Full Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={fields.candidateName || ''}
                        onChange={(e) => handleFieldChange('candidateName', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Salutation
                      </label>
                      <select
                        value={fields.salutation || 'Mr.'}
                        onChange={(e) => handleFieldChange('salutation', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                      >
                        <option value="Mr.">Mr.</option>
                        <option value="Ms.">Ms.</option>
                        <option value="Mrs.">Mrs.</option>
                        <option value="Dr.">Dr.</option>
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Candidate Address
                      </label>
                      <input
                        type="text"
                        value={fields.address || ''}
                        onChange={(e) => handleFieldChange('address', e.target.value)}
                        placeholder="Residential address as per resume / application"
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Offered Designation <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={fields.designation || ''}
                        onChange={(e) => handleFieldChange('designation', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Department <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={fields.department || ''}
                        onChange={(e) => handleFieldChange('department', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Work Location
                      </label>
                      <input
                        type="text"
                        value={fields.workLocation || 'Bengaluru Tech Park (HQ)'}
                        onChange={(e) => handleFieldChange('workLocation', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Date of Joining / Commencement <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="date"
                        value={fields.commencementDate || ''}
                        onChange={(e) => handleFieldChange('commencementDate', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Acceptance Deadline Date
                      </label>
                      <input
                        type="date"
                        value={fields.acceptanceDeadline || ''}
                        onChange={(e) => handleFieldChange('acceptanceDeadline', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Signatory Title
                      </label>
                      <input
                        type="text"
                        value={fields.signatory || 'HR Department'}
                        onChange={(e) => handleFieldChange('signatory', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Compensation & CTC Annexure Card */}
                <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800/60 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <DollarSign className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                        CTC & Salary Annexure Bifurcation
                      </h4>
                    </div>
                    <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                      Standard Formula (Basic 50%, HRA 40%)
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Annual CTC (₹) <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="number"
                        value={fields.annualCtc || ''}
                        onChange={(e) => handleAnnualCtcChange(Number(e.target.value))}
                        placeholder="e.g. 600000"
                        className="w-full px-3 py-2 text-sm font-bold rounded-xl bg-white dark:bg-zinc-800 border border-indigo-300 dark:border-indigo-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Monthly Gross CTC (₹)
                      </label>
                      <input
                        type="number"
                        value={fields.monthlyCtc || ''}
                        readOnly
                        className="w-full px-3 py-2 text-sm font-semibold rounded-xl bg-slate-100 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-slate-300"
                      />
                    </div>
                  </div>

                  {/* Bifurcation Quick Breakdown */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700">
                      <span className="text-[10px] text-slate-400 block">Basic (50%)</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        ₹{(fields.basic || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700">
                      <span className="text-[10px] text-slate-400 block">HRA (40%)</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        ₹{(fields.hra || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700">
                      <span className="text-[10px] text-slate-400 block">Conveyance / Other</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        ₹{((fields.conveyance || 0) + (fields.specialAllowance || 0)).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-zinc-800 border border-emerald-300 dark:border-emerald-800/60 bg-emerald-50/30 dark:bg-emerald-950/20">
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 block">Est. Net Take Home</span>
                      <span className="font-bold text-emerald-700 dark:text-emerald-300">
                        ₹{(fields.netSalary || 0).toLocaleString('en-IN')}/mo
                      </span>
                    </div>
                  </div>
                </div>
              </>
            )}

            {type === 'appointment' && (
              <>
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Employee Details & Terms
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Employee Full Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={fields.name || ''}
                        onChange={(e) => handleFieldChange('name', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Employee ID / Code <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={fields.employeeId || ''}
                        onChange={(e) => handleFieldChange('employeeId', e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Designation <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={fields.designation || ''}
                        onChange={(e) => handleFieldChange('designation', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Department <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={fields.department || ''}
                        onChange={(e) => handleFieldChange('department', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Effective Date <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={fields.effectiveDate || ''}
                        onChange={(e) => handleFieldChange('effectiveDate', e.target.value)}
                        placeholder="24-Oct-2026"
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Place of Work
                      </label>
                      <input
                        type="text"
                        value={fields.placeOfWork || 'our Rajkot office/works'}
                        onChange={(e) => handleFieldChange('placeOfWork', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Probation Duration (Months)
                      </label>
                      <input
                        type="number"
                        value={fields.probationMonths || 3}
                        onChange={(e) => handleFieldChange('probationMonths', Number(e.target.value))}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Annual CTC (₹) <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="number"
                        value={fields.annualCtc || ''}
                        onChange={(e) => {
                          const a = Number(e.target.value);
                          handleFieldChange('annualCtc', a);
                          handleFieldChange('monthlyCtc', Math.round(a / 12));
                        }}
                        className="w-full px-3 py-2 text-xs font-bold rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                        required
                      />
                    </div>
                  </div>

                  {/* Letterhead toggle */}
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700">
                    <input
                      type="checkbox"
                      id="useLetterhead"
                      checked={fields.useLetterhead ?? true}
                      onChange={(e) => handleFieldChange('useLetterhead', e.target.checked)}
                      className="w-4 h-4 rounded text-emerald-600 border-slate-300 focus:ring-emerald-500 cursor-pointer"
                    />
                    <label htmlFor="useLetterhead" className="text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      Print official company letterhead & stamp on appointment document (enabled by default)
                    </label>
                  </div>
                </div>
              </>
            )}

            {type === 'confirmation' && (
              <>
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Probation Confirmation Details
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Employee Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={fields.name || ''}
                        onChange={(e) => handleFieldChange('name', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Employee ID <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={fields.employeeId || ''}
                        onChange={(e) => handleFieldChange('employeeId', e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Joining Date <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={fields.joiningDate || ''}
                        onChange={(e) => handleFieldChange('joiningDate', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Probation End Date <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={fields.probationEndDate || ''}
                        onChange={(e) => handleFieldChange('probationEndDate', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Effective Confirmation Date <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={fields.effectiveConfirmationDate || fields.date || ''}
                        onChange={(e) => handleFieldChange('effectiveConfirmationDate', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                        required
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Designation at Confirmation <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={fields.designationAtConfirmation || fields.designationAtJoining || ''}
                        onChange={(e) => handleFieldChange('designationAtConfirmation', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Department
                      </label>
                      <input
                        type="text"
                        value={fields.department || ''}
                        onChange={(e) => handleFieldChange('department', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            {type === 'termination' && (
              <>
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-rose-500 dark:text-rose-400">
                    Separation / Termination Notice Details
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Employee Full Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={fields.name || ''}
                        onChange={(e) => handleFieldChange('name', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Designation <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={fields.designation || ''}
                        onChange={(e) => handleFieldChange('designation', e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                        required
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Effective Termination Date <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={fields.effectiveDate || 'immediate effect'}
                        onChange={(e) => handleFieldChange('effectiveDate', e.target.value)}
                        placeholder="e.g. immediate effect or 31-Oct-2026"
                        className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                        required
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Termination Justification / Reason Paragraph <span className="text-rose-500">*</span>
                        </label>
                        <span className="text-[10px] text-slate-400">
                          Mandatory; please state professional and accurate cause
                        </span>
                      </div>
                      <textarea
                        rows={4}
                        value={fields.reasonParagraph || ''}
                        onChange={(e) => handleFieldChange('reasonParagraph', e.target.value)}
                        placeholder="Enter the official reason for employment termination (e.g. repeated failure to achieve agreed performance goals despite prior counseling, or unexcused absence, etc.). Do not include sensitive sample names."
                        className="w-full px-3 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500"
                        required
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Modal Footer / Action */}
            <div className="pt-4 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={generateLetterMutation.isPending}
                className={`px-5 py-2.5 text-xs font-bold rounded-xl text-white shadow-lg flex items-center gap-2 transition-all cursor-pointer ${
                  type === 'offer'
                    ? 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-500/25'
                    : type === 'appointment'
                    ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/25'
                    : type === 'confirmation'
                    ? 'bg-sky-600 hover:bg-sky-700 shadow-sky-500/25'
                    : 'bg-rose-600 hover:bg-rose-700 shadow-rose-500/25'
                }`}
              >
                {generateLetterMutation.isPending ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Rendering High-Res PDF...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Generate & Preview PDF
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          /* ================= STEP 2: PDF PREVIEW & DOWNLOAD ================= */
          <div className="p-5 sm:p-6 space-y-4">
            {/* Success Metadata Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Check className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    {generatedLetter?.letterType?.toUpperCase()} LETTER READY
                  </h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 font-mono">
                    Ref: <span className="font-bold">{generatedLetter?.refNo}</span> · File: {generatedLetter?.fileName}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={downloadUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/25 flex items-center gap-1.5 transition-all"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PDF
                </a>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  Edit / Regenerate
                </button>
              </div>
            </div>

            {/* Embedded Live PDF View */}
            <div className="w-full h-[540px] rounded-2xl border border-slate-200 dark:border-zinc-800 overflow-hidden bg-slate-900 shadow-inner">
              <iframe
                src={downloadUrl}
                title="Generated Letter Preview"
                className="w-full h-full border-none"
              />
            </div>

            {/* Done Action */}
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 text-xs font-bold rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 transition-opacity"
              >
                Close & Continue
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
