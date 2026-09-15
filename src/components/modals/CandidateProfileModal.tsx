import React from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Sparkles, Phone, Mail, Award, CheckCircle, FileText } from 'lucide-react';
import { Badge } from '../common/Badge';

export const CandidateProfileModal: React.FC = () => {
  const { modalState, setModalState, showToast } = useHRMS();
  const candidate = modalState.candidateProfile;

  if (!candidate) return null;

  return (
    <Modal
      isOpen={!!candidate}
      onClose={() => setModalState((prev) => ({ ...prev, candidateProfile: null }))}
      title="Candidate 360° Profile & AI Assessment"
      subtitle={`Applicant: ${candidate.name} (${candidate.source})`}
      maxWidth="xl"
    >
      <div className="space-y-4 text-xs">
        {/* Candidate Header */}
        <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 border border-slate-100">
          <div className="flex items-center gap-3">
            <img src={candidate.avatar} alt={candidate.name} className="w-12 h-12 rounded-2xl object-cover ring-2 ring-white" />
            <div>
              <h4 className="text-sm font-bold text-primaryText">{candidate.name}</h4>
              <p className="text-secondaryText text-[11px]">{candidate.role} • {candidate.experience} Total Experience</p>
              <div className="flex items-center gap-3 text-[10px] text-slate-500 mt-1">
                <span className="flex items-center gap-1"><Mail className="w-3 h-3" /> {candidate.email}</span>
                <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {candidate.phone}</span>
              </div>
            </div>
          </div>
          <div className="text-right">
            <span className="text-xs font-bold text-brand-700 bg-brand-50 border border-brand-200/50 px-3 py-1 rounded-xl">
              {candidate.matchScore}% Match
            </span>
          </div>
        </div>

        {/* AI Analysis Summary */}
        <div className="p-4 rounded-2xl bg-accent-50/70 border border-accent-200/60 space-y-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-accent-700" />
            <h5 className="font-bold text-accent-900 text-xs">AI Evaluation & Shortlisting Rationale</h5>
          </div>
          <p className="text-accent-800 leading-relaxed text-[11px]">
            {candidate.aiRecommendation}
          </p>
        </div>

        {/* Skills Matched */}
        <div>
          <h5 className="font-bold text-primaryText mb-1.5 uppercase text-[10px] tracking-wider text-secondaryText">
            Verified Technical Competencies
          </h5>
          <div className="flex flex-wrap gap-1.5">
            {candidate.skills.map((sk) => (
              <span key={sk} className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg font-medium text-xs border border-slate-200/60">
                ✓ {sk}
              </span>
            ))}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setModalState((prev) => ({ ...prev, candidateProfile: null }))}
          >
            Close
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              showToast(`Interview invite scheduled and calendar invite sent to ${candidate.email}!`);
              setModalState((prev) => ({ ...prev, candidateProfile: null }));
            }}
          >
            Schedule Interview
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              showToast(`Candidate ${candidate.name} moved to Offer Extended stage!`);
              setModalState((prev) => ({ ...prev, candidateProfile: null }));
            }}
          >
            Extend Offer
          </Button>
        </div>
      </div>
    </Modal>
  );
};
