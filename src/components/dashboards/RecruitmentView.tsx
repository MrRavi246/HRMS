import React, { useState } from 'react';
import { useHRMS } from '../../context/HRMSContext';
import {
  Users,
  Briefcase,
  Sparkles,
  Search,
  Filter,
  Plus,
  ArrowRight,
  Star,
  CheckCircle,
  Building,
  MapPin,
  Clock,
  X,
} from 'lucide-react';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';

export const RecruitmentView: React.FC = () => {
  const { jobOpenings, candidates, setModalState, addJobOpening, showToast } = useHRMS();
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [showPostJobModal, setShowPostJobModal] = useState(false);

  const [newJob, setNewJob] = useState({
    title: '',
    department: 'PRODUCTION',
    location: 'Head Office Plant',
    experience: '2-4 Years',
    vacancies: 1,
    salaryRange: '₹3.5 LPA - ₹5.0 LPA',
  });

  const totalApplicants = jobOpenings.reduce((sum, j) => sum + (j.applicantsCount || 0), 0) + (candidates.length * 12);
  const aiScreenedCount = candidates.filter((c) => (c.matchScore || 0) >= 80).length;
  const uniqueTeamsCount = Math.max(1, new Set(jobOpenings.map((j) => j.department)).size);

  const filteredCandidates = candidates.filter((c) => {
    if (activeFilter === 'all') return true;
    return c.status.toLowerCase().includes(activeFilter.toLowerCase());
  });

  const handleCreateJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newJob.title.trim()) {
      showToast('Please specify a job title.');
      return;
    }
    addJobOpening({
      title: newJob.title,
      department: newJob.department,
      location: newJob.location,
      experience: newJob.experience,
      vacancies: Number(newJob.vacancies) || 1,
      salaryRange: newJob.salaryRange,
    });
    setShowPostJobModal(false);
    setNewJob({
      title: '',
      department: 'PRODUCTION',
      location: 'Head Office Plant',
      experience: '2-4 Years',
      vacancies: 1,
      salaryRange: '₹3.5 LPA - ₹5.0 LPA',
    });
  };

  return (
    <div className="space-y-6">
      {/* Recruitment KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Active Job Openings"
          value={jobOpenings.length}
          subtitle={`${jobOpenings.reduce((sum, j) => sum + (j.vacancies || 1), 0)} open positions across ${uniqueTeamsCount} teams`}
          icon={Briefcase}
          accentColor="brand"
        />
        <MetricCard
          title="Total CVs Ingested"
          value={totalApplicants.toString()}
          subtitle="Naukri, LinkedIn, Career Portal"
          icon={Users}
          trend={{ value: 'Realtime Sync', isPositive: true }}
          accentColor="purple"
        />
        <MetricCard
          title="AI Screened Matches"
          value={aiScreenedCount.toString()}
          subtitle="Match Score > 80%"
          icon={Sparkles}
          accentColor="blue"
        />
        <MetricCard
          title="Avg Time-to-Hire"
          value="18 Days"
          subtitle="4 days faster than benchmark"
          icon={CheckCircle}
          accentColor="amber"
        />
      </div>

      {/* AI Radar Highlight Banner */}
      <div className="rounded-2xl bg-slate-900 dark:bg-[var(--surface-1)] border border-slate-800 dark:border-[var(--color-border)] p-5 text-white shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-semibold tracking-tight">AI Resume Intelligence Active</h3>
          </div>
          <p className="text-xs text-slate-300 dark:text-slate-400 max-w-xl">
            Our neural matching model auto-extracts technical stacks, calculates job requirement correlation scores, and flags duplicate agency submissions.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            if (candidates && candidates.length > 0) {
              setModalState((prev) => ({ ...prev, candidateProfile: candidates[0] }));
            } else {
              showToast('No candidate profiles currently available for review.');
            }
          }}
          className="bg-white hover:bg-slate-100 text-slate-900 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-white border-0 font-medium text-xs py-2 px-4 shadow-2xs shrink-0 cursor-pointer rounded-xl"
        >
          Review Top Candidate (96%)
        </Button>
      </div>

      {/* Active Requisitions & Candidates */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Candidates List */}
        <Card className="lg:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">AI-Screened Candidates</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Ranked by algorithm match against active job descriptions</p>
            </div>
            
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[var(--surface-2)] rounded-xl border border-slate-200/60 dark:border-[var(--color-border)]">
                {['all', 'screened', 'interview', 'offered'].map((f) => (
                  <button
                    key={f}
                    onClick={() => setActiveFilter(f)}
                    className={`px-3 py-1 rounded-lg text-xs font-medium capitalize transition-all cursor-pointer ${
                      activeFilter === f
                        ? 'bg-white dark:bg-[var(--surface-1)] text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <Badge variant="purple" dot>{filteredCandidates.length} Profiles</Badge>
            </div>
          </div>

          <div className="space-y-3">
            {filteredCandidates.map((c) => (
              <div
                key={c.id}
                onClick={() => setModalState((prev) => ({ ...prev, candidateProfile: c }))}
                className="p-4 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] hover:bg-white dark:hover:bg-[var(--surface-1)] border border-slate-200/80 dark:border-[var(--color-border)] hover:border-slate-300 dark:hover:border-slate-600 hover:shadow-2xs transition-all cursor-pointer space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={c.avatar}
                      alt={c.name}
                      className="w-10 h-10 rounded-xl object-cover ring-1 ring-slate-200 dark:ring-slate-700"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-semibold text-slate-900 dark:text-white">{c.name}</h4>
                        <Badge variant="neutral" className="text-[10px] py-0">{c.source}</Badge>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{c.role} • {c.experience} Exp</p>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 px-2.5 py-1 rounded-lg font-mono">
                      {c.matchScore}% Match
                    </span>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 capitalize font-medium">{c.status.replace('_', ' ')}</p>
                  </div>
                </div>

                <p className="text-[11px] text-slate-700 dark:text-slate-300 bg-white dark:bg-[var(--surface-1)] p-2.5 rounded-xl border border-slate-200/80 dark:border-[var(--color-border)] leading-relaxed">
                  <strong className="text-slate-900 dark:text-white font-semibold">AI Insight:</strong> {c.aiRecommendation}
                </p>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {c.skills.map((sk) => (
                    <span key={sk} className="text-[10px] font-medium bg-slate-100 dark:bg-[var(--surface-3)] text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-md border border-slate-200/70 dark:border-[var(--color-border)]">
                      {sk}
                    </span>
                  ))}
                </div>
              </div>
            ))}

            {filteredCandidates.length === 0 && (
              <div className="p-8 text-center bg-slate-50 dark:bg-[var(--surface-2)] rounded-xl border border-dashed border-slate-200 dark:border-[var(--color-border)] text-xs text-slate-500 dark:text-slate-400">
                No candidates in the "{activeFilter}" stage. Click another filter or post a requisition.
              </div>
            )}
          </div>
        </Card>

        {/* Open Requisitions Column */}
        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Job Openings</h3>
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus className="w-3 h-3" />}
                onClick={() => setShowPostJobModal(true)}
                className="text-xs py-1 cursor-pointer rounded-lg"
              >
                Post Job
              </Button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Active company hiring requisitions</p>

            <div className="space-y-3">
              {jobOpenings.map((job) => (
                <div
                  key={job.id}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/80 dark:border-[var(--color-border)] space-y-1.5 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
                >
                  <div className="flex justify-between items-start">
                    <h4 className="text-xs font-semibold text-slate-900 dark:text-white leading-snug">{job.title}</h4>
                    <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800/50">
                      {job.vacancies || 1} Open
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{job.department} • {job.location}</p>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-[var(--color-border)] text-[11px]">
                    <span className="font-semibold text-slate-900 dark:text-white font-mono">{job.salaryRange}</span>
                    <span className="text-slate-600 dark:text-slate-400 font-medium font-mono">{job.applicantsCount} Applicants</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200/80 dark:border-[var(--color-border)] text-xs text-slate-500 dark:text-slate-400 mt-4">
            <p className="font-semibold text-slate-900 dark:text-white">Connected Job Boards</p>
            <p className="text-[11px] mt-0.5 text-slate-500 dark:text-slate-400">Naukri API & LinkedIn Jobs auto-sync enabled for all 6 branches.</p>
          </div>
        </Card>
      </div>

      {/* Post Job Requisition Modal */}
      {showPostJobModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[var(--surface-1)] rounded-2xl p-6 max-w-md w-full border border-slate-200 dark:border-[var(--color-border)] shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[var(--color-border)]">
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
                onClick={() => setShowPostJobModal(false)}
                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-[var(--surface-2)] hover:bg-slate-200 dark:hover:bg-[var(--surface-3)] text-slate-600 dark:text-slate-300 flex items-center justify-center text-xs font-bold transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateJob} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Job Requisition Title</label>
                <input
                  type="text"
                  placeholder="e.g. Senior CNC Operator / Quality Auditor"
                  value={newJob.title}
                  onChange={(e) => setNewJob({ ...newJob, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-xs text-slate-900 dark:text-slate-100 outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-white font-medium"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Department</label>
                  <select
                    value={newJob.department}
                    onChange={(e) => setNewJob({ ...newJob, department: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-xs text-slate-900 dark:text-slate-100 outline-none font-medium"
                  >
                    <option value="PRODUCTION">PRODUCTION</option>
                    <option value="SALES & MARKETING">SALES & MARKETING</option>
                    <option value="ACCOUNT">ACCOUNT</option>
                    <option value="DISPATCH">DISPATCH</option>
                    <option value="QC QA">QC QA</option>
                    <option value="PURCHASE">PURCHASE</option>
                    <option value="HR & ADMIN">HR & ADMIN</option>
                    <option value="IT">IT</option>
                    <option value="NPD">NPD</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Branch Plant</label>
                  <select
                    value={newJob.location}
                    onChange={(e) => setNewJob({ ...newJob, location: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-xs text-slate-900 dark:text-slate-100 outline-none font-medium"
                  >
                    <option value="Head Office Plant">Head Office Plant</option>
                    <option value="Indore Branch">Indore Branch</option>
                    <option value="Pune Plant">Pune Plant</option>
                    <option value="Jaipur Facility">Jaipur Facility</option>
                    <option value="Faridabad Works">Faridabad Works</option>
                    <option value="Bengaluru Hub">Bengaluru Hub</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Experience Required</label>
                  <input
                    type="text"
                    placeholder="e.g. 3-5 Years"
                    value={newJob.experience}
                    onChange={(e) => setNewJob({ ...newJob, experience: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-xs text-slate-900 dark:text-slate-100 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Open Positions</label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={newJob.vacancies}
                    onChange={(e) => setNewJob({ ...newJob, vacancies: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-xs text-slate-900 dark:text-slate-100 outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Annual CTC / Salary Range</label>
                <input
                  type="text"
                  placeholder="e.g. ₹4.5 LPA - ₹6.5 LPA"
                  value={newJob.salaryRange}
                  onChange={(e) => setNewJob({ ...newJob, salaryRange: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[var(--surface-2)] border border-slate-200 dark:border-[var(--color-border)] text-xs text-slate-900 dark:text-slate-100 outline-none font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-[var(--color-border)]">
                <button
                  type="button"
                  onClick={() => setShowPostJobModal(false)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[var(--surface-2)] hover:bg-slate-200 dark:hover:bg-[var(--surface-3)] text-slate-700 dark:text-slate-300 font-semibold cursor-pointer text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-semibold cursor-pointer shadow-2xs text-xs"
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
