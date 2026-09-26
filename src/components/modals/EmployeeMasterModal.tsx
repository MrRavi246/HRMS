import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  MapPin,
  PhoneCall,
  Briefcase,
  GitFork,
  UserPlus,
  GraduationCap,
  Building2,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  Save,
  Plus,
  Trash2,
  Upload,
  FileText,
  ShieldCheck,
  ChevronRight,
  ChevronLeft,
  Calendar,
  Award,
  Layers,
  ArrowRight,
  ExternalLink,
  Info,
} from 'lucide-react';
import {
  EmployeeMasterData,
  MasterEducationItem,
  MasterCertificationItem,
  MasterPreviousJobItem,
} from '../../types/hrms';
import { employeeMasterService, BackendEmployee } from '../../services/api';

interface EmployeeMasterModalProps {
  isOpen: boolean;
  onClose: () => void;
  employeeIdOrCode?: string;
  initialEmployee?: BackendEmployee | null;
  onSaved?: (updatedMaster: EmployeeMasterData) => void;
  isHrView?: boolean;
}

const SECTIONS = [
  { id: 'identity', label: '1. Identity & Basic', icon: User },
  { id: 'address', label: '2. Contact & Address', icon: MapPin },
  { id: 'emergency', label: '3. Emergency Contact', icon: PhoneCall },
  { id: 'employment', label: '4. Employment Info', icon: Briefcase },
  { id: 'hierarchy', label: '5. Org Hierarchy', icon: GitFork },
  { id: 'recruitment', label: '6. Recruitment & Docs', icon: UserPlus },
  { id: 'education', label: '7. Education & Certs', icon: GraduationCap },
  { id: 'experience', label: '8. Previous Experience', icon: Building2 },
];

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const GENDERS = ['Male', 'Female', 'Other'];
const MARITAL_STATUSES = ['Single', 'Married', 'Unmarried', 'Divorced', 'Widowed'];
const EMPLOYMENT_TYPES = ['Permanent', 'Probation', 'Contract', 'Intern', 'Consultant', 'Apprentice'];
const WORK_MODES = ['Office', 'Field', 'Hybrid', 'Remote'];
const WEEKLY_OFFS = ['Sunday', 'Saturday - Sunday', 'Rotational Off', 'Friday'];
const RECRUITMENT_SOURCES = ['Naukri', 'LinkedIn', 'Referral', 'Consultant', 'Campus', 'Walk-in', 'Direct', 'Other'];

export const EmployeeMasterModal: React.FC<EmployeeMasterModalProps> = ({
  isOpen,
  onClose,
  employeeIdOrCode,
  initialEmployee,
  onSaved,
  isHrView = false,
}) => {
  const [activeSection, setActiveSection] = useState<string>('identity');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [employeeHeader, setEmployeeHeader] = useState<any>(initialEmployee || null);
  const [formData, setFormData] = useState<EmployeeMasterData>({
    firstName: '',
    middleName: '',
    lastName: '',
    fullName: '',
    gender: 'Male',
    dateOfBirth: '',
    age: null,
    bloodGroup: 'B+',
    maritalStatus: 'Married',
    nationality: 'Indian',
    personalMobile: '',
    personalEmail: '',
    officialEmail: '',
    aadhaarNumber: '',
    panNumber: '',
    drivingLicenseNumber: '',
    passportNumber: '',
    passportExpiryDate: '',

    currentAddressLine1: '',
    currentAddressLine2: '',
    currentCity: 'Rajkot',
    currentState: 'Gujarat',
    currentDistrict: 'Rajkot',
    currentPincode: '360004',
    currentCountry: 'India',
    permanentAddressLine1: '',
    permanentAddressLine2: '',
    permanentCity: 'Rajkot',
    permanentState: 'Gujarat',
    permanentDistrict: 'Rajkot',
    permanentPincode: '360004',
    permanentCountry: 'India',
    isPermanentSameAsCurrent: true,

    emergencyContact1Name: '',
    emergencyContact1Relation: 'Spouse',
    emergencyContact1Mobile: '',
    emergencyContact1Alternate: '',
    emergencyContact1Address: '',
    emergencyContact1Email: '',
    emergencyContact1Priority: true,
    emergencyContact2Name: '',
    emergencyContact2Relation: 'Father',
    emergencyContact2Mobile: '',
    emergencyContact2Alternate: '',
    emergencyContact2Address: '',
    emergencyContact2Email: '',
    emergencyContact2Priority: false,

    employmentType: 'Permanent',
    subDepartment: '',
    grade: 'STAFF',
    jobLevel: 'L2',
    functionalHead: 'Raviraj Mandaliya (Vice President)',
    location: 'Rajkot',
    zone: 'West Zone',
    costCentre: 'CC-OPS',
    businessUnit: 'Power Products & Infrastructure',
    probationPeriod: '6 Months',
    probationEndDate: '',
    confirmationDate: '',
    employmentCategory: 'Permanent Staff',
    weeklyOff: 'Sunday',
    workMode: 'Office',

    companyName: 'CMK Electro Power Pvt. Ltd.',
    division: 'Manufacturing & Distribution',
    region: 'Saurashtra',
    secondLevelManager: 'Ghanshyambhai Chovatiya (Director)',
    departmentHead: 'Executive Management',
    hrBusinessPartner: 'Pooja Vaghela (HR Lead)',

    recruitmentSource: 'Walk-in',
    referredBy: '',
    recruitmentAgency: '',
    applicationDate: '',
    interviewDate: '',
    selectedDate: '',
    offerLetterDate: '',
    offerLetterNumber: '',
    joiningLocation: 'Rajkot',
    joiningDesignation: '',
    previousExperienceYears: 'Fresher',
    totalExperienceYears: '2 Years',
    relevantExperienceYears: '2 Years',
    joiningDocuments: {
      'Resume / CV': { status: 'uploaded' },
      'Identity Proof (Aadhaar)': { status: 'uploaded' },
      'PAN Card Copy': { status: 'uploaded' },
      'Educational Degree Certificate': { status: 'uploaded' },
      'Bank Passbook / Cancelled Cheque': { status: 'uploaded' },
      'Offer Letter': { status: 'uploaded' },
      'Appointment Letter': { status: 'uploaded' },
      'Previous Experience Certificate': { status: 'pending' },
      'Address Proof': { status: 'uploaded' },
      'Photograph': { status: 'uploaded' },
    },

    educationList: [],
    certificationsList: [],
    previousEmployments: [],

    completionPercentage: 85,
    isCompleted: false,
    verificationStatus: 'pending',
    pendingItems: [],
  });

  const targetIdentifier = employeeIdOrCode || initialEmployee?.id || initialEmployee?.employee_code || 'me';

  // Load master details from API
  useEffect(() => {
    if (!isOpen) return;
    setIsLoading(true);
    setErrorMessage(null);
    setSaveSuccess(false);

    employeeMasterService
      .getMaster(targetIdentifier)
      .then((res) => {
        if (res.success && res.data) {
          if (res.data.employee) setEmployeeHeader(res.data.employee);
          if (res.data.master) {
            const m = res.data.master;
            setFormData({
              ...m,
              dateOfBirth: m.dateOfBirth ? m.dateOfBirth.split('T')[0] : '',
              passportExpiryDate: m.passportExpiryDate ? m.passportExpiryDate.split('T')[0] : '',
              probationEndDate: m.probationEndDate ? m.probationEndDate.split('T')[0] : '',
              confirmationDate: m.confirmationDate ? m.confirmationDate.split('T')[0] : '',
              applicationDate: m.applicationDate ? m.applicationDate.split('T')[0] : '',
              interviewDate: m.interviewDate ? m.interviewDate.split('T')[0] : '',
              selectedDate: m.selectedDate ? m.selectedDate.split('T')[0] : '',
              offerLetterDate: m.offerLetterDate ? m.offerLetterDate.split('T')[0] : '',
              educationList: Array.isArray(m.educationList) ? m.educationList : [],
              certificationsList: Array.isArray(m.certificationsList) ? m.certificationsList : [],
              previousEmployments: Array.isArray(m.previousEmployments) ? m.previousEmployments : [],
              joiningDocuments: m.joiningDocuments || {},
            });
          }
        }
      })
      .catch((err) => {
        console.warn('Could not fetch master, using local state:', err);
      })
      .finally(() => setIsLoading(false));
  }, [isOpen, targetIdentifier]);

  if (!isOpen) return null;

  // Handle generic field change
  const handleChange = (field: keyof EmployeeMasterData, value: any) => {
    setFormData((prev) => {
      const next = { ...prev, [field]: value };

      // Auto-compute full name if names change
      if (field === 'firstName' || field === 'middleName' || field === 'lastName') {
        const fn = field === 'firstName' ? value : next.firstName || '';
        const mn = field === 'middleName' ? value : next.middleName || '';
        const ln = field === 'lastName' ? value : next.lastName || '';
        next.fullName = [fn, mn, ln].filter(Boolean).join(' ');
      }

      // Auto-compute age if DOB changes
      if (field === 'dateOfBirth' && value) {
        try {
          const dob = new Date(value);
          if (!isNaN(dob.getTime())) {
            const diff = Date.now() - dob.getTime();
            const ageDate = new Date(diff);
            next.age = Math.abs(ageDate.getUTCFullYear() - 1970);
          }
        } catch {}
      }

      // If permanent same as current is checked, sync address
      if (field === 'isPermanentSameAsCurrent' && value === true) {
        next.permanentAddressLine1 = next.currentAddressLine1;
        next.permanentAddressLine2 = next.currentAddressLine2;
        next.permanentCity = next.currentCity;
        next.permanentState = next.currentState;
        next.permanentDistrict = next.currentDistrict;
        next.permanentPincode = next.currentPincode;
        next.permanentCountry = next.currentCountry;
      }

      return next;
    });
  };

  // Education list handlers
  const handleAddEducation = () => {
    const newItem: MasterEducationItem = {
      id: `edu-${Date.now()}`,
      qualification: 'Undergraduate',
      degreeCourse: 'B.Tech / B.E.',
      specialization: 'Electrical & Power Engineering',
      instituteUniversity: 'Saurashtra University',
      passingYear: '2022',
      percentageCgpa: '75%',
      grade: 'Distinction',
      certificateUrl: '',
    };
    setFormData((prev) => ({
      ...prev,
      educationList: [...(prev.educationList || []), newItem],
    }));
  };

  const handleUpdateEducation = (index: number, key: keyof MasterEducationItem, val: string) => {
    setFormData((prev) => {
      const list = [...(prev.educationList || [])];
      list[index] = { ...list[index], [key]: val };
      return { ...prev, educationList: list };
    });
  };

  const handleRemoveEducation = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      educationList: (prev.educationList || []).filter((_, i) => i !== index),
    }));
  };

  // Certification handlers
  const handleAddCertification = () => {
    const newCert: MasterCertificationItem = {
      id: `cert-${Date.now()}`,
      certificationName: 'Industrial Electrical Safety Standards',
      issuingOrganization: 'National Safety Council',
      issueDate: new Date().toISOString().split('T')[0],
      expiryDate: '',
      certificateNumber: `NSC-CMK-${Date.now().toString().slice(-4)}`,
      certificateUrl: '',
    };
    setFormData((prev) => ({
      ...prev,
      certificationsList: [...(prev.certificationsList || []), newCert],
    }));
  };

  const handleUpdateCertification = (index: number, key: keyof MasterCertificationItem, val: string) => {
    setFormData((prev) => {
      const list = [...(prev.certificationsList || [])];
      list[index] = { ...list[index], [key]: val };
      return { ...prev, certificationsList: list };
    });
  };

  const handleRemoveCertification = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      certificationsList: (prev.certificationsList || []).filter((_, i) => i !== index),
    }));
  };

  // Previous employment handlers
  const handleAddPreviousJob = () => {
    const newJob: MasterPreviousJobItem = {
      id: `prev-${Date.now()}`,
      company: 'Premier Switchgears Ltd.',
      designation: 'Junior Engineer',
      department: 'Testing & QA',
      joiningDate: '2020-07-01',
      leavingDate: '2022-10-31',
      totalExperience: '2 Years 4 Months',
      lastDrawnSalary: '₹26,000',
      reasonForLeaving: 'Career growth & closer to hometown',
      experienceCertificateUrl: '',
      relievingLetterUrl: '',
    };
    setFormData((prev) => ({
      ...prev,
      previousEmployments: [...(prev.previousEmployments || []), newJob],
    }));
  };

  const handleUpdatePreviousJob = (index: number, key: keyof MasterPreviousJobItem, val: string) => {
    setFormData((prev) => {
      const list = [...(prev.previousEmployments || [])];
      list[index] = { ...list[index], [key]: val };
      return { ...prev, previousEmployments: list };
    });
  };

  const handleRemovePreviousJob = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      previousEmployments: (prev.previousEmployments || []).filter((_, i) => i !== index),
    }));
  };

  // Document upload toggle handler
  const handleToggleDocStatus = (docTitle: string) => {
    setFormData((prev) => {
      const docs = { ...(prev.joiningDocuments || {}) };
      const current = docs[docTitle]?.status || 'pending';
      docs[docTitle] = {
        ...docs[docTitle],
        status: current === 'uploaded' ? 'pending' : 'uploaded',
        uploadedAt: new Date().toISOString(),
      };
      return { ...prev, joiningDocuments: docs };
    });
  };

  // Save changes
  const handleSave = async (advanceSection = false) => {
    setIsSaving(true);
    setErrorMessage(null);
    setSaveSuccess(false);

    try {
      const res = await employeeMasterService.updateMaster(targetIdentifier, formData);
      if (res.success && res.data) {
        setFormData((prev) => ({
          ...prev,
          ...res.data,
          completionPercentage: res.data.completionPercentage,
          pendingItems: res.data.pendingItems,
          verificationStatus: res.data.verificationStatus,
        }));
        setSaveSuccess(true);
        if (onSaved) onSaved(res.data);

        if (advanceSection) {
          const currentIndex = SECTIONS.findIndex((s) => s.id === activeSection);
          if (currentIndex < SECTIONS.length - 1) {
            setActiveSection(SECTIONS[currentIndex + 1].id);
          }
        }

        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || err.message || 'Failed to save master record');
    } finally {
      setIsSaving(false);
    }
  };

  // HR verification handler
  const handleVerifyDossier = async (status: 'verified' | 'rejected') => {
    setIsSaving(true);
    try {
      const res = await employeeMasterService.verifyMaster(
        targetIdentifier,
        status,
        status === 'verified' ? 'Approved through Master Dossier Audit Modal' : 'Incomplete documentation'
      );
      if (res.success) {
        setFormData((prev) => ({
          ...prev,
          verificationStatus: status,
          verifiedAt: status === 'verified' ? new Date().toISOString() : null,
        }));
        setSaveSuccess(true);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Verification update failed');
    } finally {
      setIsSaving(false);
    }
  };

  const completionPct = formData.completionPercentage ?? 85;
  const pendingCount = (formData.pendingItems || []).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-slate-950/70 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-5xl h-[92vh] flex flex-col bg-white dark:bg-[#16171A] rounded-3xl border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden glass-card">
        {/* TOP HEADER */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between shrink-0 bg-slate-50/70 dark:bg-white/[0.02]">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative shrink-0">
              <img
                src={employeeHeader?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'}
                alt={employeeHeader?.name || 'Employee'}
                className="w-12 h-12 rounded-2xl object-cover ring-2 ring-white dark:ring-white/10 shadow-xs"
              />
              <span
                className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white dark:border-[#16171A] flex items-center justify-center text-[9px] font-black ${
                  completionPct >= 95 ? 'bg-emerald-500 text-white' : 'bg-amber-500 text-white'
                }`}
              >
                {completionPct >= 95 ? '✓' : '!'}
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-black text-slate-900 dark:text-white truncate">
                  {formData.fullName || employeeHeader?.name || 'Employee Master Dossier'}
                </h2>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-slate-200/70 dark:bg-white/10 text-slate-700 dark:text-slate-300">
                  Code: {employeeHeader?.employee_code || employeeHeader?.employeeCode || employeeIdOrCode}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    formData.verificationStatus === 'verified'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-500/20'
                      : formData.verificationStatus === 'in_review'
                      ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-500/20'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-500/20'
                  }`}
                >
                  {formData.verificationStatus === 'verified' ? '✓ Verified by HR' : formData.verificationStatus === 'in_review' ? 'In Review Queue' : 'Pending Verification'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {employeeHeader?.designation || 'Staff'} • {employeeHeader?.department || 'Operations'} • CMK Master Specification v2.6
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Completion Gauge Widget */}
            <div className="hidden sm:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-white dark:bg-white/5 border border-slate-200/80 dark:border-white/10 shadow-2xs">
              <div className="w-8 h-8 rounded-full flex items-center justify-center font-black text-xs shrink-0" style={{
                background: `conic-gradient(var(--accent, #A3E635) ${completionPct * 3.6}deg, rgba(160,160,160,0.2) 0deg)`
              }}>
                <div className="w-6 h-6 rounded-full bg-white dark:bg-[#16171A] flex items-center justify-center text-[10px]">
                  {completionPct}%
                </div>
              </div>
              <div className="text-left text-[11px] leading-tight">
                <p className="font-bold text-slate-800 dark:text-white">Profile Health</p>
                <p className="text-[10px] text-slate-500">{pendingCount === 0 ? 'All Completed' : `${pendingCount} Items Pending`}</p>
              </div>
            </div>

            {/* Close Button */}
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 8-SECTION HORIZONTAL NAVIGATION TABS */}
        <div className="px-4 py-2 border-b border-slate-100 dark:border-white/10 bg-slate-50/40 dark:bg-white/[0.01] overflow-x-auto scrollbar-none flex items-center gap-1.5 shrink-0">
          {SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const isActive = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                onClick={() => setActiveSection(sec.id)}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all duration-150 cursor-pointer ${
                  isActive
                    ? 'bg-[#111214] text-white dark:bg-white dark:text-[#111214] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white dark:text-[#111214]' : 'text-slate-400'}`} />
                <span>{sec.label}</span>
              </button>
            );
          })}
        </div>

        {/* PENDING NOTIFICATION BANNER IF INCOMPLETE */}
        {pendingCount > 0 && (
          <div className="px-6 py-2 bg-amber-500/10 border-b border-amber-500/20 flex items-center justify-between text-xs text-amber-800 dark:text-amber-300 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-500" />
              <span className="font-semibold truncate">
                Pending Compliance Items: {(formData.pendingItems || []).slice(0, 3).join(', ')}
                {pendingCount > 3 ? ` +${pendingCount - 3} more` : ''}
              </span>
            </div>
            <span className="font-bold text-[11px] shrink-0 bg-amber-500/20 px-2 py-0.5 rounded-full">
              {completionPct}% Complete
            </span>
          </div>
        )}

        {/* NOTIFICATIONS & ALERTS */}
        {saveSuccess && (
          <div className="px-6 py-2.5 bg-emerald-500/10 border-b border-emerald-500/20 text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            <span>Employee Master Dossier saved and synchronized successfully!</span>
          </div>
        )}

        {errorMessage && (
          <div className="px-6 py-2.5 bg-rose-500/10 border-b border-rose-500/20 text-xs font-bold text-rose-800 dark:text-rose-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-500" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* MAIN FORM BODY (SCROLLABLE) */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-64 gap-3">
              <div className="w-8 h-8 border-3 border-brand-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-xs text-slate-500">Loading master dossier specifications...</p>
            </div>
          ) : (
            <>
              {/* SECTION 1: IDENTITY & BASIC */}
              {activeSection === 'identity' && (
                <div className="space-y-6 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-white/5">
                    <div>
                      <h3 className="text-sm font-black text-slate-900 dark:text-white">
                        1. Employee Identity & Basic Information
                      </h3>
                      <p className="text-xs text-slate-500">Official government KYC, identification, and demographic master fields.</p>
                    </div>
                    <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-lg">
                      Auto-Calculated Full Name & Age
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">First Name *</label>
                      <input
                        type="text"
                        value={formData.firstName || ''}
                        onChange={(e) => handleChange('firstName', e.target.value)}
                        placeholder="e.g. Ronak"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Middle Name</label>
                      <input
                        type="text"
                        value={formData.middleName || ''}
                        onChange={(e) => handleChange('middleName', e.target.value)}
                        placeholder="e.g. Rajeshbhai"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Last Name *</label>
                      <input
                        type="text"
                        value={formData.lastName || ''}
                        onChange={(e) => handleChange('lastName', e.target.value)}
                        placeholder="e.g. Chavda"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Full Legal Name (Auto)</label>
                      <input
                        type="text"
                        value={formData.fullName || ''}
                        readOnly
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200/60 dark:border-white/5 bg-slate-100/70 dark:bg-white/[0.02] text-xs font-bold text-slate-700 dark:text-slate-300 cursor-not-allowed"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Gender</label>
                      <select
                        value={formData.gender || 'Male'}
                        onChange={(e) => handleChange('gender', e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                      >
                        {GENDERS.map((g) => (
                          <option key={g} value={g}>{g}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Date of Birth</label>
                      <input
                        type="date"
                        value={formData.dateOfBirth || ''}
                        onChange={(e) => handleChange('dateOfBirth', e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Age (Auto-calculated)</label>
                      <input
                        type="text"
                        value={formData.age ? `${formData.age} Years` : 'Not Available'}
                        readOnly
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200/60 dark:border-white/5 bg-slate-100/70 dark:bg-white/[0.02] text-xs font-bold text-slate-700 dark:text-slate-300 cursor-not-allowed"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Blood Group</label>
                      <select
                        value={formData.bloodGroup || 'B+'}
                        onChange={(e) => handleChange('bloodGroup', e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                      >
                        {BLOOD_GROUPS.map((b) => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Marital Status</label>
                      <select
                        value={formData.maritalStatus || 'Married'}
                        onChange={(e) => handleChange('maritalStatus', e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                      >
                        {MARITAL_STATUSES.map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Nationality</label>
                      <input
                        type="text"
                        value={formData.nationality || 'Indian'}
                        onChange={(e) => handleChange('nationality', e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Personal Mobile *</label>
                      <input
                        type="text"
                        value={formData.personalMobile || ''}
                        onChange={(e) => handleChange('personalMobile', e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Personal Email *</label>
                      <input
                        type="email"
                        value={formData.personalEmail || ''}
                        onChange={(e) => handleChange('personalEmail', e.target.value)}
                        placeholder="personal@gmail.com"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Official Email</label>
                      <input
                        type="email"
                        value={formData.officialEmail || ''}
                        onChange={(e) => handleChange('officialEmail', e.target.value)}
                        disabled={!isHrView}
                        placeholder="emp@cmkindia.com"
                        className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs ${
                          isHrView
                            ? 'bg-white dark:bg-white/5 text-slate-900 dark:text-white'
                            : 'bg-slate-100/70 dark:bg-white/[0.02] text-slate-600 dark:text-slate-400 cursor-not-allowed'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Aadhaar Card Number *</label>
                      <input
                        type="text"
                        value={formData.aadhaarNumber || ''}
                        onChange={(e) => handleChange('aadhaarNumber', e.target.value.replace(/[^0-9 ]/g, ''))}
                        placeholder="12-digit UID"
                        maxLength={14}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">PAN Card Number *</label>
                      <input
                        type="text"
                        value={formData.panNumber || ''}
                        onChange={(e) => handleChange('panNumber', e.target.value.toUpperCase())}
                        placeholder="ABCDE1234F"
                        maxLength={10}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs uppercase text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Driving Licence (Optional)</label>
                      <input
                        type="text"
                        value={formData.drivingLicenseNumber || ''}
                        onChange={(e) => handleChange('drivingLicenseNumber', e.target.value.toUpperCase())}
                        placeholder="GJ0320210001234"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Passport Number (Optional)</label>
                      <input
                        type="text"
                        value={formData.passportNumber || ''}
                        onChange={(e) => handleChange('passportNumber', e.target.value.toUpperCase())}
                        placeholder="Z1234567"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Passport Expiry Date</label>
                      <input
                        type="date"
                        value={formData.passportExpiryDate || ''}
                        onChange={(e) => handleChange('passportExpiryDate', e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION 2: CONTACT & ADDRESS */}
              {activeSection === 'address' && (
                <div className="space-y-6 animate-in fade-in duration-150">
                  <div className="pb-2 border-b border-slate-100 dark:border-white/5">
                    <h3 className="text-sm font-black text-slate-900 dark:text-white">
                      2. Contact & Address Master
                    </h3>
                    <p className="text-xs text-slate-500">Current residential address and permanent native domicile address.</p>
                  </div>

                  {/* CURRENT ADDRESS */}
                  <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/5 space-y-4">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-brand-500" />
                      Current Residential Address
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Address Line 1 *</label>
                        <input
                          type="text"
                          value={formData.currentAddressLine1 || ''}
                          onChange={(e) => handleChange('currentAddressLine1', e.target.value)}
                          placeholder="Flat / House No, Building, Street"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Address Line 2</label>
                        <input
                          type="text"
                          value={formData.currentAddressLine2 || ''}
                          onChange={(e) => handleChange('currentAddressLine2', e.target.value)}
                          placeholder="Landmark, Area"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">City *</label>
                        <input
                          type="text"
                          value={formData.currentCity || ''}
                          onChange={(e) => handleChange('currentCity', e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">District</label>
                        <input
                          type="text"
                          value={formData.currentDistrict || ''}
                          onChange={(e) => handleChange('currentDistrict', e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">State</label>
                        <input
                          type="text"
                          value={formData.currentState || 'Gujarat'}
                          onChange={(e) => handleChange('currentState', e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Pincode *</label>
                        <input
                          type="text"
                          value={formData.currentPincode || ''}
                          onChange={(e) => handleChange('currentPincode', e.target.value)}
                          placeholder="360004"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Country</label>
                        <input
                          type="text"
                          value={formData.currentCountry || 'India'}
                          onChange={(e) => handleChange('currentCountry', e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* SAME AS CURRENT TOGGLE */}
                  <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-brand-500/10 border border-brand-500/20">
                    <input
                      type="checkbox"
                      id="permSame"
                      checked={formData.isPermanentSameAsCurrent ?? true}
                      onChange={(e) => handleChange('isPermanentSameAsCurrent', e.target.checked)}
                      className="w-4 h-4 rounded text-brand-500 focus:ring-brand-500 cursor-pointer"
                    />
                    <label htmlFor="permSame" className="text-xs font-bold text-slate-800 dark:text-white cursor-pointer">
                      Permanent Address Same as Current Address (Yes / No)
                    </label>
                  </div>

                  {/* PERMANENT ADDRESS */}
                  {!formData.isPermanentSameAsCurrent && (
                    <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/5 space-y-4">
                      <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-blue-500" />
                        Permanent Home Address
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Address Line 1</label>
                          <input
                            type="text"
                            value={formData.permanentAddressLine1 || ''}
                            onChange={(e) => handleChange('permanentAddressLine1', e.target.value)}
                            placeholder="Plot / Native House No, Street"
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Address Line 2</label>
                          <input
                            type="text"
                            value={formData.permanentAddressLine2 || ''}
                            onChange={(e) => handleChange('permanentAddressLine2', e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">City / Village</label>
                          <input
                            type="text"
                            value={formData.permanentCity || ''}
                            onChange={(e) => handleChange('permanentCity', e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">District</label>
                          <input
                            type="text"
                            value={formData.permanentDistrict || ''}
                            onChange={(e) => handleChange('permanentDistrict', e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">State</label>
                          <input
                            type="text"
                            value={formData.permanentState || 'Gujarat'}
                            onChange={(e) => handleChange('permanentState', e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Pincode</label>
                          <input
                            type="text"
                            value={formData.permanentPincode || ''}
                            onChange={(e) => handleChange('permanentPincode', e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* SECTION 3: EMERGENCY CONTACTS */}
              {activeSection === 'emergency' && (
                <div className="space-y-6 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-white/5">
                    <div>
                      <h3 className="text-sm font-black text-slate-900 dark:text-white">
                        3. Emergency Contacts
                      </h3>
                      <p className="text-xs text-slate-500">Provide up to 2 verified emergency contacts for urgent medical or workplace notifications.</p>
                    </div>
                    <span className="text-[11px] font-bold bg-slate-100 dark:bg-white/10 px-2.5 py-1 rounded-lg">
                      Up to 2 Contacts
                    </span>
                  </div>

                  {/* EMERGENCY CONTACT 1 (PRIMARY) */}
                  <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-white flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-brand-500 text-slate-900 flex items-center justify-center text-[10px] font-black">
                          1
                        </span>
                        Emergency Contact 1 (Primary Priority) *
                      </h4>
                      <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded">
                        Priority Contact
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Contact Person Name *</label>
                        <input
                          type="text"
                          value={formData.emergencyContact1Name || ''}
                          onChange={(e) => handleChange('emergencyContact1Name', e.target.value)}
                          placeholder="e.g. Juli (Spouse)"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Relationship *</label>
                        <input
                          type="text"
                          value={formData.emergencyContact1Relation || ''}
                          onChange={(e) => handleChange('emergencyContact1Relation', e.target.value)}
                          placeholder="Spouse / Father / Mother"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Mobile Number *</label>
                        <input
                          type="text"
                          value={formData.emergencyContact1Mobile || ''}
                          onChange={(e) => handleChange('emergencyContact1Mobile', e.target.value)}
                          placeholder="+91 98765 43210"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Alternate Number</label>
                        <input
                          type="text"
                          value={formData.emergencyContact1Alternate || ''}
                          onChange={(e) => handleChange('emergencyContact1Alternate', e.target.value)}
                          placeholder="Optional"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Email</label>
                        <input
                          type="email"
                          value={formData.emergencyContact1Email || ''}
                          onChange={(e) => handleChange('emergencyContact1Email', e.target.value)}
                          placeholder="Optional"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Residential Address</label>
                        <input
                          type="text"
                          value={formData.emergencyContact1Address || ''}
                          onChange={(e) => handleChange('emergencyContact1Address', e.target.value)}
                          placeholder="City / Area"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* EMERGENCY CONTACT 2 (SECONDARY) */}
                  <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-white flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-slate-200 dark:bg-white/20 text-slate-800 dark:text-white flex items-center justify-center text-[10px] font-black">
                          2
                        </span>
                        Emergency Contact 2 (Secondary / Backup)
                      </h4>
                      <span className="text-[10px] text-slate-500 font-medium">Optional</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Contact Person Name</label>
                        <input
                          type="text"
                          value={formData.emergencyContact2Name || ''}
                          onChange={(e) => handleChange('emergencyContact2Name', e.target.value)}
                          placeholder="e.g. Ramesh Bhai (Brother)"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Relationship</label>
                        <input
                          type="text"
                          value={formData.emergencyContact2Relation || ''}
                          onChange={(e) => handleChange('emergencyContact2Relation', e.target.value)}
                          placeholder="Sibling / Guardian / Relative"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Mobile Number</label>
                        <input
                          type="text"
                          value={formData.emergencyContact2Mobile || ''}
                          onChange={(e) => handleChange('emergencyContact2Mobile', e.target.value)}
                          placeholder="+91 94280 12345"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Alternate Number</label>
                        <input
                          type="text"
                          value={formData.emergencyContact2Alternate || ''}
                          onChange={(e) => handleChange('emergencyContact2Alternate', e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Email</label>
                        <input
                          type="email"
                          value={formData.emergencyContact2Email || ''}
                          onChange={(e) => handleChange('emergencyContact2Email', e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Address</label>
                        <input
                          type="text"
                          value={formData.emergencyContact2Address || ''}
                          onChange={(e) => handleChange('emergencyContact2Address', e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION 4: EMPLOYMENT INFORMATION */}
              {activeSection === 'employment' && (
                <div className="space-y-6 animate-in fade-in duration-150">
                  <div className="pb-2 border-b border-slate-100 dark:border-white/5">
                    <h3 className="text-sm font-black text-slate-900 dark:text-white">
                      4. Employment Information
                    </h3>
                    <p className="text-xs text-slate-500">Designation, department, band, work mode, shift timings, and probation tenure.</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Employment Type</label>
                      <select
                        value={formData.employmentType || 'Permanent'}
                        onChange={(e) => handleChange('employmentType', e.target.value)}
                        disabled={!isHrView}
                        className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs ${
                          isHrView ? 'bg-white dark:bg-white/5 text-slate-900 dark:text-white' : 'bg-slate-100/70 dark:bg-white/[0.02] text-slate-600'
                        }`}
                      >
                        {EMPLOYMENT_TYPES.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Grade / Band</label>
                      <input
                        type="text"
                        value={formData.grade || 'STAFF'}
                        onChange={(e) => handleChange('grade', e.target.value)}
                        disabled={!isHrView}
                        className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs ${
                          isHrView ? 'bg-white dark:bg-white/5 text-slate-900 dark:text-white' : 'bg-slate-100/70 dark:bg-white/[0.02] text-slate-600'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Job Level</label>
                      <input
                        type="text"
                        value={formData.jobLevel || 'L2 Senior Specialist'}
                        onChange={(e) => handleChange('jobLevel', e.target.value)}
                        disabled={!isHrView}
                        className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs ${
                          isHrView ? 'bg-white dark:bg-white/5 text-slate-900 dark:text-white' : 'bg-slate-100/70 dark:bg-white/[0.02] text-slate-600'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Work Mode</label>
                      <select
                        value={formData.workMode || 'Office'}
                        onChange={(e) => handleChange('workMode', e.target.value)}
                        disabled={!isHrView}
                        className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs ${
                          isHrView ? 'bg-white dark:bg-white/5 text-slate-900 dark:text-white' : 'bg-slate-100/70 dark:bg-white/[0.02] text-slate-600'
                        }`}
                      >
                        {WORK_MODES.map((w) => (
                          <option key={w} value={w}>{w}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Weekly Off</label>
                      <select
                        value={formData.weeklyOff || 'Sunday'}
                        onChange={(e) => handleChange('weeklyOff', e.target.value)}
                        disabled={!isHrView}
                        className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs ${
                          isHrView ? 'bg-white dark:bg-white/5 text-slate-900 dark:text-white' : 'bg-slate-100/70 dark:bg-white/[0.02] text-slate-600'
                        }`}
                      >
                        {WEEKLY_OFFS.map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Functional Head</label>
                      <input
                        type="text"
                        value={formData.functionalHead || 'Raviraj Mandaliya (Vice President)'}
                        onChange={(e) => handleChange('functionalHead', e.target.value)}
                        disabled={!isHrView}
                        className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs ${
                          isHrView ? 'bg-white dark:bg-white/5 text-slate-900 dark:text-white' : 'bg-slate-100/70 dark:bg-white/[0.02] text-slate-600'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Probation Period</label>
                      <input
                        type="text"
                        value={formData.probationPeriod || '6 Months'}
                        onChange={(e) => handleChange('probationPeriod', e.target.value)}
                        disabled={!isHrView}
                        className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs ${
                          isHrView ? 'bg-white dark:bg-white/5 text-slate-900 dark:text-white' : 'bg-slate-100/70 dark:bg-white/[0.02] text-slate-600'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Probation End Date</label>
                      <input
                        type="date"
                        value={formData.probationEndDate || ''}
                        onChange={(e) => handleChange('probationEndDate', e.target.value)}
                        disabled={!isHrView}
                        className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs ${
                          isHrView ? 'bg-white dark:bg-white/5 text-slate-900 dark:text-white' : 'bg-slate-100/70 dark:bg-white/[0.02] text-slate-600'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Permanent Confirmation Date</label>
                      <input
                        type="date"
                        value={formData.confirmationDate || ''}
                        onChange={(e) => handleChange('confirmationDate', e.target.value)}
                        disabled={!isHrView}
                        className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs ${
                          isHrView ? 'bg-white dark:bg-white/5 text-slate-900 dark:text-white' : 'bg-slate-100/70 dark:bg-white/[0.02] text-slate-600'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Cost Centre</label>
                      <input
                        type="text"
                        value={formData.costCentre || 'CC-OPERATIONS'}
                        onChange={(e) => handleChange('costCentre', e.target.value)}
                        disabled={!isHrView}
                        className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs ${
                          isHrView ? 'bg-white dark:bg-white/5 text-slate-900 dark:text-white' : 'bg-slate-100/70 dark:bg-white/[0.02] text-slate-600'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Zone</label>
                      <input
                        type="text"
                        value={formData.zone || 'West Zone'}
                        onChange={(e) => handleChange('zone', e.target.value)}
                        disabled={!isHrView}
                        className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs ${
                          isHrView ? 'bg-white dark:bg-white/5 text-slate-900 dark:text-white' : 'bg-slate-100/70 dark:bg-white/[0.02] text-slate-600'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Business Unit</label>
                      <input
                        type="text"
                        value={formData.businessUnit || 'Power Products & Infrastructure'}
                        onChange={(e) => handleChange('businessUnit', e.target.value)}
                        disabled={!isHrView}
                        className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs ${
                          isHrView ? 'bg-white dark:bg-white/5 text-slate-900 dark:text-white' : 'bg-slate-100/70 dark:bg-white/[0.02] text-slate-600'
                        }`}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION 5: ORGANIZATIONAL HIERARCHY */}
              {activeSection === 'hierarchy' && (
                <div className="space-y-6 animate-in fade-in duration-150">
                  <div className="pb-2 border-b border-slate-100 dark:border-white/5">
                    <h3 className="text-sm font-black text-slate-900 dark:text-white">
                      5. Organizational Hierarchy
                    </h3>
                    <p className="text-xs text-slate-500">Corporate reporting chains, division ownership, and governance line.</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Company</label>
                      <input
                        type="text"
                        value={formData.companyName || 'CMK Electro Power Pvt. Ltd.'}
                        readOnly
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200/60 dark:border-white/5 bg-slate-100/70 dark:bg-white/[0.02] text-xs font-bold text-slate-700 dark:text-slate-300 cursor-not-allowed"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Division</label>
                      <input
                        type="text"
                        value={formData.division || 'Manufacturing & EPC Infrastructure'}
                        onChange={(e) => handleChange('division', e.target.value)}
                        disabled={!isHrView}
                        className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs ${
                          isHrView ? 'bg-white dark:bg-white/5 text-slate-900 dark:text-white' : 'bg-slate-100/70 dark:bg-white/[0.02] text-slate-600'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Region</label>
                      <input
                        type="text"
                        value={formData.region || 'Saurashtra & Gujarat'}
                        onChange={(e) => handleChange('region', e.target.value)}
                        disabled={!isHrView}
                        className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs ${
                          isHrView ? 'bg-white dark:bg-white/5 text-slate-900 dark:text-white' : 'bg-slate-100/70 dark:bg-white/[0.02] text-slate-600'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Direct Reporting Manager</label>
                      <input
                        type="text"
                        value={employeeHeader?.reporting_manager || employeeHeader?.reportingManager || 'Executive Management'}
                        readOnly
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200/60 dark:border-white/5 bg-slate-100/70 dark:bg-white/[0.02] text-xs font-bold text-slate-700 dark:text-slate-300 cursor-not-allowed"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Second-Level Manager</label>
                      <input
                        type="text"
                        value={formData.secondLevelManager || 'Ghanshyambhai Chovatiya (Director)'}
                        onChange={(e) => handleChange('secondLevelManager', e.target.value)}
                        disabled={!isHrView}
                        className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs ${
                          isHrView ? 'bg-white dark:bg-white/5 text-slate-900 dark:text-white' : 'bg-slate-100/70 dark:bg-white/[0.02] text-slate-600'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">HR Business Partner (HRBP)</label>
                      <input
                        type="text"
                        value={formData.hrBusinessPartner || 'Pooja Vaghela (HR Lead)'}
                        onChange={(e) => handleChange('hrBusinessPartner', e.target.value)}
                        disabled={!isHrView}
                        className={`w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs ${
                          isHrView ? 'bg-white dark:bg-white/5 text-slate-900 dark:text-white' : 'bg-slate-100/70 dark:bg-white/[0.02] text-slate-600'
                        }`}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION 6: RECRUITMENT & JOINING */}
              {activeSection === 'recruitment' && (
                <div className="space-y-6 animate-in fade-in duration-150">
                  <div className="pb-2 border-b border-slate-100 dark:border-white/5">
                    <h3 className="text-sm font-black text-slate-900 dark:text-white">
                      6. Recruitment, Joining & Onboarding Documents
                    </h3>
                    <p className="text-xs text-slate-500">Recruitment source, interview dates, offer details, and mandatory joining documents checklist.</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Recruitment Source</label>
                      <select
                        value={formData.recruitmentSource || 'Walk-in'}
                        onChange={(e) => handleChange('recruitmentSource', e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                      >
                        {RECRUITMENT_SOURCES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Referred By</label>
                      <input
                        type="text"
                        value={formData.referredBy || ''}
                        onChange={(e) => handleChange('referredBy', e.target.value)}
                        placeholder="Internal staff member or contact"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Offer Letter Number</label>
                      <input
                        type="text"
                        value={formData.offerLetterNumber || ''}
                        onChange={(e) => handleChange('offerLetterNumber', e.target.value)}
                        placeholder="CMK/OL/2026/012"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Application Date</label>
                      <input
                        type="date"
                        value={formData.applicationDate || ''}
                        onChange={(e) => handleChange('applicationDate', e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Interview Date</label>
                      <input
                        type="date"
                        value={formData.interviewDate || ''}
                        onChange={(e) => handleChange('interviewDate', e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Offer Letter Date</label>
                      <input
                        type="date"
                        value={formData.offerLetterDate || ''}
                        onChange={(e) => handleChange('offerLetterDate', e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* 10-DOCUMENT ONBOARDING CHECKLIST */}
                  <div className="pt-2">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-white mb-3">
                      Required Joining Documents Checklist (10 Items)
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {[
                        'Resume / CV',
                        'Offer Letter',
                        'Appointment Letter',
                        'Joining Form',
                        'Previous Experience Letter',
                        'Relieving Letter',
                        'Educational Degree Certificate',
                        'Identity Proof (Aadhaar)',
                        'Address Proof',
                        'Photograph',
                      ].map((docName) => {
                        const status = formData.joiningDocuments?.[docName]?.status || 'pending';
                        const isUploaded = status === 'uploaded';
                        return (
                          <div
                            key={docName}
                            className={`p-3 rounded-2xl border flex items-center justify-between transition-all ${
                              isUploaded
                                ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-950 dark:text-emerald-200'
                                : 'bg-slate-50 dark:bg-white/[0.02] border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <FileText className={`w-4 h-4 shrink-0 ${isUploaded ? 'text-emerald-500' : 'text-slate-400'}`} />
                              <span className="text-xs font-bold truncate">{docName}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleToggleDocStatus(docName)}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-colors cursor-pointer ${
                                isUploaded
                                  ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                                  : 'bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300 hover:bg-brand-500 hover:text-slate-900'
                              }`}
                            >
                              {isUploaded ? '✓ Uploaded' : '+ Mark Uploaded'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION 7: EDUCATION & QUALIFICATIONS */}
              {activeSection === 'education' && (
                <div className="space-y-6 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-white/5">
                    <div>
                      <h3 className="text-sm font-black text-slate-900 dark:text-white">
                        7. Education & Professional Qualifications
                      </h3>
                      <p className="text-xs text-slate-500">Academic degrees, diplomas, passing years, CGPA, and professional industry certifications.</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddEducation}
                      className="px-3 py-1.5 rounded-xl bg-brand-500 text-[#111214] font-black text-xs flex items-center gap-1.5 shadow-xs hover:scale-105 transition-transform"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Degree
                    </button>
                  </div>

                  {/* EDUCATION CARDS */}
                  <div className="space-y-3">
                    {(formData.educationList || []).length === 0 ? (
                      <div className="p-8 text-center rounded-2xl border border-dashed border-slate-200 dark:border-white/10 text-slate-400 text-xs">
                        No academic qualifications added yet. Click &quot;Add Degree&quot; to add your undergraduate or diploma details.
                      </div>
                    ) : (
                      (formData.educationList || []).map((edu, idx) => (
                        <div
                          key={edu.id || idx}
                          className="p-4 rounded-2xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/5 space-y-3 relative group"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-slate-700 dark:text-slate-300">
                              Qualification Entry #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveEducation(idx)}
                              className="text-rose-500 hover:text-rose-700 text-xs p-1"
                              title="Remove Qualification"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Qualification Level</label>
                              <select
                                value={edu.qualification || 'Undergraduate'}
                                onChange={(e) => handleUpdateEducation(idx, 'qualification', e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white"
                              >
                                <option value="Postgraduate">Postgraduate (Master Degree)</option>
                                <option value="Undergraduate">Undergraduate (Bachelor Degree)</option>
                                <option value="Diploma">Diploma / Polytechnic</option>
                                <option value="12th / HSC">12th / HSC (Higher Secondary)</option>
                                <option value="10th / SSC">10th / SSC</option>
                                <option value="Doctorate">Doctorate / Ph.D.</option>
                                <option value="Other">Other Certificate</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Degree / Course Name *</label>
                              <input
                                type="text"
                                value={edu.degreeCourse || ''}
                                onChange={(e) => handleUpdateEducation(idx, 'degreeCourse', e.target.value)}
                                placeholder="e.g. B.Tech / B.E."
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Specialization</label>
                              <input
                                type="text"
                                value={edu.specialization || ''}
                                onChange={(e) => handleUpdateEducation(idx, 'specialization', e.target.value)}
                                placeholder="e.g. Electrical Engineering"
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Passing Year *</label>
                              <input
                                type="text"
                                value={edu.passingYear || ''}
                                onChange={(e) => handleUpdateEducation(idx, 'passingYear', e.target.value)}
                                placeholder="2022"
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Institute / University *</label>
                              <input
                                type="text"
                                value={edu.instituteUniversity || ''}
                                onChange={(e) => handleUpdateEducation(idx, 'instituteUniversity', e.target.value)}
                                placeholder="University Name, City"
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Percentage / CGPA *</label>
                              <input
                                type="text"
                                value={edu.percentageCgpa || ''}
                                onChange={(e) => handleUpdateEducation(idx, 'percentageCgpa', e.target.value)}
                                placeholder="78% or 8.2 CGPA"
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Grade</label>
                              <input
                                type="text"
                                value={edu.grade || ''}
                                onChange={(e) => handleUpdateEducation(idx, 'grade', e.target.value)}
                                placeholder="First Class with Distinction"
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white"
                              />
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* PROFESSIONAL CERTIFICATIONS */}
                  <div className="pt-4 border-t border-slate-100 dark:border-white/5 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-white">
                          Professional Certifications & Licenses
                        </h4>
                        <p className="text-[11px] text-slate-500">ISO, Six Sigma, Safety, CAD or electrical certifications.</p>
                      </div>
                      <button
                        type="button"
                        onClick={handleAddCertification}
                        className="px-3 py-1 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-bold hover:bg-slate-100 dark:hover:bg-white/5"
                      >
                        + Add Certification
                      </button>
                    </div>

                    {(formData.certificationsList || []).map((cert, cIdx) => (
                      <div
                        key={cert.id || cIdx}
                        className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 relative"
                      >
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-1">Certification Name</label>
                          <input
                            type="text"
                            value={cert.certificationName || ''}
                            onChange={(e) => handleUpdateCertification(cIdx, 'certificationName', e.target.value)}
                            placeholder="e.g. ISO 9001 Auditor"
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs bg-white dark:bg-white/5"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-1">Issuing Organization</label>
                          <input
                            type="text"
                            value={cert.issuingOrganization || ''}
                            onChange={(e) => handleUpdateCertification(cIdx, 'issuingOrganization', e.target.value)}
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs bg-white dark:bg-white/5"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-1">Certificate Number</label>
                          <input
                            type="text"
                            value={cert.certificateNumber || ''}
                            onChange={(e) => handleUpdateCertification(cIdx, 'certificateNumber', e.target.value)}
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs bg-white dark:bg-white/5"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex-1">
                            <label className="block text-[10px] font-bold text-slate-500 mb-1">Issue Date</label>
                            <input
                              type="date"
                              value={cert.issueDate || ''}
                              onChange={(e) => handleUpdateCertification(cIdx, 'issueDate', e.target.value)}
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs bg-white dark:bg-white/5"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveCertification(cIdx)}
                            className="text-rose-500 hover:text-rose-700 mt-4 p-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SECTION 8: PREVIOUS EMPLOYMENT */}
              {activeSection === 'experience' && (
                <div className="space-y-6 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-white/5">
                    <div>
                      <h3 className="text-sm font-black text-slate-900 dark:text-white">
                        8. Previous Employment History
                      </h3>
                      <p className="text-xs text-slate-500">Record of prior organizations, designations, last drawn salaries, and relieving documents.</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddPreviousJob}
                      className="px-3 py-1.5 rounded-xl bg-brand-500 text-[#111214] font-black text-xs flex items-center gap-1.5 shadow-xs hover:scale-105 transition-transform"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Company
                    </button>
                  </div>

                  <div className="space-y-3">
                    {(formData.previousEmployments || []).length === 0 ? (
                      <div className="p-8 text-center rounded-2xl border border-dashed border-slate-200 dark:border-white/10 text-slate-400 text-xs">
                        No previous employment records listed (Fresher / First Career Company). Click &quot;Add Company&quot; to record previous experience.
                      </div>
                    ) : (
                      (formData.previousEmployments || []).map((job, jIdx) => (
                        <div
                          key={job.id || jIdx}
                          className="p-4 rounded-2xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/5 space-y-3 relative"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-slate-700 dark:text-slate-300">
                              Prior Organization #{jIdx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemovePreviousJob(jIdx)}
                              className="text-rose-500 hover:text-rose-700 text-xs p-1"
                              title="Remove Job Entry"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Previous Company Name *</label>
                              <input
                                type="text"
                                value={job.company || ''}
                                onChange={(e) => handleUpdatePreviousJob(jIdx, 'company', e.target.value)}
                                placeholder="Company Ltd."
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Designation *</label>
                              <input
                                type="text"
                                value={job.designation || ''}
                                onChange={(e) => handleUpdatePreviousJob(jIdx, 'designation', e.target.value)}
                                placeholder="Role held"
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Department</label>
                              <input
                                type="text"
                                value={job.department || ''}
                                onChange={(e) => handleUpdatePreviousJob(jIdx, 'department', e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Joining Date</label>
                              <input
                                type="date"
                                value={job.joiningDate || ''}
                                onChange={(e) => handleUpdatePreviousJob(jIdx, 'joiningDate', e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Leaving Date</label>
                              <input
                                type="date"
                                value={job.leavingDate || ''}
                                onChange={(e) => handleUpdatePreviousJob(jIdx, 'leavingDate', e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Total Experience</label>
                              <input
                                type="text"
                                value={job.totalExperience || ''}
                                onChange={(e) => handleUpdatePreviousJob(jIdx, 'totalExperience', e.target.value)}
                                placeholder="e.g. 2 Years 3 Months"
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Last Drawn Salary</label>
                              <input
                                type="text"
                                value={job.lastDrawnSalary || ''}
                                onChange={(e) => handleUpdatePreviousJob(jIdx, 'lastDrawnSalary', e.target.value)}
                                placeholder="₹30,000 / month"
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">Reason for Leaving</label>
                              <input
                                type="text"
                                value={job.reasonForLeaving || ''}
                                onChange={(e) => handleUpdatePreviousJob(jIdx, 'reasonForLeaving', e.target.value)}
                                placeholder="Better opportunity / location relocation"
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-900 dark:text-white"
                              />
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* MODAL FOOTER */}
        <div className="px-6 py-4 border-t border-slate-100 dark:border-white/10 flex items-center justify-between shrink-0 bg-slate-50/70 dark:bg-white/[0.02]">
          <div className="flex items-center gap-2">
            {isHrView && (
              <>
                <button
                  type="button"
                  onClick={() => handleVerifyDossier('verified')}
                  disabled={isSaving}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Approve & Verify
                </button>
                <button
                  type="button"
                  onClick={() => handleVerifyDossier('rejected')}
                  disabled={isSaving}
                  className="px-3 py-2 rounded-xl border border-rose-500/30 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 font-bold text-xs transition-colors"
                >
                  Request Correction
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={() => handleSave(true)}
              disabled={isSaving}
              className="px-4 py-2 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-bold flex items-center gap-1.5 shadow-sm hover:opacity-90 transition-opacity"
            >
              <span>Save & Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => handleSave(false)}
              disabled={isSaving}
              className="px-5 py-2 rounded-xl bg-brand-500 text-[#111214] font-black text-xs flex items-center gap-1.5 shadow-xs hover:scale-105 transition-transform"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
