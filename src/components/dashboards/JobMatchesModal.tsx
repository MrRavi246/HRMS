import React, { useState } from 'react';
import {
  X,
  Sparkles,
  Check,
  AlertCircle,
  MapPin,
  Briefcase,
  SlidersHorizontal,
  Users,
  CheckSquare,
  Square,
  ExternalLink,
  ChevronRight,
} from 'lucide-react';
import { JobOpening, JobMatchCandidate } from '../../types/hrms';
import { useJobMatchesQuery, useShortlistCandidatesMutation } from '../../hooks/useHRMSQueries';
import { useHRMS } from '../../context/HRMSContext';

interface JobMatchesModalProps {
  isOpen: boolean;
  onClose: () => void;
  job: JobOpening;
  onShortlistSuccess?: () => void;
}

export const JobMatchesModal: React.FC<JobMatchesModalProps> = ({
  isOpen,
  onClose,
  job,
  onShortlistSuccess,
}) => {
  const { showToast, setModalState } = useHRMS();

  const [minScore, setMinScore] = useState<number>(0);
  const [locationFilter, setLocationFilter] = useState<string>('');
  const [minExpFilter, setMinExpFilter] = useState<string>('');
  const [maxExpFilter, setMaxExpFilter] = useState<string>('');
  const [hideShortlisted, setHideShortlisted] = useState<boolean>(false);

  const [selectedCandidateIds, setSelectedCandidateIds] = useState<string[]>([]);

  const { data, isLoading, refetch } = useJobMatchesQuery(job.id, {
    minScore,
    location: locationFilter || undefined,
    minExp: minExpFilter ? Number(minExpFilter) : undefined,
    maxExp: maxExpFilter ? Number(maxExpFilter) : undefined,
    includeApplied: true,
  });

  const shortlistMutation = useShortlistCandidatesMutation();

  if (!isOpen) return null;

  const matches: JobMatchCandidate[] = data?.matches || [];

  const filteredMatches = matches.filter((m) => {
    if (hideShortlisted && m.stage && m.stage !== 'new') {
      return false;
    }
    return true;
  });

  const allFilteredSelected =
    filteredMatches.length > 0 &&
    filteredMatches.every((m) => selectedCandidateIds.includes(m.candidateId));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedCandidateIds([]);
    } else {
      setSelectedCandidateIds(filteredMatches.map((m) => m.candidateId));
    }
  };

  const toggleSelectCandidate = (candidateId: string) => {
    if (selectedCandidateIds.includes(candidateId)) {
      setSelectedCandidateIds(selectedCandidateIds.filter((id) => id !== candidateId));
    } else {
      setSelectedCandidateIds([...selectedCandidateIds, candidateId]);
    }
  };

  const handleShortlistSelected = async () => {
    if (selectedCandidateIds.length === 0) return;
    try {
      const res = await shortlistMutation.mutateAsync({
        jobId: job.id,
        candidateIds: selectedCandidateIds,
      });
      showToast(
        `Successfully shortlisted ${res.data?.shortlistedCount || selectedCandidateIds.length} candidate(s) for ${job.title}!`
      );
      setSelectedCandidateIds([]);
      refetch();
      if (onShortlistSuccess) onShortlistSuccess();
    } catch (err: any) {
      showToast(err?.message || 'Failed to shortlist candidates');
    }
  };

  const handleOpenCandidateProfile = (candidate: any) => {
    setModalState((prev) => ({
      ...prev,
      candidateProfile: candidate,
    }));
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 z-50 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-4xl w-full h-[92vh] flex flex-col border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-600 text-white flex items-center justify-center shadow-md">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Ranked Candidates for {job.title}
                </h3>
                {data?.matches?.[0]?.derivedFromJd && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                    JD Auto-Scored
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Deterministic matching engine: 50% required skills · 20% experience · 10% keyword cosine · 10% preferred · 5% education · 5% location
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Toolbar */}
        <div className="px-6 py-3 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3 shrink-0 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-semibold text-slate-600 dark:text-slate-400">Min Score:</span>
              <select
                value={minScore}
                onChange={(e) => setMinScore(Number(e.target.value))}
                className="px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-medium outline-none"
              >
                <option value={0}>All Scores (0%+)</option>
                <option value={50}>50%+ Fair Match</option>
                <option value={70}>70%+ Strong Match</option>
                <option value={85}>85%+ Top Tier</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-slate-600 dark:text-slate-400">Location:</span>
              <input
                type="text"
                placeholder="Filter city..."
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                className="px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 w-28 outline-none"
              />
            </div>

            <label className="flex items-center gap-1.5 cursor-pointer font-medium text-slate-700 dark:text-slate-300 select-none">
              <input
                type="checkbox"
                checked={hideShortlisted}
                onChange={(e) => setHideShortlisted(e.target.checked)}
                className="rounded text-purple-600 focus:ring-purple-500"
              />
              <span>Hide already shortlisted</span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleSelectAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium transition-colors cursor-pointer"
            >
              {allFilteredSelected ? (
                <CheckSquare className="w-3.5 h-3.5 text-purple-600" />
              ) : (
                <Square className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span>{allFilteredSelected ? 'Deselect All' : 'Select All'}</span>
            </button>
          </div>
        </div>

        {/* Scrollable Ranked Candidates List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3 divide-y divide-slate-100 dark:divide-slate-800/60">
          {isLoading ? (
            <div className="py-20 text-center space-y-3">
              <div className="w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs text-slate-500 font-medium">
                Evaluating candidate competencies, experience fit, and semantic relevance...
              </p>
            </div>
          ) : filteredMatches.length === 0 ? (
            <div className="py-20 text-center space-y-2">
              <Users className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                No matching candidates found
              </p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Try lowering the minimum match score or clearing location filters. You can also upload more resumes in the Talent Pool tab.
              </p>
            </div>
          ) : (
            filteredMatches.map((m) => {
              const isSelected = selectedCandidateIds.includes(m.candidateId);
              const score = m.overallScore;

              const scoreColor =
                score >= 80
                  ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800'
                  : score >= 60
                  ? 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-800'
                  : 'text-slate-700 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700';

              const ringBorderColor =
                score >= 80 ? 'border-emerald-500' : score >= 60 ? 'border-amber-500' : 'border-slate-400';

              return (
                <div
                  key={m.candidateId}
                  className={`pt-3 first:pt-0 p-3.5 rounded-xl transition-colors border ${
                    isSelected
                      ? 'border-purple-300 dark:border-purple-800 bg-purple-50/40 dark:bg-purple-950/20'
                      : 'border-transparent hover:border-slate-200 dark:hover:border-slate-800 hover:bg-slate-50/50 dark:hover:bg-slate-800/30'
                  }`}
                >
                  <div className="flex items-start gap-4">
                    {/* Checkbox */}
                    <button
                      type="button"
                      onClick={() => toggleSelectCandidate(m.candidateId)}
                      className="mt-1 text-slate-400 hover:text-purple-600 cursor-pointer"
                    >
                      {isSelected ? (
                        <CheckSquare className="w-4 h-4 text-purple-600" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>

                    {/* Circular Score Badge */}
                    <div
                      className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center shrink-0 border-2 font-mono font-bold ${scoreColor} ${ringBorderColor}`}
                    >
                      <span className="text-base leading-none">{score}%</span>
                      <span className="text-[9px] uppercase tracking-wider font-sans font-semibold opacity-80">
                        Match
                      </span>
                    </div>

                    {/* Candidate Details & Match Rationale */}
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4
                              onClick={() => handleOpenCandidateProfile(m.candidate)}
                              className="text-sm font-bold text-slate-900 dark:text-white hover:text-purple-600 dark:hover:text-purple-400 cursor-pointer transition-colors"
                            >
                              {m.candidate.name}
                            </h4>
                            {m.stage && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 uppercase">
                                {m.stage.replace(/_/g, ' ')}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {m.candidate.currentDesignation || m.candidate.role} ·{' '}
                            {m.candidate.totalExperienceYears !== null
                              ? `${m.candidate.totalExperienceYears} yrs experience`
                              : 'Experience unspecified'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenCandidateProfile(m.candidate)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                          >
                            <span>Profile</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      {/* Criteria Breakdown Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] pt-1">
                        {/* Required Skills */}
                        <div className="space-y-1">
                          <span className="font-semibold text-slate-500">Required Skills:</span>
                          <div className="flex flex-wrap gap-1">
                            {m.breakdown.matchedRequired.map((sk) => (
                              <span
                                key={sk}
                                className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-medium inline-flex items-center gap-0.5"
                              >
                                <Check className="w-2.5 h-2.5" />
                                {sk}
                              </span>
                            ))}
                            {m.breakdown.missingRequired.map((sk) => (
                              <span
                                key={sk}
                                className="px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[10px] font-medium line-through opacity-80"
                                title="Missing required skill"
                              >
                                {sk}
                              </span>
                            ))}
                            {m.breakdown.matchedRequired.length === 0 &&
                              m.breakdown.missingRequired.length === 0 && (
                                <span className="text-slate-400">No specific required skills</span>
                              )}
                          </div>
                        </div>

                        {/* Preferred Skills */}
                        <div className="space-y-1">
                          <span className="font-semibold text-slate-500">Preferred Skills:</span>
                          <div className="flex flex-wrap gap-1">
                            {m.breakdown.matchedPreferred.map((sk) => (
                              <span
                                key={sk}
                                className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-[10px] font-medium"
                              >
                                {sk}
                              </span>
                            ))}
                            {m.breakdown.matchedPreferred.length === 0 && (
                              <span className="text-slate-400">None matched</span>
                            )}
                          </div>
                        </div>

                        {/* Fit & Location */}
                        <div className="space-y-1">
                          <span className="font-semibold text-slate-500">Fit & Location:</span>
                          <div className="flex flex-wrap gap-1 items-center">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                                m.breakdown.experience.fit === 'perfect'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : m.breakdown.experience.fit === 'under'
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              Exp: {m.breakdown.experience.fit}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                                m.breakdown.locationMatch
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                            >
                              <MapPin className="w-2.5 h-2.5 inline mr-0.5" />
                              {m.candidate.currentLocation || 'Unknown'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Sticky Action Footer */}
        <div className="px-6 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 flex items-center justify-between shrink-0">
          <div className="text-xs text-slate-600 dark:text-slate-300 font-medium">
            <span className="font-bold text-slate-900 dark:text-white">
              {selectedCandidateIds.length}
            </span>{' '}
            of {filteredMatches.length} candidates selected
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer text-xs transition-colors"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleShortlistSelected}
              disabled={selectedCandidateIds.length === 0 || shortlistMutation.isPending}
              className={`px-5 py-2 rounded-lg font-semibold text-xs transition-colors inline-flex items-center gap-2 cursor-pointer shadow-xs ${
                selectedCandidateIds.length > 0 && !shortlistMutation.isPending
                  ? 'bg-purple-600 hover:bg-purple-700 text-white'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              {shortlistMutation.isPending ? (
                <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              Shortlist {selectedCandidateIds.length > 0 ? `(${selectedCandidateIds.length})` : ''} Candidates
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
