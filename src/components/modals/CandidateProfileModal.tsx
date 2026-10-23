import React, { useState } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { MasterModal } from '../common/MasterModal';
import { Avatar } from '../common/Avatar';
import {
  Sparkles,
  Phone,
  Mail,
  Check,
  Clock,
  Briefcase,
  History,
  MapPin,
  Calendar,
  AlertCircle,
  FileText,
} from 'lucide-react';
import { useCandidateActivitiesQuery } from '../../hooks/useHRMSQueries';

export const CandidateProfileModal: React.FC = () => {
  const { modalState, setModalState, showToast, updateCandidateStatus } = useHRMS();
  const candidate = modalState.candidateProfile;

  const [activeTab, setActiveTab] = useState<'overview' | 'timeline' | 'applications'>('overview');

  const { data: activityData, isLoading: isLoadingActivities } = useCandidateActivitiesQuery(
    candidate?.id
  );

  if (!candidate) return null;

  const handleClose = () => {
    setModalState((prev) => ({ ...prev, candidateProfile: null }));
  };

  const applications = activityData?.applications || [];
  const activities = activityData?.activities || [];

  function formatTime(iso: string) {
    try {
      const d = new Date(iso);
      return d.toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return iso;
    }
  }

  return (
    <MasterModal
      isOpen={!!candidate}
      onClose={handleClose}
      width="lg"
      leadIcon={
        <Avatar
          src={candidate.avatar}
          name={candidate.name}
          className="w-10 h-10 rounded-[8px] ring-1 ring-[#E4E4DE]"
        />
      }
      title={candidate.name}
      description={`${candidate.role} · ${candidate.source || 'Talent Pool'} · ${
        candidate.totalExperienceYears !== null && candidate.totalExperienceYears !== undefined
          ? `${candidate.totalExperienceYears} yrs experience`
          : candidate.experience || 'Experience unspecified'
      }`}
      headerActions={
        <span className="text-xs font-semibold px-2.5 py-1 rounded-[6px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/60 font-mono">
          {candidate.matchScore}% match
        </span>
      }
      footerLeft={
        <span className="text-xs text-[#71727A] dark:text-zinc-400">
          Source: <strong className="text-zinc-800 dark:text-zinc-200 font-medium">{candidate.source || 'Direct'}</strong>
        </span>
      }
      footerRight={
        <>
          <button
            type="button"
            onClick={handleClose}
            className="h-9 px-4 text-xs font-semibold rounded-[8px] border border-[#E4E4DE] dark:border-[#27282F] bg-white dark:bg-[#1C1D22] text-[#141519] dark:text-zinc-200 hover:bg-[#F2F2EC] dark:hover:bg-[#25262C] transition-colors cursor-pointer"
          >
            Close
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 text-xs font-medium -mt-2">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`pb-2.5 px-3 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'overview'
                ? 'border-purple-600 text-purple-600 dark:text-purple-400 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Overview & Skills
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('timeline')}
            className={`pb-2.5 px-3 border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              activeTab === 'timeline'
                ? 'border-purple-600 text-purple-600 dark:text-purple-400 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Activity Timeline</span>
            {activities.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-200 dark:bg-slate-800 font-mono">
                {activities.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('applications')}
            className={`pb-2.5 px-3 border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
              activeTab === 'applications'
                ? 'border-purple-600 text-purple-600 dark:text-purple-400 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Job Applications</span>
            {applications.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-200 dark:bg-slate-800 font-mono">
                {applications.length}
              </span>
            )}
          </button>
        </div>

        {/* Tab 1: Overview */}
        {activeTab === 'overview' && (
          <div className="space-y-4">
            {/* Contact Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-[8px] bg-[#F9F9F6] dark:bg-zinc-900/40 border border-[#E4E4DE] dark:border-[#27282F] flex items-center gap-2.5 text-xs text-zinc-700 dark:text-zinc-300">
                <Mail className="w-4 h-4 text-zinc-400 shrink-0" />
                <span className="font-mono truncate">{candidate.email}</span>
              </div>
              <div className="p-3 rounded-[8px] bg-[#F9F9F6] dark:bg-zinc-900/40 border border-[#E4E4DE] dark:border-[#27282F] flex items-center gap-2.5 text-xs text-zinc-700 dark:text-zinc-300">
                <Phone className="w-4 h-4 text-zinc-400 shrink-0" />
                <span className="font-mono">{candidate.phone}</span>
              </div>
            </div>

            {/* Compensation & Location */}
            {(candidate.currentCtc || candidate.expectedCtc || candidate.currentLocation) && (
              <div className="grid grid-cols-3 gap-2 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 block">Current CTC</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {candidate.currentCtc ? `₹${candidate.currentCtc.toLocaleString()} P.A.` : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Expected CTC</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {candidate.expectedCtc ? `₹${candidate.expectedCtc.toLocaleString()} P.A.` : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Location</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">
                    {candidate.currentLocation || '—'}
                  </span>
                </div>
              </div>
            )}

            {/* AI Analysis Summary */}
            <div className="p-4 rounded-[8px] bg-[#F9F9F6] dark:bg-zinc-900/50 border border-[#E4E4DE] dark:border-[#27282F] space-y-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <h5 className="font-semibold text-xs text-[#141519] dark:text-white">
                  Assessment Rationale & AI Evaluation
                </h5>
              </div>
              <p className="text-xs text-[#52535A] dark:text-zinc-300 leading-relaxed">
                {candidate.aiRecommendation ||
                  'Candidate possesses verified industrial competencies, relevant practical domain experience, and matching background profile.'}
              </p>
            </div>

            {/* Skills Matched */}
            <div>
              <h5 className="font-medium text-xs text-[#71727A] dark:text-zinc-400 mb-2">
                Technical Competencies
              </h5>
              <div className="flex flex-wrap gap-1.5">
                {(candidate.skills || []).map((sk) => (
                  <span
                    key={sk}
                    className="bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 px-2.5 py-1 rounded-[6px] font-medium text-xs border border-[#E4E4DE] dark:border-[#27282F] inline-flex items-center gap-1"
                  >
                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    {sk}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Activity Timeline */}
        {activeTab === 'timeline' && (
          <div className="space-y-3">
            {isLoadingActivities ? (
              <div className="py-8 text-center text-xs text-slate-400">Loading activity timeline...</div>
            ) : activities.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 italic">
                No activity logged yet for this candidate.
              </div>
            ) : (
              <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
                {activities.map((act: any) => (
                  <div key={act.id} className="relative space-y-1 text-xs">
                    <span className="absolute -left-6 top-1 w-2.5 h-2.5 rounded-full bg-purple-600 ring-4 ring-white dark:ring-slate-900" />
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {act.type.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {formatTime(act.createdAt)}
                      </span>
                    </div>
                    {act.note && (
                      <p className="text-slate-600 dark:text-slate-300 text-[11px] bg-slate-50 dark:bg-slate-800/60 p-2 rounded-lg border border-slate-100 dark:border-slate-800">
                        {act.note}
                      </p>
                    )}
                    <span className="text-[10px] text-slate-400">
                      Logged by {act.performedByName || 'HR'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Job Applications */}
        {activeTab === 'applications' && (
          <div className="space-y-2.5">
            {isLoadingActivities ? (
              <div className="py-8 text-center text-xs text-slate-400">Loading applications...</div>
            ) : applications.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 italic">
                Candidate has not been attached to any specific job opening yet.
              </div>
            ) : (
              applications.map((app: any) => (
                <div
                  key={app.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                        {app.jobTitle}
                      </h4>
                      <p className="text-[10px] text-slate-400">{app.jobDepartment}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                        {app.stage.replace(/_/g, ' ')}
                      </span>
                      {app.matchScore !== null && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {app.matchScore}%
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                    <span>Call Status: <strong className="uppercase">{app.callStatus}</strong></span>
                    <span>Applied on {formatTime(app.createdAt)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </MasterModal>
  );
};
