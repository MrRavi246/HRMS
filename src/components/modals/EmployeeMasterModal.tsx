import React, { useState, useEffect, useRef } from 'react';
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
  Camera,
} from 'lucide-react';
import {
  EmployeeMasterData,
  MasterEducationItem,
  MasterCertificationItem,
  MasterPreviousJobItem,
} from '../../types/hrms';
import { employeeMasterService, BackendEmployee, employeeService } from '../../services/api';
import { MasterModal } from '../common/MasterModal';
import { AvatarCropModal } from './AvatarCropModal';

interface EmployeeMasterModalProps {
  isOpen: boolean;
  onClose: () => void;
  employeeIdOrCode?: string;
  initialEmployee?: BackendEmployee | null;
  onSaved?: (updatedMaster: EmployeeMasterData) => void;
  isHrView?: boolean;
}

const SECTIONS = [
  { id: 'identity', label: '1. Identity & Basic', shortLabel: 'Identity & basic', icon: User },
  { id: 'address', label: '2. Contact & Address', shortLabel: 'Contact & address', icon: MapPin },
  { id: 'emergency', label: '3. Emergency Contact', shortLabel: 'Emergency contact', icon: PhoneCall },
  { id: 'employment', label: '4. Employment Info', shortLabel: 'Employment', icon: Briefcase },
  { id: 'hierarchy', label: '5. Org Hierarchy', shortLabel: 'Org hierarchy', icon: GitFork },
  { id: 'recruitment', label: '6. Recruitment & Docs', shortLabel: 'Recruitment & documents', icon: UserPlus },
  { id: 'education', label: '7. Education & Certs', shortLabel: 'Education & certs', icon: GraduationCap },
  { id: 'experience', label: '8. Previous Experience', shortLabel: 'Previous experience', icon: Building2 },
];

const getInitials = (name?: string) => {
  if (!name) return 'DS';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
};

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
  const [showCropModal, setShowCropModal] = useState<boolean>(false);
  const [cropImageSrc, setCropImageSrc] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [formData, setFormData] = useState<EmployeeMasterData>({
    avatar: initialEmployee?.avatar || (initialEmployee as any)?.user?.avatar || '',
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

  // Sync initialEmployee changes
  useEffect(() => {
    if (initialEmployee) {
      setEmployeeHeader(initialEmployee);
      if (initialEmployee.avatar) {
        setFormData((prev) => ({ ...prev, avatar: prev.avatar || initialEmployee.avatar }));
      }
    }
  }, [initialEmployee]);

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
          if (res.data.employee) {
            setEmployeeHeader(res.data.employee);
            if (res.data.employee.avatar) {
              setFormData((prev) => ({ ...prev, avatar: prev.avatar || res.data.employee.avatar }));
            }
          }
          if (res.data.master) {
            const m = res.data.master;
            setFormData((prev) => ({
              ...prev,
              ...m,
              avatar: m.avatar || res.data.employee?.avatar || prev.avatar || '',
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
            }));
          }
        }
      })
      .catch((err) => {
        console.warn('Could not fetch master, using local state:', err);
      })
      .finally(() => setIsLoading(false));
  }, [isOpen, targetIdentifier]);

  const handleImageFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('Please choose a valid image file (PNG, JPG, WEBP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setCropImageSrc(reader.result as string);
      setShowCropModal(true);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleApplyCroppedAvatar = (croppedDataUrl: string) => {
    setFormData((prev) => ({ ...prev, avatar: croppedDataUrl }));
    setEmployeeHeader((prev: any) => ({ ...prev, avatar: croppedDataUrl }));
    setShowCropModal(false);
  };

  const handleRemovePhoto = () => {
    setFormData((prev) => ({ ...prev, avatar: '' }));
    setEmployeeHeader((prev: any) => ({ ...prev, avatar: '' }));
  };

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
        if (formData.avatar) {
          try {
            await employeeService.updateEmployee(targetIdentifier, { avatar: formData.avatar });
          } catch (e) {
            console.warn('Could not sync avatar via updateEmployee:', e);
          }
        }
        setFormData((prev) => ({
          ...prev,
          ...res.data,
          avatar: formData.avatar || res.data.avatar,
          completionPercentage: res.data.completionPercentage,
          pendingItems: res.data.pendingItems,
          verificationStatus: res.data.verificationStatus,
        }));
        setSaveSuccess(true);
        if (onSaved) onSaved({ ...res.data, avatar: formData.avatar });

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
  const currentSectionIndex = SECTIONS.findIndex((s) => s.id === activeSection);
  const nextSection = currentSectionIndex < SECTIONS.length - 1 ? SECTIONS[currentSectionIndex + 1] : null;
  const employeeCode = employeeHeader?.employee_code || employeeHeader?.employeeCode || employeeIdOrCode || '—';
  const employeeDesignation = employeeHeader?.designation || 'Staff';
  const employeeDepartment = employeeHeader?.department || 'Operations';

  return (
    <>
      <MasterModal
      isOpen={isOpen}
      onClose={onClose}
      width="xl"
      leadIcon={
        <div className="w-10 h-10 rounded-full bg-[#F0F0EC] dark:bg-zinc-800 border border-[#E3E3DF] dark:border-zinc-700 flex items-center justify-center font-semibold text-xs text-[#12141A] dark:text-white shrink-0 overflow-hidden">
          {formData.avatar || employeeHeader?.avatar ? (
            <img src={formData.avatar || employeeHeader.avatar} alt="Avatar" className="w-full h-full object-cover" />
          ) : (
            <span>{getInitials(formData.fullName || employeeHeader?.name || 'DS')}</span>
          )}
        </div>
      }
      title={
        <div className="flex items-center gap-2 flex-wrap">
          <span>{formData.fullName || employeeHeader?.name || 'Employee Master Dossier'}</span>
          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full ${
              formData.verificationStatus === 'verified'
                ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40'
                : 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            {formData.verificationStatus === 'verified' ? 'Verified' : 'Pending verification'}
          </span>
        </div>
      }
      description={`${employeeCode} · ${employeeDesignation} · ${employeeDepartment}`}
      bodyClassName="p-0 flex flex-col md:flex-row h-full overflow-hidden"
      footerLeft={
        nextSection ? (
          <button
            type="button"
            onClick={() => setActiveSection(nextSection.id)}
            className="text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>Next: {nextSection.shortLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <span className="text-xs text-zinc-400">Section {currentSectionIndex + 1} of {SECTIONS.length}</span>
        )
      }
      footerRight={
        <>
          {isHrView && (
            <div className="flex items-center gap-2 mr-2">
              <button
                type="button"
                onClick={() => handleVerifyDossier('verified')}
                disabled={isSaving}
                className="h-10 px-3.5 rounded-[8px] bg-emerald-700 hover:bg-emerald-800 text-white font-medium text-xs flex items-center gap-1.5 transition-colors"
              >
                <ShieldCheck className="w-4 h-4" />
                Approve
              </button>
              <button
                type="button"
                onClick={() => handleVerifyDossier('rejected')}
                disabled={isSaving}
                className="h-10 px-3 rounded-[8px] border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 font-medium text-xs transition-colors"
              >
                Correction
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 text-xs font-semibold rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-800 text-[#12141A] dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => handleSave(false)}
            disabled={isSaving}
            className="h-10 px-5 text-xs font-semibold rounded-[8px] bg-[#12141A] hover:bg-zinc-800 text-white transition-colors disabled:opacity-50 flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Saving...' : 'Save changes'}</span>
          </button>
        </>
      }
    >
      {/* LEFT NAVIGATION COLUMN (240px wide, matching reference image 3) */}
      <div className="w-full md:w-[250px] border-b md:border-b-0 md:border-r border-[#E3E3DF] dark:border-zinc-800 bg-[#FAFAF8] dark:bg-[#111215] p-5 flex flex-col gap-5 shrink-0 overflow-y-auto">
        {/* Profile Completion Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium">
            <span className="text-[#71717A] dark:text-zinc-400">Profile completion</span>
            <span className="font-semibold text-[#12141A] dark:text-white font-mono">{completionPct}%</span>
          </div>
          <div className="w-full h-1.5 bg-[#E3E3DF] dark:bg-zinc-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 dark:bg-blue-500 rounded-full transition-all duration-300"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>

        {/* Section Steps Navigation */}
        <div className="space-y-1">
          {SECTIONS.map((sec, idx) => {
            const isActive = activeSection === sec.id;
            const isMissing = sec.id === 'identity' && (!formData.aadhaarNumber || !formData.panNumber);
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-[8px] text-xs font-medium transition-all text-left ${
                  isActive
                    ? 'bg-white dark:bg-zinc-800 text-[#12141A] dark:text-white shadow-xs border border-[#E3E3DF] dark:border-zinc-700 font-semibold'
                    : 'text-[#71717A] dark:text-zinc-400 hover:text-[#12141A] dark:hover:text-white hover:bg-zinc-100/60 dark:hover:bg-zinc-800/40'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-semibold shrink-0 ${
                      isActive
                        ? 'bg-[#12141A] text-white dark:bg-white dark:text-zinc-900'
                        : 'bg-[#E3E3DF] dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span className="truncate">{sec.shortLabel}</span>
                </div>
                {isMissing ? (
                  <span className="text-[10px] font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded shrink-0">
                    1 missing
                  </span>
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* RIGHT CONTENT PANEL (SCROLLABLE) */}
      <div className="flex-1 p-6 md:p-8 overflow-y-auto min-h-0 bg-white dark:bg-[#15171C] space-y-6">
        {/* Compliance Alert Notice if missing KYC */}
        {pendingCount > 0 && (
          <div className="p-3.5 rounded-[8px] border border-amber-200/80 dark:border-amber-900/50 bg-[#FDF8EE] dark:bg-amber-950/20 flex items-center justify-between text-xs text-amber-900 dark:text-amber-200">
            <div className="flex items-center gap-2 min-w-0">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="truncate">
                {(formData.pendingItems || []).slice(0, 2).join(', ')} is required to complete KYC verification.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('identity')}
              className="text-xs font-semibold text-amber-800 dark:text-amber-300 underline shrink-0 ml-2"
            >
              Go to field
            </button>
          </div>
        )}

        {/* NOTIFICATIONS & ALERTS */}
        {saveSuccess && (
          <div className="p-3 rounded-[8px] bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Employee master dossier saved and synchronized successfully.</span>
          </div>
        )}

        {errorMessage && (
          <div className="p-3 rounded-[8px] bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs font-medium text-red-800 dark:text-red-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-64 gap-3">
            <div className="w-8 h-8 border-2 border-zinc-900 border-t-transparent rounded-full animate-spin" />
            <p className="text-xs text-zinc-500">Loading master dossier specifications...</p>
          </div>
        ) : (
            <>
              {/* SECTION 1: IDENTITY & BASIC */}
              {activeSection === 'identity' && (
                <div className="space-y-6 animate-in fade-in duration-150">
                  <div className="pb-3 border-b border-[#E3E3DF] dark:border-zinc-800">
                    <h3 className="text-base font-semibold text-[#12141A] dark:text-white">
                      Identity & basic information
                    </h3>
                    <p className="text-xs text-[#71717A] dark:text-zinc-400 mt-0.5">
                      Government KYC, identification and demographic details.
                    </p>
                  </div>

                  {/* Profile Photo Upload / Edit Card */}
                  <div className="p-4 rounded-[12px] bg-[#F7F7F5] dark:bg-zinc-800/60 border border-[#E3E3DF] dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <div className="relative group/avatar w-14 h-14 rounded-2xl bg-[#E3E3DF] dark:bg-zinc-700 flex items-center justify-center font-bold text-base text-[#12141A] dark:text-white shrink-0 overflow-hidden shadow-xs ring-2 ring-white dark:ring-zinc-800">
                        {formData.avatar || employeeHeader?.avatar ? (
                          <img
                            src={formData.avatar || employeeHeader?.avatar}
                            alt="Profile"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span>{getInitials(formData.fullName || employeeHeader?.name || 'DS')}</span>
                        )}
                      </div>
                      <div>
                        <h4 className="text-xs font-semibold text-[#12141A] dark:text-white">Profile Photo</h4>
                        <p className="text-[11px] text-[#71717A] dark:text-zinc-400 mt-0.5">
                          High-resolution identity portrait for ID card, face attendance, and HR dossier.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png, image/jpeg, image/webp"
                        className="hidden"
                        onChange={handleImageFileSelect}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-[8px] bg-[#12141A] dark:bg-white text-white dark:text-[#12141A] text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer shadow-xs"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>{formData.avatar || employeeHeader?.avatar ? 'Change Photo' : 'Upload Photo'}</span>
                      </button>
                      {(formData.avatar || employeeHeader?.avatar) && (
                        <button
                          type="button"
                          onClick={handleRemovePhoto}
                          className="px-2.5 py-1.5 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-700 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                          title="Remove custom profile photo"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 1. Legal Name Group */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-semibold text-[#12141A] dark:text-white">Legal name</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                          First name <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={formData.firstName || ''}
                          onChange={(e) => handleChange('firstName', e.target.value)}
                          placeholder="e.g. Devesh"
                          className="w-full h-10 px-3 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-[#12141A] dark:text-white outline-none focus:border-zinc-900 transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                          Middle name
                        </label>
                        <input
                          type="text"
                          value={formData.middleName || ''}
                          onChange={(e) => handleChange('middleName', e.target.value)}
                          placeholder="e.g. Rajeshbhai"
                          className="w-full h-10 px-3 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-[#12141A] dark:text-white outline-none focus:border-zinc-900 transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                          Last name <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={formData.lastName || ''}
                          onChange={(e) => handleChange('lastName', e.target.value)}
                          placeholder="e.g. Shingala"
                          className="w-full h-10 px-3 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-[#12141A] dark:text-white outline-none focus:border-zinc-900 transition-colors"
                        />
                      </div>
                    </div>

                    {/* Derived Value: Full legal name */}
                    <div className="p-3 rounded-[8px] bg-[#F7F7F5] dark:bg-zinc-800/60 border border-[#E3E3DF] dark:border-zinc-800 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-[#71717A] dark:text-zinc-400 mr-2">Full legal name</span>
                        <span className="font-semibold text-[#12141A] dark:text-white">{formData.fullName || '—'}</span>
                      </div>
                      <span className="text-[11px] text-[#71717A] dark:text-zinc-400">Built from the fields above</span>
                    </div>
                  </div>

                  {/* 2. Government IDs Group */}
                  <div className="space-y-3 pt-2">
                    <h4 className="text-xs font-semibold text-[#12141A] dark:text-white">Government IDs</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                          Aadhaar number <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={formData.aadhaarNumber || ''}
                          onChange={(e) => handleChange('aadhaarNumber', e.target.value.replace(/[^0-9 ]/g, ''))}
                          placeholder="0000 0000 0000"
                          maxLength={14}
                          className="w-full h-10 px-3 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-mono font-medium text-[#12141A] dark:text-white outline-none focus:border-zinc-900 transition-colors"
                        />
                        <span className="text-[10px] text-zinc-500 mt-1 block">Required · 12-digit UID</span>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                          PAN <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={formData.panNumber || ''}
                          onChange={(e) => handleChange('panNumber', e.target.value.toUpperCase())}
                          placeholder="ABCDE1234F"
                          maxLength={10}
                          className="w-full h-10 px-3 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-mono font-medium uppercase text-[#12141A] dark:text-white outline-none focus:border-zinc-900 transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                          Driving licence
                        </label>
                        <input
                          type="text"
                          value={formData.drivingLicenseNumber || ''}
                          onChange={(e) => handleChange('drivingLicenseNumber', e.target.value.toUpperCase())}
                          placeholder="GJ03 20210001234"
                          className="w-full h-10 px-3 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-mono font-medium text-[#12141A] dark:text-white outline-none focus:border-zinc-900 transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                          Passport number
                        </label>
                        <input
                          type="text"
                          value={formData.passportNumber || ''}
                          onChange={(e) => handleChange('passportNumber', e.target.value.toUpperCase())}
                          placeholder="Z1234567"
                          className="w-full h-10 px-3 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-mono font-medium text-[#12141A] dark:text-white outline-none focus:border-zinc-900 transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                          Passport expiry
                        </label>
                        <input
                          type="date"
                          value={formData.passportExpiryDate || ''}
                          onChange={(e) => handleChange('passportExpiryDate', e.target.value)}
                          className="w-full h-10 px-3 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-[#12141A] dark:text-white outline-none focus:border-zinc-900 transition-colors"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 3. Personal Details Group */}
                  <div className="space-y-3 pt-2">
                    <h4 className="text-xs font-semibold text-[#12141A] dark:text-white">Personal details</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                          Date of birth
                        </label>
                        <input
                          type="date"
                          value={formData.dateOfBirth || ''}
                          onChange={(e) => handleChange('dateOfBirth', e.target.value)}
                          className="w-full h-10 px-3 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-[#12141A] dark:text-white outline-none focus:border-zinc-900 transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                          Age
                        </label>
                        <div className="h-10 px-3 rounded-[8px] bg-[#F7F7F5] dark:bg-zinc-800/60 border border-[#E3E3DF] dark:border-zinc-800 flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#12141A] dark:text-white">
                            {formData.age ? `${formData.age} years` : '—'}
                          </span>
                          <span className="text-[11px] text-[#71717A] dark:text-zinc-400">From date of birth</span>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                          Gender
                        </label>
                        <select
                          value={formData.gender || 'Male'}
                          onChange={(e) => handleChange('gender', e.target.value)}
                          className="w-full h-10 px-3 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-[#12141A] dark:text-white outline-none focus:border-zinc-900 transition-colors"
                        >
                          {GENDERS.map((g) => (
                            <option key={g} value={g}>{g}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                          Blood group
                        </label>
                        <select
                          value={formData.bloodGroup || 'B+'}
                          onChange={(e) => handleChange('bloodGroup', e.target.value)}
                          className="w-full h-10 px-3 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-[#12141A] dark:text-white outline-none focus:border-zinc-900 transition-colors"
                        >
                          {BLOOD_GROUPS.map((b) => (
                            <option key={b} value={b}>{b}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                          Marital status
                        </label>
                        <select
                          value={formData.maritalStatus || 'Married'}
                          onChange={(e) => handleChange('maritalStatus', e.target.value)}
                          className="w-full h-10 px-3 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-[#12141A] dark:text-white outline-none focus:border-zinc-900 transition-colors"
                        >
                          {MARITAL_STATUSES.map((m) => (
                            <option key={m} value={m}>{m}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                          Nationality
                        </label>
                        <input
                          type="text"
                          value={formData.nationality || 'Indian'}
                          onChange={(e) => handleChange('nationality', e.target.value)}
                          className="w-full h-10 px-3 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-[#12141A] dark:text-white outline-none focus:border-zinc-900 transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                          Personal mobile <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={formData.personalMobile || ''}
                          onChange={(e) => handleChange('personalMobile', e.target.value)}
                          placeholder="+91 98765 43210"
                          className="w-full h-10 px-3 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-mono font-medium text-[#12141A] dark:text-white outline-none focus:border-zinc-900 transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                          Personal email <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="email"
                          value={formData.personalEmail || ''}
                          onChange={(e) => handleChange('personalEmail', e.target.value)}
                          placeholder="personal@gmail.com"
                          className="w-full h-10 px-3 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-[#12141A] dark:text-white outline-none focus:border-zinc-900 transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[#12141A] dark:text-zinc-200 mb-1.5">
                          Official email
                        </label>
                        <input
                          type="email"
                          value={formData.officialEmail || ''}
                          onChange={(e) => handleChange('officialEmail', e.target.value)}
                          disabled={!isHrView}
                          placeholder="emp@cmkindia.com"
                          className="w-full h-10 px-3 rounded-[8px] border border-[#E3E3DF] dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-[#12141A] dark:text-white outline-none focus:border-zinc-900 transition-colors disabled:opacity-60"
                        />
                      </div>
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
                      className="w-4 h-4 rounded accent-[#18191E] border border-zinc-400 dark:border-zinc-600 cursor-pointer"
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
      </MasterModal>

      {/* Interactive Avatar Crop & Arrange Modal */}
      {showCropModal && (
        <AvatarCropModal
          isOpen={showCropModal}
          imageSrc={cropImageSrc}
          userName={formData.fullName || employeeHeader?.name || 'Employee'}
          onClose={() => setShowCropModal(false)}
          onApply={handleApplyCroppedAvatar}
        />
      )}
    </>
  );
};
