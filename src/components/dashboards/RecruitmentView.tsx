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
} from 'lucide-react';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { MetricCard } from '../common/MetricCard';

export const RecruitmentView: React.FC = () => {
  const { jobOpenings, candidates, setModalState } = useHRMS();
  const [activeFilter, setActiveFilter] = useState<string>('all');

  return (
    <div className="space-y-6">
      {/* Recruitment KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Active Job Openings"
          value={jobOpenings.length}
          subtitle="6 open positions across 3 teams"
          icon={Briefcase}
          accentColor="brand"
        />
        <MetricCard
          title="Total CVs Ingested"
          value="145"
          subtitle="Naukri, LinkedIn, Career Portal"
          icon={Users}
          trend={{ value: '28 this week', isPositive: true }}
          accentColor="purple"
        />
        <MetricCard
          title="AI Screened Matches"
          value="42"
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
      <div className="bg-gradient-to-r from-accent-600 via-accent-700 to-brand-600 rounded-3xl p-6 text-white shadow-soft flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-accent-200" />
            <h3 className="text-lg font-bold">AI Resume Intelligence Active</h3>
          </div>
          <p className="text-xs text-accent-100 max-w-xl">
            Our neural matching model auto-extracts technical stacks, calculates job requirement correlation scores, and flags duplicate agency submissions.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setModalState((prev) => ({ ...prev, candidateProfile: candidates[0] }))}
          className="bg-white text-accent-800 border-none font-bold text-xs py-2 px-4 shadow-sm shrink-0"
        >
          Review Top Candidate (96%)
        </Button>
      </div>

      {/* Active Requisitions & Candidates */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Candidates List */}
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-primaryText">AI-Screened Candidates</h3>
              <p className="text-xs text-secondaryText">Ranked by algorithm match against active job descriptions</p>
            </div>
            <Badge variant="purple" dot>{candidates.length} Profiles</Badge>
          </div>

          <div className="space-y-3">
            {candidates.map((c) => (
              <div
                key={c.id}
                onClick={() => setModalState((prev) => ({ ...prev, candidateProfile: c }))}
                className="p-4 rounded-2xl bg-slate-50/80 hover:bg-white border border-slate-100 hover:border-accent-200 hover:shadow-soft transition-all cursor-pointer space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={c.avatar}
                      alt={c.name}
                      className="w-11 h-11 rounded-2xl object-cover ring-2 ring-white"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-bold text-primaryText">{c.name}</h4>
                        <Badge variant="neutral" className="text-[10px] py-0">{c.source}</Badge>
                      </div>
                      <p className="text-[11px] text-secondaryText">{c.role} • {c.experience} Exp</p>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-xs font-bold text-brand-700 bg-brand-50 border border-brand-200/50 px-2.5 py-1 rounded-xl">
                      {c.matchScore}% Match
                    </span>
                    <p className="text-[10px] text-secondaryText mt-1 capitalize font-medium">{c.status.replace('_', ' ')}</p>
                  </div>
                </div>

                <p className="text-[11px] text-accent-900 bg-accent-50/80 p-2.5 rounded-xl border border-accent-100/60 leading-relaxed">
                  💡 <strong className="text-accent-800">AI Insight:</strong> {c.aiRecommendation}
                </p>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {c.skills.map((sk) => (
                    <span key={sk} className="text-[10px] font-medium bg-white text-slate-700 px-2 py-0.5 rounded-md border border-slate-200">
                      {sk}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Open Requisitions Column */}
        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-primaryText">Job Openings</h3>
              <Button size="sm" variant="secondary" icon={<Plus className="w-3 h-3" />} className="text-xs py-1">
                Post Job
              </Button>
            </div>
            <p className="text-xs text-secondaryText mb-4">Active company hiring requisitions</p>

            <div className="space-y-3">
              {jobOpenings.map((job) => (
                <div
                  key={job.id}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5"
                >
                  <div className="flex justify-between items-start">
                    <h4 className="text-xs font-bold text-primaryText leading-snug">{job.title}</h4>
                  </div>
                  <p className="text-[11px] text-secondaryText">{job.department} • {job.location}</p>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200/50 text-[11px]">
                    <span className="font-semibold text-primaryText">{job.salaryRange}</span>
                    <span className="text-brand-600 font-semibold">{job.applicantsCount} Applicants</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs text-secondaryText mt-4">
            <p className="font-semibold text-primaryText">Connected Job Boards</p>
            <p className="text-[11px] mt-0.5">Naukri API & LinkedIn Jobs auto-sync enabled.</p>
          </div>
        </Card>
      </div>
    </div>
  );
};
