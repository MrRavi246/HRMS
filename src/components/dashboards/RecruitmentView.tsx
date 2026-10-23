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
} from 'lucide-react';
import { TalentPoolTab } from './TalentPoolTab';

export const RecruitmentView: React.FC = () => {
  const {
    jobOpenings,
    candidates,
    setModalState,
    addJobOpening,
    updateCandidateStatus,
    refreshRecruitment,
    showToast,
  } = useHRMS();

  const [mainTab, setMainTab] = useState<'pipeline' | 'talent_pool'>('pipeline');
  const [activeFilter, setActiveFilter] = useState<'all' | 'screened' | 'interview' | 'offered'>('all');
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [showPostJobModal, setShowPostJobModal] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const [newJob, setNewJob] = useState({
    title: '',
    department: 'Engineering',
    location: 'Bangalore, hybrid',
    experience: '3-5 Years',
    vacancies: 1,
    salaryRange: '₹12–18 LPA',
  });

  // On mount, refresh recruitment data from backend to ensure real-time dynamic sync
  useEffect(() => {
    if (refreshRecruitment) {
      refreshRecruitment().catch(() => {});
    }
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      if (refreshRecruitment) {
        await refreshRecruitment();
      }
      showToast('Recruitment pipeline synced with backend.');
    } catch {
      showToast('Synced with local cache.');
    } finally {
      setIsRefreshing(false);
    }
  };

  // Dynamic calculations from backend data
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

  // Filtered candidate list
  const filteredCandidates = candidates.filter((c) => {
    // Optional role filter from Open Roles sidebar
    if (selectedRoleId) {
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

  // Handle stage transitions
  const handleMoveStage = async (candidate: Candidate, e: React.MouseEvent) => {
    e.stopPropagation();
    const status = (candidate.status || '').toLowerCase();
    let nextStatus: Candidate['status'] = 'in_interview';
    let message = '';

    if (['recommended', 'shortlisted', 'screened'].includes(status)) {
      nextStatus = 'in_interview';
      message = `${candidate.name} moved to interview stage.`;
    } else if (status.includes('interview')) {
      nextStatus = 'offered';
      message = `Offer extended to ${candidate.name}.`;
    } else if (status.includes('offer')) {
      showToast(`${candidate.name} is already in the offer stage.`);
      return;
    }

    await updateCandidateStatus(candidate.id, nextStatus);
    showToast(message);
  };

  // CSV Export
  const handleExport = () => {
    try {
      const headers = ['ID', 'Name', 'Role', 'Email', 'Phone', 'Experience', 'Source', 'Match Score', 'Status', 'Skills'];
      const rows = candidates.map((c) => [
        `"${c.id}"`,
        `"${c.name}"`,
        `"${c.role}"`,
        `"${c.email}"`,
        `"${c.phone}"`,
        `"${c.experience}"`,
        `"${c.source}"`,
        `"${c.matchScore}%"`,
        `"${c.status}"`,
        `"${(c.skills || []).join(', ')}"`,
      ]);

      const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `recruitment_candidates_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast('Exported recruitment candidate pipeline to CSV.');
    } catch {
      showToast('Unable to export recruitment data.');
    }
  };

  const handleCreateJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newJob.title.trim()) {
      showToast('Please specify a job requisition title.');
      return;
    }
    addJobOpening({
      title: newJob.title.trim(),
      department: newJob.department,
      location: newJob.location,
      experience: newJob.experience,
      vacancies: Number(newJob.vacancies) || 1,
      salaryRange: newJob.salaryRange,
    });
    setShowPostJobModal(false);
    setNewJob({
      title: '',
      department: 'Engineering',
      location: 'Bangalore, hybrid',
      experience: '3-5 Years',
      vacancies: 1,
      salaryRange: '₹12–18 LPA',
    });
  };

  const getInitials = (name: string) => {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const getStatusBadge = (status: string) => {
    const s = (status || '').toLowerCase();
    if (s.includes('interview')) {
      return 'Interview';
    }
    if (s.includes('offer')) {
      return 'Offered';
    }
    if (s.includes('reject')) {
      return 'Rejected';
    }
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
            Open roles, applicants and where each candidate stands.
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
            onClick={() => setShowPostJobModal(true)}
            className="h-9 px-4 rounded-lg bg-[#112349] hover:bg-[#1a346b] dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Post a job</span>
          </button>
        </div>
      </div>
      {/* View Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setMainTab('pipeline')}
          className={`pb-3 px-3 text-xs font-semibold cursor-pointer border-b-2 transition-colors flex items-center gap-2 ${
            mainTab === 'pipeline'
              ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <Briefcase className="w-4 h-4" />
          <span>Open Roles & Pipeline</span>
        </button>

        <button
          type="button"
          onClick={() => setMainTab('talent_pool')}
          className={`pb-3 px-3 text-xs font-semibold cursor-pointer border-b-2 transition-colors flex items-center gap-2 ${
            mainTab === 'talent_pool'
              ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Talent Pool & Resumes</span>
        </button>
      </div>

      {mainTab === 'talent_pool' ? (
        <TalentPoolTab jobOpenings={jobOpenings} showToast={showToast} />
      ) : (
        <>
          {/* KPI Stats Cards - Single responsive panel with subtle dividers matching reference */}
          <div className="bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-slate-800">
          {/* Card 1: Open roles */}
          <div className="p-5 sm:p-6">
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Open roles</p>
            <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight mt-1.5">
              {openRolesCount}
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
              {totalPositionsToFill} positions to fill
            </p>
          </div>

          {/* Card 2: Applications */}
          <div className="p-5 sm:p-6">
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Applications</p>
            <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight mt-1.5">
              {totalApplications}
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
              Across all open roles
            </p>
          </div>

          {/* Card 3: Strong matches */}
          <div className="p-5 sm:p-6">
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Strong matches</p>
            <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight mt-1.5">
              {strongMatchesCount}
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
              Resume match 80% or higher
            </p>
          </div>

          {/* Card 4: Average time to hire */}
          <div className="p-5 sm:p-6">
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Average time to hire</p>
            <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight mt-1.5">
              18 days
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
              From application to offer
            </p>
          </div>
        </div>
      </div>

      {/* Main Two-Column Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Candidates (approx 8 of 12 cols) */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 sm:p-6 shadow-xs">
          {/* Header */}
          <div className="flex items-center justify-between pb-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Candidates
            </h2>
            <div className="flex items-center gap-2">
              {selectedRoleId && (
                <button
                  onClick={() => setSelectedRoleId(null)}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline cursor-pointer flex items-center gap-1"
                >
                  Clear role filter
                </button>
              )}
              <span className="text-xs text-slate-400 dark:text-slate-500">
                All roles, best match first
              </span>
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
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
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
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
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
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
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
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Offered {offeredCount}
            </button>
          </div>

          {/* Divider */}
          <div className="border-b border-slate-100 dark:border-slate-800/80 my-3" />

          {/* Candidate Items List */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {filteredCandidates.map((candidate) => {
              const status = (candidate.status || '').toLowerCase();
              const badgeLabel = getStatusBadge(candidate.status);
              const initials = getInitials(candidate.name);

              return (
                <div
                  key={candidate.id}
                  className="py-5 first:pt-1 last:pb-2 flex flex-col md:flex-row md:items-start justify-between gap-5 transition-colors"
                >
                  {/* Left: Avatar + Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start gap-3">
                      {/* Initials Avatar matching reference soft blue circles */}
                      <div className="w-10 h-10 rounded-full bg-[#e8f1fc] dark:bg-blue-950/60 text-[#1d64c2] dark:text-blue-300 font-bold text-xs flex items-center justify-center shrink-0 select-none">
                        {initials}
                      </div>

                      {/* Header details */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setModalState((prev) => ({ ...prev, candidateProfile: candidate }))}
                            className="font-semibold text-sm text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 transition-colors text-left cursor-pointer"
                          >
                            {candidate.name}
                          </button>
                          <span className="text-[11px] font-normal px-2 py-0.5 rounded bg-[#f1f3f6] dark:bg-slate-800 text-slate-600 dark:text-slate-300">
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

                    {/* AI Recommendation / Note */}
                    {candidate.aiRecommendation && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-3 leading-relaxed">
                        {candidate.aiRecommendation}
                      </p>
                    )}

                    {/* Skill Tags */}
                    {candidate.skills && candidate.skills.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 mt-3">
                        {candidate.skills.map((skill) => (
                          <span
                            key={skill}
                            className="bg-[#f3f4f6] dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] px-2.5 py-0.5 rounded font-normal"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Right: Resume match score + Action Buttons */}
                  <div className="flex flex-col items-end shrink-0 min-w-[140px] pt-0.5">
                    {/* Resume match percentage and progress bar */}
                    <div className="w-full">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500 dark:text-slate-400">Resume match</span>
                        <span className="font-bold text-slate-900 dark:text-white ml-2">
                          {candidate.matchScore}%
                        </span>
                      </div>
                      <div className="w-full h-1 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mt-1">
                        <div
                          className="h-full bg-[#112349] dark:bg-slate-200 rounded-full transition-all duration-300"
                          style={{ width: `${Math.min(100, Math.max(0, candidate.matchScore))}%` }}
                        />
                      </div>
                    </div>

                    {/* Action button */}
                    {status.includes('offer') ? (
                      <div className="w-full mt-3 py-1.5 px-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/50 text-xs font-medium text-emerald-700 dark:text-emerald-300 text-center flex items-center justify-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        <span>Offered</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => handleMoveStage(candidate, e)}
                        className="w-full mt-3 py-1.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors shadow-2xs text-center cursor-pointer"
                      >
                        {status.includes('interview') ? 'Move to offered' : 'Move to interview'}
                      </button>
                    )}

                    {/* View Profile link */}
                    <button
                      type="button"
                      onClick={() => setModalState((prev) => ({ ...prev, candidateProfile: candidate }))}
                      className="text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium cursor-pointer transition-colors mt-2 text-center"
                    >
                      View profile
                    </button>
                  </div>
                </div>
              );
            })}

            {filteredCandidates.length === 0 && (
              <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                <p>No candidates found matching the selected filter.</p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveFilter('all');
                    setSelectedRoleId(null);
                  }}
                  className="mt-2 text-blue-600 dark:text-blue-400 font-medium hover:underline cursor-pointer"
                >
                  View all candidates
                </button>
              </div>
            )}
          </div>

          {/* Bottom Info Banner */}
          <div className="mt-6 p-3 rounded-xl bg-[#f8fafc] dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80 flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400">
            <Info className="w-4 h-4 shrink-0 text-slate-400" />
            <p className="leading-relaxed">
              Match scores compare each resume against the job requirements. Treat them as a starting point and review the profile before moving anyone forward.
            </p>
          </div>
        </div>

        {/* Right Column: Open roles & Job boards (approx 4 of 12 cols) */}
        <div className="lg:col-span-4 space-y-5">
          {/* Open Roles Card */}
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
                    onClick={() => setSelectedRoleId(isSelected ? null : job.id)}
                    className={`py-3.5 first:pt-3 last:pb-1 cursor-pointer transition-colors rounded-lg px-1.5 -mx-1.5 ${
                      isSelected
                        ? 'bg-blue-50/60 dark:bg-blue-950/30'
                        : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-xs font-semibold text-slate-900 dark:text-white leading-snug">
                        {job.title}
                      </h3>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {job.department}, {job.location}
                    </p>

                    <div className="flex items-center justify-between text-xs mt-2 text-slate-600 dark:text-slate-300">
                      <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                        <span>
                          <strong className="font-semibold text-slate-900 dark:text-white">
                            {job.applicantsCount || 0}
                          </strong>{' '}
                          applicants
                        </span>
                        <span>
                          <strong className="font-semibold text-slate-900 dark:text-white">
                            {job.vacancies || 1}
                          </strong>{' '}
                          to fill
                        </span>
                      </div>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {job.salaryRange}
                      </span>
                    </div>
                  </div>
                );
              })}

              {jobOpenings.length === 0 && (
                <div className="py-6 text-center text-xs text-slate-400">
                  No active job openings currently posted.
                </div>
              )}
            </div>
          </div>

          {/* Connected Job Boards Card */}
          <div className="bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 shadow-xs">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3.5">
              Job boards
            </h2>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                  <span className="font-medium text-slate-800 dark:text-slate-200">Naukri</span>
                </div>
                <span className="text-slate-400 dark:text-slate-500">Syncing</span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                  <span className="font-medium text-slate-800 dark:text-slate-200">LinkedIn Jobs</span>
                </div>
                <span className="text-slate-400 dark:text-slate-500">Syncing</span>
              </div>
            </div>

            <p className="text-xs text-slate-400 dark:text-slate-500 mt-4 leading-relaxed">
              New applications arrive here automatically for all 6 branches.
            </p>
          </div>
        </div>
      </div>
        </>
      )}

      {/* Post Job Requisition Modal */}
      {showPostJobModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 flex items-center justify-center font-semibold">
                  <Briefcase className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Create Job Requisition</h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">Post open vacancy to ATS pipeline</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPostJobModal(false)}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center text-xs font-bold transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateJob} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Job Requisition Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. Senior Full Stack Engineer"
                  value={newJob.title}
                  onChange={(e) => setNewJob({ ...newJob, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-white font-medium"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Department
                  </label>
                  <select
                    value={newJob.department}
                    onChange={(e) => setNewJob({ ...newJob, department: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 outline-none font-medium"
                  >
                    <option value="Engineering">Engineering</option>
                    <option value="Design and UX">Design and UX</option>
                    <option value="People and Culture">People and Culture</option>
                    <option value="PRODUCTION">PRODUCTION</option>
                    <option value="SALES & MARKETING">SALES & MARKETING</option>
                    <option value="ACCOUNT">ACCOUNT</option>
                    <option value="DISPATCH">DISPATCH</option>
                    <option value="QC QA">QC QA</option>
                    <option value="PURCHASE">PURCHASE</option>
                    <option value="IT">IT</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Location & Work Mode
                  </label>
                  <select
                    value={newJob.location}
                    onChange={(e) => setNewJob({ ...newJob, location: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 outline-none font-medium"
                  >
                    <option value="Bangalore, hybrid">Bangalore, hybrid</option>
                    <option value="Bangalore, on-site">Bangalore, on-site</option>
                    <option value="Mumbai, on-site">Mumbai, on-site</option>
                    <option value="Head Office Plant">Head Office Plant</option>
                    <option value="Pune Plant">Pune Plant</option>
                    <option value="Faridabad Works">Faridabad Works</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Experience Required
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 4-7 Years"
                    value={newJob.experience}
                    onChange={(e) => setNewJob({ ...newJob, experience: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Open Positions
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={newJob.vacancies}
                    onChange={(e) => setNewJob({ ...newJob, vacancies: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Annual CTC / Salary Range
                </label>
                <input
                  type="text"
                  placeholder="e.g. ₹18–26 LPA"
                  value={newJob.salaryRange}
                  onChange={(e) => setNewJob({ ...newJob, salaryRange: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 outline-none font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowPostJobModal(false)}
                  className="px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer text-xs transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#112349] hover:bg-[#1a346b] dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-semibold cursor-pointer shadow-2xs text-xs transition-colors"
                >
                  Publish Requisition
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
