import React, { useState, useMemo } from 'react';
import {
  X,
  UserCheck,
  Calendar,
  Briefcase,
  Building,
  DollarSign,
  Lock,
  Mail,
  Phone,
  Sparkles,
  CheckCircle,
  FileText,
  Clock,
  ArrowRight,
  Shield,
  Layers,
} from 'lucide-react';
import { useCompleteHiringMutation, useDepartmentsQuery } from '../../hooks/useHRMSQueries';
import { useHRMS } from '../../context/HRMSContext';
import { getISTDateString } from '../../utils/istDate';

interface CompleteHiringModalProps {
  isOpen: boolean;
  onClose: () => void;
  applicationId: string;
  candidate: {
    id: string;
    name: string;
    email: string;
    phone: string;
    role: string;
    expectedCtc?: number | null;
    currentLocation?: string | null;
    avatar?: string | null;
  };
  jobTitle?: string;
  jobDepartment?: string;
  onHiredSuccess?: (result: { employee: any }) => void;
  onOpenAppointmentWizard?: (employeeId: string, employeeCode: string) => void;
}

export const CompleteHiringModal: React.FC<CompleteHiringModalProps> = ({
  isOpen,
  onClose,
  applicationId,
  candidate,
  jobTitle,
  jobDepartment,
  onHiredSuccess,
  onOpenAppointmentWizard,
}) => {
  const { showToast } = useHRMS();
  const { data: departments = [] } = useDepartmentsQuery();
  const completeHiringMutation = useCompleteHiringMutation();

  const todayStr = getISTDateString();

  // Form State
  const [joiningDate, setJoiningDate] = useState<string>(todayStr);
  const [probationMonths, setProbationMonths] = useState<number>(3);
  const [department, setDepartment] = useState<string>(jobDepartment || 'PRODUCTION');
  const [designation, setDesignation] = useState<string>(jobTitle || candidate.role || 'Associate');
  const [branch, setBranch] = useState<string>('Head Office');
  const [workingSite, setWorkingSite] = useState<string>(
    (jobDepartment || '').toUpperCase() === 'PRODUCTION' ? 'Plant' : 'Office'
  );
  const [shift, setShift] = useState<string>('General Shift (09:30 AM - 06:30 PM)');
  const [employeeCode, setEmployeeCode] = useState<string>('');
  const [officialEmail, setOfficialEmail] = useState<string>(candidate.email || '');
  const [password, setPassword] = useState<string>('');

  // Compensation
  const defaultAnnualCtc = candidate.expectedCtc ? candidate.expectedCtc * 12 : 360000;
  const [ctc, setCtc] = useState<number>(defaultAnnualCtc);
  const [pfApplicable, setPfApplicable] = useState<boolean>(true);
  const [ptApplicable, setPtApplicable] = useState<boolean>(true);

  // Success state
  const [hiredResult, setHiredResult] = useState<any>(null);

  // Computed Probation End Date
  const probationEndDateStr = useMemo(() => {
    if (!joiningDate) return '';
    const d = new Date(joiningDate);
    d.setMonth(d.getMonth() + Number(probationMonths));
    return getISTDateString(d);
  }, [joiningDate, probationMonths]);

  // Computed Salary Breakdown
  const salaryBreakdown = useMemo(() => {
    const annual = Math.max(0, Number(ctc) || 0);
    const monthly = Math.round(annual / 12);
    const basic = Math.round(monthly * 0.5);
    const hra = Math.round(basic * 0.4);
    const conveyance = 1600;
    const special = Math.max(0, monthly - basic - hra - conveyance);
    const gross = basic + hra + conveyance + special;
    return { monthly, basic, hra, conveyance, special, gross };
  }, [ctc]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const payload: any = {
        joiningDate,
        probationMonths,
        department,
        designation,
        branch,
        workingSite,
        shift,
        employeeCode: employeeCode.trim() || undefined,
        officialEmail: officialEmail.trim(),
        password: password.trim() || undefined,
        ctc: Number(ctc),
        basicSalary: salaryBreakdown.basic,
        hra: salaryBreakdown.hra,
        conveyance: salaryBreakdown.conveyance,
        specialAllowance: salaryBreakdown.special,
        grossSalary: salaryBreakdown.gross,
        pfApplicable,
        ptApplicable,
      };

      const result = await completeHiringMutation.mutateAsync({
        applicationId,
        data: payload,
      });

      if (result?.data) {
        setHiredResult(result.data);
        showToast(result.data.message || '✓ Hiring completed successfully!');
        if (onHiredSuccess) {
          onHiredSuccess(result.data);
        }
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to complete hiring transaction');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200 dark:border-zinc-800 shadow-2xl overflow-hidden my-6 animate-in fade-in zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-800/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 flex items-center justify-center">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Complete Hiring & Onboarding
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Add <span className="font-semibold text-slate-700 dark:text-slate-200">{candidate.name}</span> to the Employee Directory on 3-month probation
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

        {/* Content */}
        {hiredResult ? (
          /* ================= SUCCESS CELEBRATION VIEW ================= */
          <div className="p-6 sm:p-8 space-y-6 text-center">
            <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto ring-8 ring-emerald-50 dark:ring-emerald-900/20 animate-bounce">
              <CheckCircle className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <h4 className="text-lg font-bold text-slate-900 dark:text-white">
                {candidate.name} is Officially Hired!
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                User account, employee record, salary structure, and initial leave balance (0 allocated during probation) have been created.
              </p>
            </div>

            {/* Employee ID & Probation Summary Card */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 max-w-md mx-auto grid grid-cols-2 gap-3 text-left">
              <div>
                <span className="text-[10px] text-slate-400 font-medium block">Employee Code</span>
                <span className="text-sm font-bold font-mono text-indigo-600 dark:text-indigo-400">
                  {hiredResult.employee?.employeeCode}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-medium block">Probation Period</span>
                <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
                  3 Months (Active)
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-medium block">Joining Date</span>
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {hiredResult.employee?.joiningDate}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 font-medium block">Probation Ends</span>
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {hiredResult.employee?.probationEndDate}
                </span>
              </div>
            </div>

            {/* Quick Next Steps */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (onOpenAppointmentWizard) {
                    onOpenAppointmentWizard(
                      hiredResult.employee?.id,
                      hiredResult.employee?.employeeCode
                    );
                  }
                  onClose();
                }}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                Generate Appointment Letter
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-slate-300 font-medium text-xs hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
              >
                Done / View in Pipeline
              </button>
            </div>
          </div>
        ) : (
          /* ================= ONBOARDING FORM ================= */
          <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto">
            {/* Candidate Summary Pill */}
            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-800/60">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                {candidate.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {candidate.name}
                  </h4>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    Offer Accepted
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {candidate.email} · {candidate.phone}
                </p>
              </div>
            </div>

            {/* Employment & Department Fields */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                1. Employment & Placement Details
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Joining Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={joiningDate}
                    onChange={(e) => setJoiningDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Probation Duration <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={probationMonths}
                    onChange={(e) => setProbationMonths(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white font-medium"
                  >
                    <option value={1}>1 Month</option>
                    <option value={2}>2 Months</option>
                    <option value={3}>3 Months (Standard CMK Policy)</option>
                    <option value={6}>6 Months</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Department <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={department}
                    onChange={(e) => {
                      const d = e.target.value;
                      setDepartment(d);
                      if (d.toUpperCase() === 'PRODUCTION') setWorkingSite('Plant');
                      else setWorkingSite('Office');
                    }}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                    required
                  >
                    {departments.length > 0 ? (
                      departments.map((d: any) => (
                        <option key={d.id} value={d.name}>
                          {d.name}
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="PRODUCTION">PRODUCTION</option>
                        <option value="MANAGEMENT">MANAGEMENT</option>
                        <option value="HR & ADMIN">HR & ADMIN</option>
                        <option value="ACCOUNTS">ACCOUNTS</option>
                        <option value="QUALITY">QUALITY</option>
                        <option value="MAINTENANCE">MAINTENANCE</option>
                        <option value="SALES & MARKETING">SALES & MARKETING</option>
                      </>
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Designation <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Working Site
                  </label>
                  <select
                    value={workingSite}
                    onChange={(e) => setWorkingSite(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                  >
                    <option value="Office">Office</option>
                    <option value="Plant">Plant / Factory</option>
                    <option value="Branch">Branch Office</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Work Shift
                  </label>
                  <input
                    type="text"
                    value={shift}
                    onChange={(e) => setShift(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Probation Notice Banner */}
              <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-200">
                <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  Probation period ends on <strong className="font-semibold">{probationEndDateStr}</strong>. Zero paid leave is allocated during probation. 1.5 days/month accrues upon permanent confirmation.
                </span>
              </div>
            </div>

            {/* Account & Security Fields */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                2. Employee Code & System Credentials
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Employee Code
                  </label>
                  <input
                    type="text"
                    value={employeeCode}
                    onChange={(e) => setEmployeeCode(e.target.value)}
                    placeholder="Leave blank for auto-generated sequence"
                    className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    e.g. 1183 or EMP-101 (auto-generates if empty)
                  </span>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Official Login Email <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    value={officialEmail}
                    onChange={(e) => setOfficialEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Compensation & Structure */}
            <div className="space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-200 dark:border-zinc-700">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  3. Compensation & Statutory Contributions
                </h4>
                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  ₹{(salaryBreakdown.monthly).toLocaleString('en-IN')}/month
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Agreed Annual CTC (₹) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  value={ctc}
                  onChange={(e) => setCtc(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-bold rounded-xl bg-white dark:bg-zinc-800 border border-slate-300 dark:border-zinc-700 text-slate-900 dark:text-white"
                  required
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="p-2 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700">
                  <span className="text-[10px] text-slate-400 block">Basic (50%)</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    ₹{salaryBreakdown.basic.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700">
                  <span className="text-[10px] text-slate-400 block">HRA (40%)</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    ₹{salaryBreakdown.hra.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700">
                  <span className="text-[10px] text-slate-400 block">Special Allowance</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    ₹{salaryBreakdown.special.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700">
                  <span className="text-[10px] text-slate-400 block">Gross Salary</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    ₹{salaryBreakdown.gross.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-6 pt-1 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pfApplicable}
                    onChange={(e) => setPfApplicable(e.target.checked)}
                    className="w-4 h-4 rounded text-indigo-600 border-slate-300"
                  />
                  <span className="text-slate-700 dark:text-slate-300">Provident Fund (PF)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ptApplicable}
                    onChange={(e) => setPtApplicable(e.target.checked)}
                    className="w-4 h-4 rounded text-indigo-600 border-slate-300"
                  />
                  <span className="text-slate-700 dark:text-slate-300">Professional Tax (PT)</span>
                </label>
              </div>
            </div>

            {/* Footer Buttons */}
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
                disabled={completeHiringMutation.isPending}
                className="px-5 py-2.5 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/25 flex items-center gap-2 transition-all cursor-pointer"
              >
                {completeHiringMutation.isPending ? (
                  <>
                    <Sparkles className="w-4 h-4 animate-spin" />
                    Enrolling Employee in Directory...
                  </>
                ) : (
                  <>
                    <UserCheck className="w-4 h-4" />
                    Complete Hiring & Enroll
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
