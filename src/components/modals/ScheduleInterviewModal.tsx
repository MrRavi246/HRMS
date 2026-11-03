import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Calendar,
  Clock,
  Video,
  MapPin,
  Phone,
  Users,
  AlertTriangle,
  Check,
  Search,
  ExternalLink,
  Info,
  Sparkles,
} from 'lucide-react';
import { JobApplication, Interview, ConflictWarning } from '../../types/hrms';
import {
  useEmployeesQuery,
  useScheduleInterviewMutation,
  useRescheduleInterviewMutation,
} from '../../hooks/useHRMSQueries';
import { recruitmentService } from '../../services/api';
import { useHRMS } from '../../context/HRMSContext';

interface ScheduleInterviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  application?: JobApplication | null;
  interviewToEdit?: Interview | null;
  onSuccess?: () => void;
}

export const ScheduleInterviewModal: React.FC<ScheduleInterviewModalProps> = ({
  isOpen,
  onClose,
  application,
  interviewToEdit,
  onSuccess,
}) => {
  const { showToast } = useHRMS();
  const { data: employees = [] } = useEmployeesQuery();

  const isEditing = Boolean(interviewToEdit);

  // Form State
  const [round, setRound] = useState<number>(1);
  const [roundName, setRoundName] = useState('Round 1 - Technical Screening');
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('10:00');
  const [durationMinutes, setDurationMinutes] = useState<number>(45);
  const [mode, setMode] = useState<'video' | 'in_person' | 'phone'>('video');
  const [meetingLink, setMeetingLink] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedPanelistIds, setSelectedPanelistIds] = useState<string[]>([]);
  const [searchEmployee, setSearchEmployee] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);

  // Conflict Checking State
  const [warnings, setWarnings] = useState<ConflictWarning[]>([]);
  const [isCheckingConflicts, setIsCheckingConflicts] = useState(false);
  const [acknowledgedConflicts, setAcknowledgedConflicts] = useState(false);

  const scheduleMutation = useScheduleInterviewMutation();
  const rescheduleMutation = useRescheduleInterviewMutation();

  // Initialize or reset form
  useEffect(() => {
    if (!isOpen) {
      setWarnings([]);
      setAcknowledgedConflicts(false);
      return;
    }

    if (interviewToEdit) {
      setRound(interviewToEdit.round);
      setRoundName(interviewToEdit.roundName || `Round ${interviewToEdit.round}`);
      const dt = new Date(interviewToEdit.scheduledAt);
      setScheduledDate(dt.toISOString().slice(0, 10));
      setScheduledTime(
        dt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })
      );
      setDurationMinutes(interviewToEdit.durationMinutes || 45);
      setMode(interviewToEdit.mode || 'video');
      setMeetingLink(interviewToEdit.meetingLink || '');
      setLocation(interviewToEdit.location || '');
      setNotes(interviewToEdit.notes || '');
      setSelectedPanelistIds((interviewToEdit.panelists || []).map((p) => p.employeeId));
    } else {
      // Default to tomorrow 10:00 AM IST
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      setScheduledDate(tomorrow.toISOString().slice(0, 10));
      setScheduledTime('10:00');
      setRound(1);
      setRoundName('Round 1 - Technical Screening');
      setDurationMinutes(45);
      setMode('video');
      setMeetingLink('');
      setLocation('Faridabad Works - Conference Room A');
      setNotes('');
      setSelectedPanelistIds([]);
    }
    setWarnings([]);
    setAcknowledgedConflicts(false);
  }, [isOpen, interviewToEdit]);

  // Compute scheduledAt ISO
  const scheduledAtISO = useMemo(() => {
    if (!scheduledDate || !scheduledTime) return null;
    try {
      // Combine date and time
      const [year, month, day] = scheduledDate.split('-').map(Number);
      const [hours, mins] = scheduledTime.split(':').map(Number);
      const date = new Date(year, month - 1, day, hours, mins, 0);
      return date.toISOString();
    } catch {
      return null;
    }
  }, [scheduledDate, scheduledTime]);

  // Trigger Conflict Check whenever panelists or scheduledAt changes
  useEffect(() => {
    if (!isOpen || selectedPanelistIds.length === 0 || !scheduledAtISO) {
      setWarnings([]);
      return;
    }

    let isMounted = true;
    const timeout = setTimeout(async () => {
      setIsCheckingConflicts(true);
      try {
        const res = await recruitmentService.checkConflicts({
          panelistEmployeeIds: selectedPanelistIds,
          scheduledAt: scheduledAtISO,
          durationMinutes,
          excludeInterviewId: interviewToEdit?.id,
        });
        if (isMounted) {
          setWarnings(res.data?.warnings || []);
        }
      } catch {
        /* Non-blocking fail */
      } finally {
        if (isMounted) setIsCheckingConflicts(false);
      }
    }, 400);

    return () => {
      isMounted = false;
      clearTimeout(timeout);
    };
  }, [isOpen, selectedPanelistIds, scheduledAtISO, durationMinutes, interviewToEdit]);

  // Filter available employees for interviewer selection
  const filteredEmployees = useMemo(() => {
    const active = employees.filter((e: any) => e.status === 'active');
    if (!searchEmployee.trim()) return active;
    const q = searchEmployee.toLowerCase();
    return active.filter(
      (e: any) =>
        e.name?.toLowerCase().includes(q) ||
        e.department?.toLowerCase().includes(q) ||
        e.designation?.toLowerCase().includes(q)
    );
  }, [employees, searchEmployee]);

  const selectedPanelistEmployees = useMemo(() => {
    return employees.filter((e: any) => selectedPanelistIds.includes(e.id));
  }, [employees, selectedPanelistIds]);

  const togglePanelist = (empId: string) => {
    setSelectedPanelistIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    );
    setAcknowledgedConflicts(false);
  };

  const removePanelist = (empId: string) => {
    setSelectedPanelistIds((prev) => prev.filter((id) => id !== empId));
    setAcknowledgedConflicts(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!scheduledAtISO) {
      showToast('Please select a valid date and time');
      return;
    }

    if (new Date(scheduledAtISO).getTime() <= Date.now()) {
      showToast('Interview must be scheduled in the future');
      return;
    }

    if (selectedPanelistIds.length === 0) {
      showToast('Please select at least one interviewer');
      return;
    }

    if (warnings.length > 0 && !acknowledgedConflicts) {
      showToast('Please review and acknowledge the scheduling warnings before proceeding');
      return;
    }

    try {
      if (isEditing && interviewToEdit) {
        await rescheduleMutation.mutateAsync({
          interviewId: interviewToEdit.id,
          data: {
            scheduledAt: scheduledAtISO,
            durationMinutes,
            mode,
            location: mode === 'in_person' ? location : undefined,
            meetingLink: mode === 'video' ? meetingLink : undefined,
            panelistEmployeeIds: selectedPanelistIds,
            notes,
          },
        });
        showToast('✓ Interview rescheduled successfully');
      } else if (application) {
        await scheduleMutation.mutateAsync({
          applicationId: application.id,
          data: {
            round,
            roundName,
            scheduledAt: scheduledAtISO,
            durationMinutes,
            mode,
            location: mode === 'in_person' ? location : undefined,
            meetingLink: mode === 'video' ? meetingLink : undefined,
            panelistEmployeeIds: selectedPanelistIds,
            notes,
          },
        });
        showToast('✓ Interview scheduled and panelists notified');
      }

      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err?.message || 'Failed to schedule interview');
    }
  };

  if (!isOpen) return null;

  const candidateName = application?.candidate?.name || interviewToEdit?.candidate?.name || 'Candidate';
  const jobTitle = application?.jobOpening?.title || interviewToEdit?.job?.title || 'Role';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200 dark:border-zinc-800 shadow-2xl overflow-hidden my-6 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-800/40">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-600 animate-pulse" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {isEditing ? 'Reschedule Interview' : 'Schedule Interview'}
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Candidate: <span className="font-semibold text-slate-700 dark:text-slate-300">{candidateName}</span> ·{' '}
              {jobTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Round Selector & Name */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Round Number
              </label>
              <select
                value={round}
                onChange={(e) => {
                  const r = Number(e.target.value);
                  setRound(r);
                  if (r === 1) setRoundName('Round 1 - Technical Screening');
                  else if (r === 2) setRoundName('Round 2 - Advanced Architecture');
                  else if (r === 3) setRoundName('Round 3 - Cultural Fit & Leadership');
                  else setRoundName(`Round ${r} - Evaluation`);
                }}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                <option value={1}>Round 1</option>
                <option value={2}>Round 2</option>
                <option value={3}>Round 3</option>
                <option value={4}>Round 4 (Final)</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Round Title / Focus
              </label>
              <input
                type="text"
                value={roundName}
                onChange={(e) => setRoundName(e.target.value)}
                placeholder="e.g. Technical System Design"
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                required
              />
            </div>
          </div>

          {/* Date, Time & Duration */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Date (IST)
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={scheduledDate}
                  min={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Time (IST)
              </label>
              <input
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Duration
              </label>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                <option value={30}>30 minutes</option>
                <option value={45}>45 minutes</option>
                <option value={60}>1 hour</option>
                <option value={90}>1.5 hours</option>
                <option value={120}>2 hours</option>
              </select>
            </div>
          </div>

          {/* Mode Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Interview Mode
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setMode('video')}
                className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  mode === 'video'
                    ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 shadow-2xs'
                    : 'border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-zinc-800'
                }`}
              >
                <Video className="w-4 h-4" />
                <span>Video Call</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('in_person')}
                className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  mode === 'in_person'
                    ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 shadow-2xs'
                    : 'border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-zinc-800'
                }`}
              >
                <MapPin className="w-4 h-4" />
                <span>In-Person</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('phone')}
                className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  mode === 'phone'
                    ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 shadow-2xs'
                    : 'border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-zinc-800'
                }`}
              >
                <Phone className="w-4 h-4" />
                <span>Phone Call</span>
              </button>
            </div>
          </div>

          {/* Mode specific input */}
          {mode === 'video' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Meeting Link (Google Meet / Zoom / Teams)
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setMeetingLink(`https://meet.google.com/${Math.random().toString(36).substring(2, 5)}-${Math.random().toString(36).substring(2, 6)}-${Math.random().toString(36).substring(2, 5)}`)
                  }
                  className="text-[10px] text-purple-600 dark:text-purple-400 hover:underline font-semibold cursor-pointer"
                >
                  Generate Meet Link
                </button>
              </div>
              <input
                type="url"
                value={meetingLink}
                onChange={(e) => setMeetingLink(e.target.value)}
                placeholder="https://meet.google.com/xyz-abcd-efg"
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
          )}

          {mode === 'in_person' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Office Location / Conference Room
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Bengaluru HQ - 3rd Floor, Discussion Room 4"
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
          )}

          {/* Interviewers Multi-Select Search */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Interview Panelists <span className="text-rose-500">*</span> (min 1)
              </label>
              <span className="text-[11px] text-slate-400">
                {selectedPanelistIds.length} selected
              </span>
            </div>

            {/* Selected Panelist Badges */}
            {selectedPanelistEmployees.length > 0 && (
              <div className="flex flex-wrap gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700">
                {selectedPanelistEmployees.map((emp: any) => (
                  <span
                    key={emp.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-white dark:bg-zinc-700 border border-slate-200 dark:border-zinc-600 text-slate-800 dark:text-white shadow-2xs"
                  >
                    <span className="font-medium">{emp.name}</span>
                    <span className="text-[10px] text-slate-400">({emp.designation})</span>
                    <button
                      type="button"
                      onClick={() => removePanelist(emp.id)}
                      className="text-slate-400 hover:text-rose-500 transition-colors ml-0.5 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Search active employee directory by name or designation..."
                value={searchEmployee}
                onChange={(e) => {
                  setSearchEmployee(e.target.value);
                  setShowDropdown(true);
                }}
                onFocus={() => setShowDropdown(true)}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            {/* Dropdown list of employees */}
            {showDropdown && (
              <div className="border border-slate-200 dark:border-zinc-700 rounded-xl max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-zinc-800 bg-white dark:bg-zinc-800 shadow-lg">
                {filteredEmployees.length === 0 ? (
                  <div className="p-3 text-center text-xs text-slate-400">No active employees found</div>
                ) : (
                  filteredEmployees.map((emp: any) => {
                    const isSelected = selectedPanelistIds.includes(emp.id);
                    return (
                      <div
                        key={emp.id}
                        onClick={() => togglePanelist(emp.id)}
                        className={`flex items-center justify-between p-2.5 text-xs hover:bg-slate-50 dark:hover:bg-zinc-700/60 cursor-pointer transition-colors ${
                          isSelected ? 'bg-purple-50/70 dark:bg-purple-950/30 font-medium' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-full bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300 font-bold text-[10px] flex items-center justify-center shrink-0">
                            {emp.name?.slice(0, 2).toUpperCase() || 'EM'}
                          </div>
                          <div className="truncate">
                            <p className="text-slate-900 dark:text-white truncate">{emp.name}</p>
                            <p className="text-[10px] text-slate-400 truncate">
                              {emp.designation} · {emp.department}
                            </p>
                          </div>
                        </div>
                        <div
                          className={`w-4 h-4 rounded border flex items-center justify-center ${
                            isSelected
                              ? 'bg-purple-600 border-purple-600 text-white'
                              : 'border-slate-300 dark:border-zinc-600'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3" />}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Conflict Warnings Banner (Non-blocking) */}
          {warnings.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 space-y-2">
              <div className="flex items-start gap-2 text-amber-900 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                <div className="flex-1 text-xs">
                  <p className="font-bold">Panelist Schedule Conflicts Detected</p>
                  <ul className="mt-1 space-y-1 list-disc pl-4 text-[11px] text-amber-800 dark:text-amber-300">
                    {warnings.map((w, idx) => (
                      <li key={idx}>{w.message}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-2 border-t border-amber-200 dark:border-amber-800/60 flex items-center gap-2">
                <input
                  type="checkbox"
                  id="ack-conflict"
                  checked={acknowledgedConflicts}
                  onChange={(e) => setAcknowledgedConflicts(e.target.checked)}
                  className="rounded text-purple-600 focus:ring-purple-500 w-3.5 h-3.5 cursor-pointer"
                />
                <label
                  htmlFor="ack-conflict"
                  className="text-[11px] font-semibold text-amber-900 dark:text-amber-200 cursor-pointer"
                >
                  I acknowledge these warnings and wish to confirm this schedule.
                </label>
              </div>
            </div>
          )}

          {/* Notes / Interview brief */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Notes for Panelists (Instructions, focus areas)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Please evaluate system scalability and previous experience with high concurrency MySQL workloads."
              className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                scheduleMutation.isPending ||
                rescheduleMutation.isPending ||
                selectedPanelistIds.length === 0 ||
                (warnings.length > 0 && !acknowledgedConflicts)
              }
              className={`px-5 py-2 rounded-xl text-xs font-bold text-white transition-all shadow-md cursor-pointer ${
                scheduleMutation.isPending ||
                rescheduleMutation.isPending ||
                selectedPanelistIds.length === 0 ||
                (warnings.length > 0 && !acknowledgedConflicts)
                  ? 'bg-slate-400 dark:bg-zinc-700 cursor-not-allowed shadow-none'
                  : 'bg-purple-600 hover:bg-purple-700 active:scale-95'
              }`}
            >
              {scheduleMutation.isPending || rescheduleMutation.isPending
                ? 'Saving...'
                : isEditing
                ? 'Confirm Reschedule'
                : 'Schedule & Notify Panelists'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
