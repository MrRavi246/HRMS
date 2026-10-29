import React, { useState, useEffect, useMemo } from 'react';
import {
  Briefcase,
  X,
  Sparkles,
  Plus,
  Check,
  AlertCircle,
  HelpCircle,
  Layers,
  GraduationCap,
  RefreshCw,
} from 'lucide-react';
import { JobOpening } from '../../types/hrms';
import { ALL_CANONICAL_SKILLS, suggestSkillsFromText } from '../../data/skills';
import { recruitmentService } from '../../services/api';
import { getDiffPayload } from '../../utils/partialUpdate';

interface CreateJobModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (jobData: Partial<JobOpening>) => Promise<void>;
  initialJob?: JobOpening | null;
}

export const CreateJobModal: React.FC<CreateJobModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  initialJob,
}) => {
  const isEditMode = !!initialJob;

  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('PRODUCTION');
  const [location, setLocation] = useState('Head Office Plant');
  const [experience, setExperience] = useState('3-5 Years');
  const [vacancies, setVacancies] = useState<number>(1);
  const [salaryRange, setSalaryRange] = useState('₹4,00,000 - ₹7,00,000 P.A.');
  const [minExp, setMinExp] = useState<string>('3');
  const [maxExp, setMaxExp] = useState<string>('5');
  const [educationRequired, setEducationRequired] = useState('');
  const [description, setDescription] = useState('');

  const [requiredSkills, setRequiredSkills] = useState<string[]>([]);
  const [preferredSkills, setPreferredSkills] = useState<string[]>([]);

  // Skill input drafts
  const [reqSkillDraft, setReqSkillDraft] = useState('');
  const [prefSkillDraft, setPrefSkillDraft] = useState('');

  // JD suggested skills
  const [suggestedSkills, setSuggestedSkills] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [originalSnapshot, setOriginalSnapshot] = useState<any>(null);
  const [isLoadingRecord, setIsLoadingRecord] = useState(false);

  useEffect(() => {
    let isMounted = true;
    if (initialJob && isOpen) {
      const initMinExp = initialJob.minExperienceYears !== undefined && initialJob.minExperienceYears !== null ? String(initialJob.minExperienceYears) : '';
      const initMaxExp = initialJob.maxExperienceYears !== undefined && initialJob.maxExperienceYears !== null ? String(initialJob.maxExperienceYears) : '';
      const initReqSkills = Array.isArray(initialJob.requiredSkills) ? initialJob.requiredSkills : [];
      const initPrefSkills = Array.isArray(initialJob.preferredSkills) ? initialJob.preferredSkills : [];

      setTitle(initialJob.title || '');
      setDepartment(initialJob.department || 'PRODUCTION');
      setLocation(initialJob.location || 'Head Office Plant');
      setExperience(initialJob.experience || '3-5 Years');
      setVacancies(initialJob.vacancies || 1);
      setSalaryRange(initialJob.salaryRange || '₹4,00,000 - ₹7,00,000 P.A.');
      setMinExp(initMinExp);
      setMaxExp(initMaxExp);
      setEducationRequired(initialJob.educationRequired || '');
      setDescription(initialJob.description || '');
      setRequiredSkills(initReqSkills);
      setPreferredSkills(initPrefSkills);

      const snapshot = {
        title: initialJob.title?.trim() || '',
        department: initialJob.department || 'PRODUCTION',
        location: initialJob.location || 'Head Office Plant',
        vacancies: initialJob.vacancies || 1,
        salaryRange: initialJob.salaryRange || '₹4,00,000 - ₹7,00,000 P.A.',
        minExperienceYears: initMinExp !== '' ? Number(initMinExp) : null,
        maxExperienceYears: initMaxExp !== '' ? Number(initMaxExp) : null,
        educationRequired: initialJob.educationRequired?.trim() || '',
        description: initialJob.description?.trim() || '',
        requiredSkills: initReqSkills,
        preferredSkills: initPrefSkills,
      };
      setOriginalSnapshot(snapshot);
      setIsLoadingRecord(true);

      // Auto-fetch fresh job record from database
      recruitmentService
        .getJobs()
        .then((res) => {
          if (!isMounted) return;
          if (res.success && Array.isArray(res.data)) {
            const fresh = res.data.find((j) => j.id === initialJob.id);
            if (fresh) {
              const freshMin = fresh.minExperienceYears !== undefined && fresh.minExperienceYears !== null ? String(fresh.minExperienceYears) : '';
              const freshMax = fresh.maxExperienceYears !== undefined && fresh.maxExperienceYears !== null ? String(fresh.maxExperienceYears) : '';
              const freshReq = Array.isArray(fresh.requiredSkills) ? fresh.requiredSkills : [];
              const freshPref = Array.isArray(fresh.preferredSkills) ? fresh.preferredSkills : [];

              setTitle(fresh.title || '');
              setDepartment(fresh.department || 'PRODUCTION');
              setLocation(fresh.location || 'Head Office Plant');
              setExperience(fresh.experience || '3-5 Years');
              setVacancies(fresh.vacancies || 1);
              setSalaryRange(fresh.salaryRange || '₹4,00,000 - ₹7,00,000 P.A.');
              setMinExp(freshMin);
              setMaxExp(freshMax);
              setEducationRequired(fresh.educationRequired || '');
              setDescription(fresh.description || '');
              setRequiredSkills(freshReq);
              setPreferredSkills(freshPref);

              setOriginalSnapshot({
                title: fresh.title?.trim() || '',
                department: fresh.department || 'PRODUCTION',
                location: fresh.location || 'Head Office Plant',
                vacancies: fresh.vacancies || 1,
                salaryRange: fresh.salaryRange || '₹4,00,000 - ₹7,00,000 P.A.',
                minExperienceYears: freshMin !== '' ? Number(freshMin) : null,
                maxExperienceYears: freshMax !== '' ? Number(freshMax) : null,
                educationRequired: fresh.educationRequired?.trim() || '',
                description: fresh.description?.trim() || '',
                requiredSkills: freshReq,
                preferredSkills: freshPref,
              });
            }
          }
        })
        .catch((err) => {
          console.warn('Could not refresh job requisition from database:', err);
        })
        .finally(() => {
          if (isMounted) setIsLoadingRecord(false);
        });
    } else {
      setTitle('');
      setDepartment('PRODUCTION');
      setLocation('Head Office Plant');
      setExperience('3-5 Years');
      setVacancies(1);
      setSalaryRange('₹4,00,000 - ₹7,00,000 P.A.');
      setMinExp('3');
      setMaxExp('5');
      setEducationRequired('');
      setDescription('');
      setRequiredSkills([]);
      setPreferredSkills([]);
      setOriginalSnapshot(null);
    }
    setSuggestedSkills([]);
    setShowSuggestions(false);
    setErrorMsg(null);

    return () => {
      isMounted = false;
    };
  }, [initialJob, isOpen]);

  // Autocomplete suggestions for required skills
  const filteredReqOptions = useMemo(() => {
    if (!reqSkillDraft.trim()) return [];
    const q = reqSkillDraft.toLowerCase();
    return ALL_CANONICAL_SKILLS.filter(
      (s) => s.toLowerCase().includes(q) && !requiredSkills.includes(s)
    ).slice(0, 6);
  }, [reqSkillDraft, requiredSkills]);

  // Autocomplete suggestions for preferred skills
  const filteredPrefOptions = useMemo(() => {
    if (!prefSkillDraft.trim()) return [];
    const q = prefSkillDraft.toLowerCase();
    return ALL_CANONICAL_SKILLS.filter(
      (s) => s.toLowerCase().includes(q) && !preferredSkills.includes(s)
    ).slice(0, 6);
  }, [prefSkillDraft, preferredSkills]);

  const handleSuggestSkills = () => {
    if (!description.trim()) {
      setErrorMsg('Please enter Job Description (JD) text first to extract skills.');
      return;
    }
    setErrorMsg(null);
    const found = suggestSkillsFromText(description);
    // Exclude already added skills
    const existing = new Set([...requiredSkills, ...preferredSkills]);
    const unselected = found.filter((s) => !existing.has(s));
    setSuggestedSkills(unselected);
    setShowSuggestions(true);
  };

  const addRequiredSkill = (skill: string) => {
    const s = skill.trim();
    if (!s || requiredSkills.includes(s)) return;
    setRequiredSkills([...requiredSkills, s]);
    setReqSkillDraft('');
    setSuggestedSkills((prev) => prev.filter((item) => item !== s));
  };

  const removeRequiredSkill = (skill: string) => {
    setRequiredSkills(requiredSkills.filter((s) => s !== skill));
  };

  const addPreferredSkill = (skill: string) => {
    const s = skill.trim();
    if (!s || preferredSkills.includes(s)) return;
    setPreferredSkills([...preferredSkills, s]);
    setPrefSkillDraft('');
    setSuggestedSkills((prev) => prev.filter((item) => item !== s));
  };

  const removePreferredSkill = (skill: string) => {
    setPreferredSkills(preferredSkills.filter((s) => s !== skill));
  };

  const addAllSuggestedToRequired = () => {
    const next = [...requiredSkills];
    for (const s of suggestedSkills) {
      if (!next.includes(s)) next.push(s);
    }
    setRequiredSkills(next);
    setSuggestedSkills([]);
    setShowSuggestions(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const minExpNum = minExp !== '' ? Number(minExp) : null;
    const maxExpNum = maxExp !== '' ? Number(maxExp) : null;

    if (minExpNum !== null && maxExpNum !== null && minExpNum > maxExpNum) {
      setErrorMsg('Minimum experience years cannot exceed maximum experience years.');
      return;
    }

    if (isEditMode) {
      const orig = originalSnapshot || {};
      const origNorm = {
        title: orig.title || '',
        department: orig.department || '',
        location: orig.location || '',
        vacancies: Number(orig.vacancies) || 1,
        salaryRange: orig.salaryRange || '',
        minExperienceYears: orig.minExperienceYears,
        maxExperienceYears: orig.maxExperienceYears,
        educationRequired: orig.educationRequired || '',
        description: orig.description || '',
        requiredSkills: orig.requiredSkills || [],
        preferredSkills: orig.preferredSkills || [],
      };

      const currNorm = {
        title: title.trim(),
        department,
        location,
        vacancies: Number(vacancies) || 1,
        salaryRange,
        minExperienceYears: minExpNum,
        maxExperienceYears: maxExpNum,
        educationRequired: educationRequired.trim(),
        description: description.trim(),
        requiredSkills,
        preferredSkills,
      };

      const diff = getDiffPayload(origNorm, currNorm);

      if (Object.keys(diff).length === 0) {
        onClose();
        return;
      }

      // If experience changed, ensure computed experience label is updated
      if ('minExperienceYears' in diff || 'maxExperienceYears' in diff) {
        (diff as any).experience = `${minExp || '0'}-${maxExp || '0'} Years`;
      }

      setIsSubmitting(true);
      try {
        await onSubmit(diff);
        onClose();
      } catch (err: any) {
        setErrorMsg(err?.message || 'Failed to update job opening');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        title,
        department,
        location,
        experience: `${minExp || '0'}-${maxExp || '0'} Years`,
        vacancies: Number(vacancies) || 1,
        salaryRange,
        minExperienceYears: minExpNum,
        maxExperienceYears: maxExpNum,
        educationRequired: educationRequired.trim() || undefined,
        description: description.trim() || undefined,
        requiredSkills,
        preferredSkills,
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save job opening');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#112349] dark:bg-white text-white dark:text-slate-900 flex items-center justify-center font-bold">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {isEditMode ? 'Edit Job Requisition' : 'Create Job Requisition'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Define structured requirements, required competencies, and candidate matching criteria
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

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          {isLoadingRecord && (
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/40 text-amber-700 dark:text-amber-300 text-xs animate-pulse">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Fetching latest job opening details from database...</span>
            </div>
          )}
          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Row 1: Title & Department */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Job Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Senior Mechanical Design Engineer"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 outline-none focus:ring-1 focus:ring-slate-900 dark:focus:ring-white font-medium"
                required
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Department <span className="text-rose-500">*</span>
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 outline-none font-medium"
              >
                <option value="PRODUCTION">PRODUCTION</option>
                <option value="Mechanical Design">Mechanical Design</option>
                <option value="Electrical & Automation">Electrical & Automation</option>
                <option value="QC QA">QC QA</option>
                <option value="SALES & MARKETING">SALES & MARKETING</option>
                <option value="ACCOUNT">ACCOUNT</option>
                <option value="PURCHASE">PURCHASE</option>
                <option value="DISPATCH">DISPATCH</option>
                <option value="IT">IT</option>
                <option value="People and Culture">People and Culture</option>
                <option value="Engineering">Engineering</option>
              </select>
            </div>
          </div>

          {/* Row 2: Location, Vacancies, Salary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Location & Mode <span className="text-rose-500">*</span>
              </label>
              <select
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 outline-none font-medium"
              >
                <option value="Head Office Plant">Head Office Plant</option>
                <option value="Pune Plant">Pune Plant</option>
                <option value="Faridabad Works">Faridabad Works</option>
                <option value="Bangalore, on-site">Bangalore, on-site</option>
                <option value="Bangalore, hybrid">Bangalore, hybrid</option>
                <option value="Mumbai, on-site">Mumbai, on-site</option>
                <option value="Remote / Any Plant">Remote / Any Plant</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Open Positions (Vacancies)
              </label>
              <input
                type="number"
                min="1"
                max="100"
                value={vacancies}
                onChange={(e) => setVacancies(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 outline-none font-mono"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Salary Range / CTC
              </label>
              <input
                type="text"
                placeholder="e.g. ₹5,00,000 - ₹8,50,000 P.A."
                value={salaryRange}
                onChange={(e) => setSalaryRange(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 outline-none font-mono"
              />
            </div>
          </div>

          {/* Row 3: Experience Range & Education */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Min Experience (Years)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="40"
                placeholder="e.g. 3"
                value={minExp}
                onChange={(e) => setMinExp(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 outline-none font-mono"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Max Experience (Years)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="40"
                placeholder="e.g. 6"
                value={maxExp}
                onChange={(e) => setMaxExp(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 outline-none font-mono"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Education Required
              </label>
              <input
                type="text"
                placeholder="e.g. B.E / B.Tech / Diploma"
                value={educationRequired}
                onChange={(e) => setEducationRequired(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 outline-none"
              />
            </div>
          </div>

          {/* Job Description (JD) text */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block font-medium text-slate-700 dark:text-slate-300">
                Job Description & Scope (JD Text)
              </label>
              <button
                type="button"
                onClick={handleSuggestSkills}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/40 dark:hover:bg-purple-900/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 text-[11px] font-semibold transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Suggest skills from JD
              </button>
            </div>
            <textarea
              rows={4}
              placeholder="Paste or write the full job description here. The matching engine computes semantic TF-IDF keyword similarity and can propose relevant skills..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 outline-none font-normal leading-relaxed resize-y"
            />
          </div>

          {/* Suggested Skills Drawer / Box */}
          {showSuggestions && (
            <div className="p-3.5 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/60 space-y-2.5 animate-in fade-in duration-150">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                  <span className="font-semibold text-purple-900 dark:text-purple-200 text-xs">
                    Suggested Competencies from JD ({suggestedSkills.length} identified)
                  </span>
                </div>
                {suggestedSkills.length > 0 && (
                  <button
                    type="button"
                    onClick={addAllSuggestedToRequired}
                    className="text-[10px] font-semibold text-purple-700 dark:text-purple-300 hover:underline cursor-pointer"
                  >
                    + Add All as Required
                  </button>
                )}
              </div>

              {suggestedSkills.length === 0 ? (
                <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                  No additional new skills detected from the JD text. You can add skills manually below.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {suggestedSkills.map((sk) => (
                    <div
                      key={sk}
                      className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-white dark:bg-slate-800 border border-purple-200 dark:border-purple-800 text-[11px] shadow-2xs"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-200">{sk}</span>
                      <button
                        type="button"
                        onClick={() => addRequiredSkill(sk)}
                        title="Add to Required Skills"
                        className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[9px] font-bold hover:bg-emerald-200 cursor-pointer"
                      >
                        + Req
                      </button>
                      <button
                        type="button"
                        onClick={() => addPreferredSkill(sk)}
                        title="Add to Preferred Skills"
                        className="px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-[9px] font-bold hover:bg-blue-200 cursor-pointer"
                      >
                        + Pref
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Required Skills (Weight 50 in matching engine) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block font-medium text-slate-700 dark:text-slate-300">
                Required Skills (50% matching weight)
              </label>
              <span className="text-[10px] text-slate-400">
                {requiredSkills.length} selected
              </span>
            </div>

            <div className="relative">
              <div className="p-2 min-h-11 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-wrap gap-1.5 items-center">
                {requiredSkills.map((sk) => (
                  <span
                    key={sk}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900 text-xs font-medium"
                  >
                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    {sk}
                    <button
                      type="button"
                      onClick={() => removeRequiredSkill(sk)}
                      className="ml-1 text-emerald-600 hover:text-emerald-900 dark:hover:text-emerald-100 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  placeholder={requiredSkills.length === 0 ? "Type a required skill (e.g. AutoCAD, PLC)..." : "Add more..."}
                  value={reqSkillDraft}
                  onChange={(e) => setReqSkillDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (filteredReqOptions[0]) {
                        addRequiredSkill(filteredReqOptions[0]);
                      } else if (reqSkillDraft.trim()) {
                        addRequiredSkill(reqSkillDraft.trim());
                      }
                    }
                  }}
                  className="flex-1 min-w-[140px] bg-transparent outline-none text-xs text-slate-900 dark:text-slate-100 px-1 py-0.5"
                />
              </div>

              {filteredReqOptions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-slate-800 rounded-lg shadow-lg border border-slate-200 dark:border-slate-700 py-1 z-20">
                  {filteredReqOptions.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => addRequiredSkill(opt)}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-between cursor-pointer"
                    >
                      <span>{opt}</span>
                      <Plus className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Preferred Skills (Weight 10 in matching engine) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block font-medium text-slate-700 dark:text-slate-300">
                Preferred Skills (10% bonus matching weight)
              </label>
              <span className="text-[10px] text-slate-400">
                {preferredSkills.length} selected
              </span>
            </div>

            <div className="relative">
              <div className="p-2 min-h-11 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-wrap gap-1.5 items-center">
                {preferredSkills.map((sk) => (
                  <span
                    key={sk}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-900 text-xs font-medium"
                  >
                    {sk}
                    <button
                      type="button"
                      onClick={() => removePreferredSkill(sk)}
                      className="ml-1 text-blue-600 hover:text-blue-900 dark:hover:text-blue-100 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  placeholder={preferredSkills.length === 0 ? "Type a preferred skill (e.g. Six Sigma, ANSYS)..." : "Add more..."}
                  value={prefSkillDraft}
                  onChange={(e) => setPrefSkillDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (filteredPrefOptions[0]) {
                        addPreferredSkill(filteredPrefOptions[0]);
                      } else if (prefSkillDraft.trim()) {
                        addPreferredSkill(prefSkillDraft.trim());
                      }
                    }
                  }}
                  className="flex-1 min-w-[140px] bg-transparent outline-none text-xs text-slate-900 dark:text-slate-100 px-1 py-0.5"
                />
              </div>

              {filteredPrefOptions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-slate-800 rounded-lg shadow-lg border border-slate-200 dark:border-slate-700 py-1 z-20">
                  {filteredPrefOptions.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => addPreferredSkill(opt)}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-between cursor-pointer"
                    >
                      <span>{opt}</span>
                      <Plus className="w-3.5 h-3.5 text-slate-400" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium cursor-pointer text-xs transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit as any}
            disabled={isSubmitting}
            className="px-5 py-2 rounded-lg bg-[#112349] hover:bg-[#1a346b] dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-semibold cursor-pointer shadow-xs text-xs transition-colors inline-flex items-center gap-1.5"
          >
            {isSubmitting && (
              <span className="w-3.5 h-3.5 border-2 border-white/30 dark:border-slate-900/30 border-t-white dark:border-t-slate-900 rounded-full animate-spin" />
            )}
            {isEditMode ? 'Update Requisition' : 'Publish Requisition'}
          </button>
        </div>
      </div>
    </div>
  );
};
