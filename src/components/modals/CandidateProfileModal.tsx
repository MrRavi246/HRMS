import React from 'react';
import { useHRMS } from '../../context/HRMSContext';
import { MasterModal } from '../common/MasterModal';
import { Sparkles, Phone, Mail, Check } from 'lucide-react';

export const CandidateProfileModal: React.FC = () => {
  const { modalState, setModalState, showToast, updateCandidateStatus } = useHRMS();
  const candidate = modalState.candidateProfile;

  if (!candidate) return null;

  const handleClose = () => {
    setModalState((prev) => ({ ...prev, candidateProfile: null }));
  };

  return (
    <MasterModal
      isOpen={!!candidate}
      onClose={handleClose}
      width="lg"
      leadIcon={
        candidate.avatar ? (
          <img
            src={candidate.avatar}
            alt={candidate.name}
            className="w-10 h-10 rounded-[8px] object-cover ring-1 ring-[#E4E4DE]"
          />
        ) : (
          <div className="w-10 h-10 rounded-[8px] border border-[#E4E4DE] dark:border-[#27282F] bg-[#F2F2EB] dark:bg-zinc-800 flex items-center justify-center font-semibold text-xs text-zinc-700 dark:text-zinc-200">
            {candidate.name.slice(0, 2).toUpperCase()}
          </div>
        )
      }
      title={candidate.name}
      description={`${candidate.role} · ${candidate.source} · ${candidate.experience} experience`}
      headerActions={
        <span className="text-xs font-semibold px-2.5 py-1 rounded-[6px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/60 font-mono">
          {candidate.matchScore}% match
        </span>
      }
      footerLeft={
        <span className="text-xs text-[#71727A] dark:text-zinc-400">
          Source: <strong className="text-zinc-800 dark:text-zinc-200 font-medium">{candidate.source}</strong>
        </span>
      }
      footerRight={
        <>
          <button
            type="button"
            onClick={handleClose}
            className="h-10 px-4 text-xs font-semibold rounded-[8px] border border-[#E4E4DE] dark:border-[#27282F] bg-white dark:bg-[#1C1D22] text-[#141519] dark:text-zinc-200 hover:bg-[#F2F2EC] dark:hover:bg-[#25262C] transition-colors"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              updateCandidateStatus(candidate.id, 'in_interview');
              showToast(`Interview invite scheduled and calendar invite sent to ${candidate.email}!`);
              handleClose();
            }}
            className="h-10 px-4 text-xs font-semibold rounded-[8px] border border-[#E4E4DE] dark:border-[#27282F] bg-white dark:bg-[#1C1D22] text-[#141519] dark:text-zinc-200 hover:bg-[#F2F2EC] dark:hover:bg-[#25262C] transition-colors"
          >
            Schedule interview
          </button>
          <button
            type="button"
            onClick={() => {
              updateCandidateStatus(candidate.id, 'offered');
              showToast(`Candidate ${candidate.name} moved to Offer Extended stage!`);
              handleClose();
            }}
            className="h-10 px-5 text-xs font-semibold rounded-[8px] bg-[#141519] hover:bg-[#25272F] text-white transition-colors"
          >
            Extend offer
          </button>
        </>
      }
    >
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

        {/* AI Analysis Summary */}
        <div className="p-4 rounded-[8px] bg-[#F9F9F6] dark:bg-zinc-900/50 border border-[#E4E4DE] dark:border-[#27282F] space-y-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <h5 className="font-semibold text-xs text-[#141519] dark:text-white">
              AI Evaluation & Assessment Rationale
            </h5>
          </div>
          <p className="text-xs text-[#52535A] dark:text-zinc-300 leading-relaxed">
            {candidate.aiRecommendation}
          </p>
        </div>

        {/* Skills Matched */}
        <div>
          <h5 className="font-medium text-xs text-[#71727A] dark:text-zinc-400 mb-2">
            Verified Technical Competencies
          </h5>
          <div className="flex flex-wrap gap-1.5">
            {candidate.skills.map((sk) => (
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
    </MasterModal>
  );
};
