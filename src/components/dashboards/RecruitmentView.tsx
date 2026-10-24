import React, { useState, useEffect } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { Candidate, JobOpening } from '../../types/hrms';
import {
  Briefcase,
  Plus,
  Download,
  Info,
  X,
  Check,
  Building,
  MapPin,
  RefreshCw,
  Search,
  Users,
  Sparkles,
  Edit2,
  Kanban,
  ListFilter,
  Layers,
} from 'lucide-react';
import { TalentPoolTab } from './TalentPoolTab';
import { CreateJobModal } from '../modals/CreateJobModal';
import { JobMatchesModal } from './JobMatchesModal';
import { PipelineBoard } from './PipelineBoard';
import { InterviewsTab } from '../recruitment/InterviewsTab';
import { Calendar } from 'lucide-react';
import {
  useJobOpeningsQuery,
  useCreateJobMutation,
  useUpdateJobMutation,
} from '../../hooks/useHRMSQueries';

export const RecruitmentView: React.FC = () => {
  const {
    jobOpenings: contextJobs,
    candidates,
    setModalState,
    updateCandidateStatus,
    refreshRecruitment,
    showToast,
  } = useHRMS();

  const { data: serverJobs, refetch: refetchJobs } = useJobOpeningsQuery();
  const jobOpenings = (serverJobs && serverJobs.length > 0 ? serverJobs : contextJobs) as JobOpening[];

  const [mainTab, setMainTab] = useState<'pipeline' | 'talent_pool' | 'interviews'>('pipeline');
  const [pipelineViewMode, setPipelineViewMode] = useState<'board' | 'list'>('board');
  const [activeFilter, setActiveFilter] = useState<'all' | 'screened' | 'interview' | 'offered'>('all');
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);

  // Modals state
  const [isJobModalOpen, setIsJobModalOpen] = useState(false);
  const [jobToEdit, setJobToEdit] = useState<JobOpening | null>(null);
  const [matchesModalJob, setMatchesModalJob] = useState<JobOpening | null>(null);

  const createJobMutation = useCreateJobMutation();
  const updateJobMutation = useUpdateJobMutation();

  // Set default selected role when jobOpenings load
  useEffect(() => {
    if (jobOpenings.length > 0 && !selectedRoleId) {
      setSelectedRoleId(jobOpenings[0].id);
    }
  }, [jobOpenings, selectedRoleId]);

  const activeJob = jobOpenings.find((j) => j.id === selectedRoleId) || jobOpenings[0];

  // Dynamic calculations
  const openRolesCount = jobOpenings.filter((j) => j.status !== 'closed').length;
  const totalPositionsToFill = jobOpenings.reduce((sum, j) => sum + (j.vacancies || 1), 0);
  const totalApplications = jobOpenings.reduce((sum, j) => sum + (j.applicantsCount || 0), 0);
  const strongMatchesCount = candidates.filter((c) => (c.matchScore || 0) >= 80).length;

  // Filter tabs counts
  const screenedCount = candidates.filter((c) =>
    ['recommended', 'shortlisted', 'screened'].includes((c.status || '').toLowerCase())
  ).length;
  const interviewCount = candidates.filter((c) =>
    (c.status || '').toLowerCase().includes('interview')
  ).length;
  const offeredCount = candidates.filter((c) =>
    (c.status || '').toLowerCase().includes('offer')
  ).length;

  const filteredCandidates = candidates.filter((c) => {
    if (selectedRoleId && pipelineViewMode === 'list') {
      const matchJob = jobOpenings.find((j) => j.id === selectedRoleId);
      if (matchJob && c.role.toLowerCase() !== matchJob.title.toLowerCase()) {
        const cJobId = (c as any).jobOpeningId;
        if (cJobId && cJobId !== selectedRoleId) {
          return false;
        }
      }
    }

    if (activeFilter === 'all') return true;
    if (activeFilter === 'screened') {
      return ['recommended', 'shortlisted', 'screened'].includes((c.status || '').toLowerCase());
    }
    if (activeFilter === 'interview') {
      return (c.status || '').toLowerCase().includes('interview');
    }
    if (activeFilter === 'offered') {
      return (c.status || '').toLowerCase().includes('offer');
    }
    return true;
  });

  const handleExport = () => {
    showToast('Exporting recruitment report...');
  };

  const handleOpenCreateJob = () => {
    setJobToEdit(null);
    setIsJobModalOpen(true);
  };

  const handleOpenEditJob = (job: JobOpening, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setJobToEdit(job);
    setIsJobModalOpen(true);
  };

  const handleOpenMatches = (job: JobOpening, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setMatchesModalJob(job);
  };

  const handleSaveJob = async (jobData: Partial<JobOpening>) => {
    if (jobToEdit) {
      await updateJobMutation.mutateAsync({ id: jobToEdit.id, payload: jobData });
      showToast(`Job requisition "${jobData.title}" updated successfully!`);
    } else {
      const res = await createJobMutation.mutateAsync(jobData);
      showToast(`Job requisition "${jobData.title}" created successfully!`);
      if (res.data?.id) {
        setSelectedRoleId(res.data.id);
      }
    }
    refetchJobs();
    if (refreshRecruitment) refreshRecruitment();
  };

  const getInitials = (name: string): string => {
    if (!name) return '??';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const getStatusBadge = (status?: string): string => {
    if (!status) return 'Screened';
    const s = status.toLowerCase();
    if (s.includes('interview')) return 'Interview';
    if (s.includes('offer')) return 'Offered';
    if (s.includes('reject')) return 'Rejected';
    return 'Screened';
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Recruitment
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Structured requisitions, deterministic JD candidate matching, and pipeline state machine.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium cursor-pointer shadow-2xs transition-colors flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Export</span>
          </button>

          <button
            type="button"
            onClick={handleOpenCreateJob}
            className="h-9 px-4 rounded-lg bg-[#112349] hover:bg-[#1a346b] dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Create Requisition</span>
          </button>
        </div>
      </div>

      {/* Main Tabs */}
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMainTab('pipeline')}
            className={`pb-3 px-3 text-xs font-semibold cursor-pointer border-b-2 transition-colors flex items-center gap-2 ${
              mainTab === 'pipeline'
                ? 'border-purple-600 text-purple-600 dark:border-purple-400 dark:text-purple-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Briefcase className="w-4 h-4" />
            <span>Requisitions & Pipeline</span>
          </button>

          <button
            type="button"
            onClick={() => setMainTab('talent_pool')}
            className={`pb-3 px-3 text-xs font-semibold cursor-pointer border-b-2 transition-colors flex items-center gap-2 ${
              mainTab === 'talent_pool'
                ? 'border-purple-600 text-purple-600 dark:border-purple-400 dark:text-purple-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Talent Pool & Resumes</span>
          </button>

          <button
            type="button"
            onClick={() => setMainTab('interviews')}
            className={`pb-3 px-3 text-xs font-semibold cursor-pointer border-b-2 transition-colors flex items-center gap-2 ${
              mainTab === 'interviews'
                ? 'border-purple-600 text-purple-600 dark:border-purple-400 dark:text-purple-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Interviews & Evaluation</span>
          </button>
        </div>

        {/* View Switcher when in pipeline tab */}
        {mainTab === 'pipeline' && (
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-xs font-medium mb-2">
            <button
              type="button"
              onClick={() => setPipelineViewMode('board')}
              className={`px-3 py-1 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer ${
                pipelineViewMode === 'board'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white font-bold shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Kanban className="w-3.5 h-3.5" />
              <span>Pipeline Board</span>
            </button>
            <button
              type="button"
              onClick={() => setPipelineViewMode('list')}
              className={`px-3 py-1 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer ${
                pipelineViewMode === 'list'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white font-bold shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <ListFilter className="w-3.5 h-3.5" />
              <span>All Candidates</span>
            </button>
          </div>
        )}
      </div>

      {mainTab === 'talent_pool' ? (
        <TalentPoolTab jobOpenings={jobOpenings} showToast={showToast} />
      ) : mainTab === 'interviews' ? (
        <InterviewsTab jobOpenings={jobOpenings} showToast={showToast} />
      ) : (
        <>
          {/* KPI Stats Cards */}
          <div className="bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-slate-800">
              <div className="p-5 sm:p-6">
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Open roles</p>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {openRolesCount}
                  </span>
                  <span className="text-xs text-slate-400">active requisitions</span>
                </div>
              </div>

              <div className="p-5 sm:p-6">
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Positions to fill</p>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {totalPositionsToFill}
                  </span>
                  <span className="text-xs text-slate-400">vacancies</span>
                </div>
              </div>

              <div className="p-5 sm:p-6">
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Total applications</p>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {totalApplications}
                  </span>
                  <span className="text-xs text-slate-400">across roles</span>
                </div>
              </div>

              <div className="p-5 sm:p-6">
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Strong matches</p>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
                    {strongMatchesCount}
                  </span>
                  <span className="text-xs text-slate-400">score ≥ 80%</span>
                </div>
              </div>
            </div>
          </div>

          {/* Conditional View: Pipeline Board vs Legacy Candidates List */}
          {pipelineViewMode === 'board' ? (
            <div className="space-y-4">
              {/* Role Selector Pills */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                  Select Requisition:
                </span>
                {jobOpenings.map((j) => (
                  <button
                    key={j.id}
                    type="button"
                    onClick={() => setSelectedRoleId(j.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all shrink-0 cursor-pointer border ${
                      selectedRoleId === j.id
                        ? 'bg-[#112349] dark:bg-white text-white dark:text-slate-900 border-[#112349] dark:border-white shadow-xs'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{j.title}</span>
                    <span className="ml-1.5 opacity-70 text-[10px]">({j.vacancies || 1} pos)</span>
                  </button>
                ))}
              </div>

              {activeJob ? (
                <PipelineBoard
                  job={activeJob}
                  onOpenMatches={() => handleOpenMatches(activeJob)}
                  onEditJob={() => handleOpenEditJob(activeJob)}
                />
              ) : (
                <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <Briefcase className="w-10 h-10 text-slate-400 mx-auto" />
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    No Job Requisitions Posted
                  </h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Create your first job requisition to start matching candidates from the Talent Pool.
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenCreateJob}
                    className="px-4 py-2 rounded-xl bg-[#112349] text-white text-xs font-semibold"
                  >
                    Create Requisition
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* Legacy Candidates List + Open Roles Sidebar */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Candidates */}
              <div className="lg:col-span-8 bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 sm:p-6 shadow-xs">
                <div className="flex items-center justify-between pb-3">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    Candidates Overview
                  </h2>
                  <div className="flex items-center gap-2">
                    {selectedRoleId && (
                      <button
                        onClick={() => setSelectedRoleId(null)}
                        className="text-xs text-purple-600 dark:text-purple-400 hover:underline cursor-pointer flex items-center gap-1"
                      >
                        Clear role filter
                      </button>
                    )}
                  </div>
                </div>

                {/* Stage Filter Pills */}
                <div className="flex flex-wrap items-center gap-1.5 py-1">
                  <button
                    type="button"
                    onClick={() => setActiveFilter('all')}
                    className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                      activeFilter === 'all'
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    All {candidates.length}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFilter('screened')}
                    className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                      activeFilter === 'screened'
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    Screened {screenedCount}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFilter('interview')}
                    className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                      activeFilter === 'interview'
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    Interview {interviewCount}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFilter('offered')}
                    className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                      activeFilter === 'offered'
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    Offered {offeredCount}
                  </button>
                </div>

                <div className="border-b border-slate-100 dark:border-slate-800/80 my-3" />

                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredCandidates.map((candidate) => {
                    const badgeLabel = getStatusBadge(candidate.status);
                    const initials = getInitials(candidate.name);

                    return (
                      <div
                        key={candidate.id}
                        className="py-5 first:pt-1 last:pb-2 flex flex-col md:flex-row md:items-start justify-between gap-5 transition-colors"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-full bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-bold text-xs flex items-center justify-center shrink-0 select-none">
                              {initials}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setModalState((prev) => ({ ...prev, candidateProfile: candidate }))
                                  }
                                  className="font-semibold text-sm text-slate-900 dark:text-white hover:text-purple-600 transition-colors text-left cursor-pointer"
                                >
                                  {candidate.name}
                                </button>
                                <span className="text-[11px] font-normal px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                  {badgeLabel}
                                </span>
                              </div>

                              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 font-normal">
                                {candidate.role}
                              </p>

                              <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 font-normal">
                                {candidate.experience} experience, applied via {candidate.source}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 mt-3">
                            {candidate.skills.slice(0, 5).map((skill) => (
                              <span
                                key={skill}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-100 dark:border-slate-800 font-normal"
                              >
                                <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                <span>{skill}</span>
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-3 shrink-0">
                          <span className="text-xs font-semibold px-2 py-1 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/60 font-mono">
                            {candidate.matchScore}% match
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Open Roles List */}
              <div className="lg:col-span-4 space-y-5">
                <div className="bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 shadow-xs">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800/60">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Open roles
                    </h2>
                    <span className="text-xs text-slate-400 dark:text-slate-500">
                      {totalPositionsToFill} positions
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {jobOpenings.map((job) => {
                      const isSelected = selectedRoleId === job.id;
                      return (
                        <div
                          key={job.id}
                          className={`py-3.5 first:pt-3 last:pb-1 transition-colors rounded-lg px-2 -mx-1 ${
                            isSelected
                              ? 'bg-purple-50/60 dark:bg-purple-950/30'
                              : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <h3
                              onClick={() => setSelectedRoleId(job.id)}
                              className="text-xs font-semibold text-slate-900 dark:text-white leading-snug hover:text-purple-600 cursor-pointer"
                            >
                              {job.title}
                            </h3>
                            <button
                              type="button"
                              onClick={(e) => handleOpenEditJob(job, e)}
                              className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                              title="Edit Job Requisition"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {job.department}, {job.location}
                          </p>

                          <div className="flex items-center justify-between text-xs mt-2 text-slate-600 dark:text-slate-300">
                            <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                              <span>
                                <strong className="font-semibold text-slate-900 dark:text-white">
                                  {job.vacancies || 1}
                                </strong>{' '}
                                to fill
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => handleOpenMatches(job, e)}
                              className="px-2 py-1 rounded bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 text-purple-700 dark:text-purple-300 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <Sparkles className="w-3 h-3" />
                              <span>Find Matches</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Modals */}
      {isJobModalOpen && (
        <CreateJobModal
          isOpen={isJobModalOpen}
          onClose={() => setIsJobModalOpen(false)}
          onSubmit={handleSaveJob}
          initialJob={jobToEdit}
        />
      )}

      {matchesModalJob && (
        <JobMatchesModal
          isOpen={!!matchesModalJob}
          onClose={() => setMatchesModalJob(null)}
          job={matchesModalJob}
          onShortlistSuccess={() => {
            if (refreshRecruitment) refreshRecruitment();
            refetchJobs();
          }}
        />
      )}
    </div>
  );
};
